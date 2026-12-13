import { postJson, type PlanningScenario } from '@smartcity/design';

/**
 * Scenarios saved from What if? go to the planning API. If it can't be reached they are kept in
 * this browser, shown on Saved scenarios until the API is back.
 */
export interface SavedScenario {
  name: string;
  year: string;
  result: string;
  savedAt: string;
}

const KEY = 'smartcity.planning.savedScenarios';

export function readScenarios(): SavedScenario[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as SavedScenario[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function keepLocally(s: Omit<SavedScenario, 'savedAt'>): SavedScenario {
  const entry = { ...s, savedAt: new Date().toISOString() };
  const others = readScenarios().filter((x) => !(x.name === s.name && x.year === s.year));
  window.localStorage.setItem(KEY, JSON.stringify([entry, ...others].slice(0, 20)));
  return entry;
}

/** Saves to the API; returns where it went so the page can say so. */
export async function saveScenario(s: Omit<SavedScenario, 'savedAt'>): Promise<'api' | 'browser'> {
  try {
    await postJson<PlanningScenario>('/api/v1/planning/scenarios', s);
    return 'api';
  } catch {
    keepLocally(s);
    return 'browser';
  }
}
