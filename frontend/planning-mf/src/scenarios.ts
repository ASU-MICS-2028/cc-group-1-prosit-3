/** Scenarios saved from What if?, kept in this browser until the planning API stores them. */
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

export function saveScenario(s: Omit<SavedScenario, 'savedAt'>): SavedScenario {
  const entry = { ...s, savedAt: new Date().toISOString() };
  const others = readScenarios().filter((x) => !(x.name === s.name && x.year === s.year));
  window.localStorage.setItem(KEY, JSON.stringify([entry, ...others].slice(0, 20)));
  return entry;
}
