// k6 load test for SmartCity Accra: residents opening the app and reading city data.
//
// Read-only on purpose. It never calls anything that sends a text, takes a payment, signs in,
// votes, reports, or writes a row, so it is safe to point at production.
//
//   k6 run loadtest/smartcity.js                          # ramp to 200 users (about 12 minutes)
//   k6 run -e PROFILE=smoke loadtest/smartcity.js         # 2 users for 30 s, to check it works
//   k6 run -e PROFILE=quick -e PEAK=20 loadtest/smartcity.js   # 90 s climb to 20 users
//   k6 run -e BASE_URL=https://d1gea2hkrsc6ge.cloudfront.net loadtest/smartcity.js   # staging
//
// loadtest/run.sh wraps this, saves the results and pulls CloudWatch CPU for the same minutes.

import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'https://d3vufu5ydz0umg.cloudfront.net').replace(/\/$/, '');
const PROFILE = __ENV.PROFILE || 'ramp';
const PEAK = Number(__ENV.PEAK || 200);

const profiles = {
  smoke: [{ duration: '30s', target: 2 }],
  // A short climb to PEAK, to try the script before a full run.
  quick: [{ duration: '1m', target: PEAK }, { duration: '30s', target: 0 }],
  // Steps up so the results show where response times start to climb.
  ramp: [
    { duration: '1m', target: Math.round(PEAK * 0.125) },
    { duration: '2m', target: Math.round(PEAK * 0.25) },
    { duration: '2m', target: Math.round(PEAK * 0.5) },
    { duration: '2m', target: Math.round(PEAK * 0.75) },
    { duration: '2m', target: PEAK },
    { duration: '2m', target: PEAK },
    { duration: '1m', target: 0 },
  ],
};

if (!profiles[PROFILE]) {
  throw new Error(`unknown PROFILE ${PROFILE}; use one of ${Object.keys(profiles).join(', ')}`);
}

export const options = {
  scenarios: {
    residents: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: profiles[PROFILE],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    // Pass marks for the report. Missing one doesn't stop the run...
    'http_req_failed': ['rate<0.01'],
    'http_req_duration{kind:api}': ['p(95)<1500'],
    'http_req_duration{kind:page}': ['p(95)<1000'],
    'checks': ['rate>0.99'],
    // ...but if a quarter of requests fail for a minute, the server is down: stop hitting production.
    'http_req_failed{guard:abort}': [{ threshold: 'rate<0.25', abortOnFail: true, delayAbortEval: '1m' }],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  userAgent: 'smartcity-accra-loadtest (k6)',
};

// What the resident screens read. All GET, no sign-in needed.
const API = [
  '/api/v1/waste/bins',
  '/api/v1/waste/dispatch',
  '/api/v1/traffic/state',
  '/api/v1/energy/state',
  '/api/v1/air/stations',
  '/api/v1/analytics/summary',
  '/api/v1/opendata/sdg11',
  '/api/v1/proposals',
  '/api/v1/planning/scenarios',
  '/api/v1/city/live',
];

const PAGES = ['/', '/citizen/air', '/citizen'];

function get(path, kind) {
  return ['GET', `${BASE_URL}${path}`, null, { tags: { kind, name: path, guard: 'abort' } }];
}

function pick(list, n) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

export default function () {
  // Open the app: the page, then the shell asks which apps this person gets.
  group('open app', () => {
    const page = PAGES[Math.floor(Math.random() * PAGES.length)];
    const res = http.batch([get(page, 'page'), get('/api/v1/shell/registry', 'api')]);
    check(res[0], { 'page 200': (r) => r.status === 200 });
    check(res[1], { 'registry 200': (r) => r.status === 200 });
  });

  sleep(1 + Math.random() * 2);

  // Look around: a screen loads three or four data calls at once, like the browser does.
  group('read city data', () => {
    const res = http.batch(pick(API, 3 + Math.floor(Math.random() * 2)).map((p) => get(p, 'api')));
    for (const r of res) {
      check(r, { 'api 200': (x) => x.status === 200, 'api json': (x) => (x.body || '').trim().startsWith('[') || (x.body || '').trim().startsWith('{') });
    }
  });

  check(http.get(`${BASE_URL}/health`, { tags: { kind: 'health', name: '/health', guard: 'abort' } }), {
    'health 200': (r) => r.status === 200,
  });

  sleep(2 + Math.random() * 3);
}
