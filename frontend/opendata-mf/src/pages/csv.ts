/** Turns rows into a CSV file and starts a download in the browser. */
export function downloadRows(name: string, rows: Array<Record<string, unknown>>, type: 'csv' | 'json' = 'csv'): void {
  let body: string;
  if (type === 'json') {
    body = JSON.stringify(rows, null, 2);
  } else {
    const cols = rows.length ? Object.keys(rows[0]) : [];
    const esc = (v: unknown): string => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    body = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
  }
  const url = URL.createObjectURL(new Blob([body], { type: type === 'json' ? 'application/json' : 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.${type}`;
  a.click();
  URL.revokeObjectURL(url);
}
