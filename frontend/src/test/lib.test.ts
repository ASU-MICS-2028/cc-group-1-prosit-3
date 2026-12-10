import { beforeEach, describe, expect, it } from 'vitest';
import { buildAlerts, reportsApi, toCsv, trafficRows } from '../api/mockApi';
import { decisionsCsv } from '../apps/console/Decisions';
import { fmtDuration, fmtGhs, fmtPhone, freshKind, isGhanaMobile } from '../lib/format';
import { binName, congestion, feederName, nearestZone, zoneName } from '../lib/names';
import { enqueue, flush, outboxItems } from '../lib/outbox';
import { parseRoute } from '../lib/router';
import { aqiCategory, binStatus } from '../lib/status';
import { bins, energy, traffic } from './fixtures';

beforeEach(() => localStorage.clear());

describe('names', () => {
  it('uses Accra names, not IDs', () => {
    expect(zoneName('AIRPORT')).toBe('Tetteh Quarshie');
    expect(binName('BIN_MAKOLA_001')).toBe('Makola Market, bin 1');
    expect(feederName('FDR_MADINA')).toBe('Madina feeder');
    expect(nearestZone(5.5478, -0.207).id).toBe('MAKOLA');
  });
  it('pairs every congestion level with a word and a status', () => {
    expect(congestion('SEVERE')).toEqual({ word: 'Jammed', kind: 'act' });
    expect(congestion('FREE_FLOW').kind).toBe('good');
  });
});

describe('format', () => {
  it('formats durations, money and phone numbers', () => {
    expect(fmtDuration(160)).toBe('2 h 40 min');
    expect(fmtGhs(45)).toBe('GH₵ 45');
    expect(fmtPhone('233241234567')).toBe('024 123 4567');
    expect(isGhanaMobile('024 123 4567')).toBe(true);
    expect(isGhanaMobile('12345')).toBe(false);
  });
  it('buckets freshness at 1 and 15 minutes', () => {
    expect(freshKind(30_000)).toBe('live');
    expect(freshKind(10 * 60_000)).toBe('recent');
    expect(freshKind(20 * 60_000)).toBe('stale');
  });
});

describe('status', () => {
  it('gives bins a word as well as a colour', () => {
    expect(binStatus(91).word).toBe('Full');
    expect(binStatus(65).kind).toBe('watch');
    expect(binStatus(null).kind).toBe('unknown');
  });
  it('uses the EPA AQI bands', () => {
    expect(aqiCategory(40).cls).toBe('good');
    expect(aqiCategory(112).word).toMatch(/sensitive/i);
  });
});

describe('router', () => {
  it('reads path, segments and a forced state', () => {
    const r = parseRoute('/driver/stop/BIN_MAKOLA_001?state=offline');
    expect(r.segments).toEqual(['driver', 'stop', 'BIN_MAKOLA_001']);
    expect(r.query.get('state')).toBe('offline');
  });
});

describe('outbox', () => {
  it('sends oldest first and keeps what failed', async () => {
    enqueue('report', 'first', { n: 1 });
    enqueue('report', 'second', { n: 2 });
    const seen: number[] = [];
    const sent = await flush({
      report: async (item) => {
        const n = (item.payload as { n: number }).n;
        if (n === 2) throw new Error('down');
        seen.push(n);
      },
    });
    expect(sent).toBe(1);
    expect(seen).toEqual([1]);
    expect(outboxItems().map((i) => i.label)).toEqual(['second']);
  });
});

describe('mock API', () => {
  it('builds alerts from live readings, most severe first', () => {
    const alerts = buildAlerts(bins(), traffic(), energy());
    expect(alerts.filter((a) => a.system === 'Waste')).toHaveLength(4);
    expect(alerts[0].severity).toBe('act');
    expect(alerts.find((a) => a.targetId === 'FDR_MAKOLA')?.explanation?.inputs[0].value).toBe(
      '13.2 kW',
    );
  });
  it('classifies a report from its words', async () => {
    expect((await reportsApi.classify('The gutter is choked'))?.category).toBe(
      'Blocked drain or flooding',
    );
    expect(await reportsApi.classify('hello')).toBeNull();
  });
  it('hides small traffic counts and gaps in open data', () => {
    const rows = trafficRows('2026-12-06', 'SPINTEX');
    expect(rows.some((r) => r.hour_start.includes('T07:'))).toBe(false);
    expect(toCsv(rows.slice(0, 1)).split('\n')[0]).toBe(
      'hour_start,zone_id,zone_name,intersections,vehicle_count,avg_speed_kmh',
    );
  });
  it('exports decisions as CSV with quoted commas', () => {
    const csv = decisionsCsv([
      {
        decisionId: 'DEC-1',
        atUtc: '2026-12-10T10:00:00Z',
        system: 'Traffic',
        suggestion: 'A, then B',
        inputs: 'x',
        model: 'm',
        response: 'accepted',
        responseText: 'Accepted',
        by: 'Akosua Mensah',
        reason: '',
      },
    ]);
    expect(csv.split('\n')[1]).toContain('"A, then B"');
  });
});
