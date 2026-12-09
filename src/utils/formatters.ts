import type { EventInput } from '../types/eventPlan';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatINRCompact(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '₹0';
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2).replace(/\.00$/, '')} L`;
  }
  return formatINR(amount);
}

export function formatEventDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function getDefaultFutureDate(daysAhead = 45): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const EVENT_TYPE_PRESETS = [
  'Tech Startup Summit',
  'Wedding Reception & Sangeet',
  'Corporate Annual Offsite',
  'Product Launch Keynote',
  'College Cultural & Tech Fest',
  'Milestone Birthday Gala',
  'Community Hackathon',
  'Charity Fundraising Dinner',
] as const;

export interface SampleEventPreset {
  id: string;
  label: string;
  input: EventInput;
}

export function getSampleEvents(): SampleEventPreset[] {
  return [
    {
      id: 'tech-summit',
      label: 'Tech Startup Summit · 250 Guests',
      input: {
        eventType: 'Tech Startup Summit',
        eventDate: getDefaultFutureDate(52),
        totalBudget: 1250000,
        guestCount: 250,
        notes: 'Full-day Bengaluru summit with keynote stage, startup demo booths, and evening founder mixer.',
      },
    },
    {
      id: 'wedding-reception',
      label: 'Wedding Reception & Sangeet · 350 Guests',
      input: {
        eventType: 'Wedding Reception & Sangeet',
        eventDate: getDefaultFutureDate(75),
        totalBudget: 1800000,
        guestCount: 350,
        notes: 'Evening banquet and lawn reception in Jaipur with live acoustic band and multi-cuisine dinner.',
      },
    },
    {
      id: 'college-fest',
      label: 'College Cultural & Tech Fest · 600 Guests',
      input: {
        eventType: 'College Cultural & Tech Fest',
        eventDate: getDefaultFutureDate(38),
        totalBudget: 650000,
        guestCount: 600,
        notes: 'Campus main-stage event with hackathon showcase, food stalls, and closing DJ night.',
      },
    },
  ];
}
