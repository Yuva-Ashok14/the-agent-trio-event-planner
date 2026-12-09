import { Check, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ChecklistItem } from '../types/eventPlan';

interface ExecutionChecklistProps {
  items: ChecklistItem[];
  onToggle: (id: string) => void;
  onAddTask: (task: string, priority: 'High' | 'Medium' | 'Low') => void;
}

type ChecklistFilter = 'all' | 'pending' | 'completed' | 'high';

export function ExecutionChecklist({
  items,
  onToggle,
  onAddTask,
}: ExecutionChecklistProps) {
  const [filter, setFilter] = useState<ChecklistFilter>('all');
  const [newTaskText, setNewTaskText] = useState('');
  const [newPriority, setNewPriority] = useState<'High' | 'Medium' | 'Low'>('Medium');

  const completedCount = items.filter((item) => item.completed).length;
  const progressPercent =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const filteredItems = items.filter((item) => {
    if (filter === 'pending') return !item.completed;
    if (filter === 'completed') return item.completed;
    if (filter === 'high') return item.priority === 'High';
    return true;
  });

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    onAddTask(trimmed, newPriority);
    setNewTaskText('');
  };

  return (
    <section id="checklist" className="scroll-mt-24 glass-panel rounded-2xl p-6 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-medium text-purple-300">Operational Readiness</p>
          <h3 className="font-display text-xl font-bold text-white mt-1">
            Execution Checklist
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300">
          <span>
            {completedCount} / {items.length} completed ({progressPercent}%)
          </span>
        </div>
      </div>

      {/* Progress Bar + Interactive Filter Controls */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07] self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'completed', label: 'Completed' },
              { id: 'high', label: 'High Priority' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-indigo-500 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-48 h-2 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Checklist Table Rows */}
      <div className="mt-5 divide-y divide-white/[0.07]">
        {filteredItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No tasks match the current filter.
          </p>
        ) : (
          filteredItems.map((item) => {
            const priorityColor =
              item.priority === 'High'
                ? 'text-rose-400'
                : item.priority === 'Medium'
                  ? 'text-amber-300'
                  : 'text-slate-400';

            return (
              <label
                key={item.id}
                className="flex items-start gap-3.5 py-3.5 cursor-pointer group hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors"
              >
                <span className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => onToggle(item.id)}
                    className="peer sr-only"
                  />
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                      item.completed
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-500/70 bg-transparent group-hover:border-indigo-400'
                    }`}
                  >
                    {item.completed && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                  </span>
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span
                      className={`text-sm font-medium transition-colors ${
                        item.completed ? 'line-through text-slate-500' : 'text-slate-100'
                      }`}
                    >
                      {item.task}
                    </span>

                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <span className={`font-semibold ${priorityColor}`}>
                        {item.priority}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={
                          item.completed
                            ? 'text-emerald-400 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {item.completed ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.dueWindow}</span>
                  </div>
                </div>
              </label>
            );
          })
        )}
      </div>

      {/* Add Custom Task */}
      <form
        onSubmit={handleAdd}
        className="mt-5 pt-5 border-t border-white/[0.08] flex flex-col sm:flex-row gap-2.5 no-print"
      >
        <input
          type="text"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
          placeholder="Add a custom preparation task..."
          aria-label="New preparation task"
          className="flex-1 h-10 rounded-xl border border-white/10 bg-[#0A1022] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
        />
        <select
          value={newPriority}
          onChange={(e) =>
            setNewPriority(e.target.value as 'High' | 'Medium' | 'Low')
          }
          aria-label="New task priority"
          className="h-10 rounded-xl border border-white/10 bg-[#0A1022] px-3 text-xs font-medium text-slate-200 focus:border-indigo-400 focus:outline-none"
        >
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
        <button
          type="submit"
          disabled={!newTaskText.trim()}
          className="inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border border-white/15 bg-white/[0.05] px-4 text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Task</span>
        </button>
      </form>
    </section>
  );
}
