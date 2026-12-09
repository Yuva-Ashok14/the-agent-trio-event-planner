import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AgentApiError } from './src/server/geminiAgents.ts';
import { executeAgentTrioWorkflow } from './src/server/orchestrator.ts';
import { validateEventInput } from './src/server/validation.ts';
import type { WorkflowStreamEvent } from './src/types/eventPlan.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'the-agent-trio' });
  });

  // Streaming NDJSON multi-agent planning endpoint
  app.post('/api/plan/stream', async (req, res) => {
    const validation = validateEventInput(req.body);
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({
        error: 'Validation failed',
        fieldErrors: validation.errors,
      });
      return;
    }

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientDisconnected = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    const emit = (event: WorkflowStreamEvent) => {
      if (clientDisconnected || res.writableEnded) return;
      res.write(`${JSON.stringify(event)}\n`);
    };

    try {
      await executeAgentTrioWorkflow(validation.sanitized, emit);
    } catch (err) {
      const apiErr =
        err instanceof AgentApiError
          ? err
          : new AgentApiError(
              err instanceof Error ? err.message : 'Unexpected error while generating event plan.',
              'INTERNAL_ERROR',
              500
            );
      emit({
        type: 'error',
        message: apiErr.message,
        code: apiErr.code,
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Non-streaming JSON fallback endpoint (useful for testing or external API calls)
  app.post('/api/plan', async (req, res) => {
    const validation = validateEventInput(req.body);
    if (!validation.valid || !validation.sanitized) {
      res.status(400).json({
        error: 'Validation failed',
        fieldErrors: validation.errors,
      });
      return;
    }

    try {
      const plan = await executeAgentTrioWorkflow(validation.sanitized, () => {});
      res.json(plan);
    } catch (err) {
      const apiErr =
        err instanceof AgentApiError
          ? err
          : new AgentApiError(
              err instanceof Error ? err.message : 'Unexpected error while generating event plan.',
              'INTERNAL_ERROR',
              500
            );
      res.status(apiErr.statusCode).json({
        error: apiErr.message,
        code: apiErr.code,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Agent Trio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
