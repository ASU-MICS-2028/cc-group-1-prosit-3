import type { Tone } from './ui';

/** How the design names the API's congestion levels. */
export const CONGESTION: Record<string, { label: string; tone: Tone }> = {
  SEVERE: { label: 'Jammed', tone: 'act' },
  HIGH: { label: 'Heavy', tone: 'watch' },
  MODERATE: { label: 'Slow', tone: 'watch' },
  FREE_FLOW: { label: 'Moving', tone: 'good' },
};
export const congestion = (level: string): { label: string; tone: Tone } => CONGESTION[level] ?? { label: level, tone: 'neutral' };
