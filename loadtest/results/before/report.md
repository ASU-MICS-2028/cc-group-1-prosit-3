# Load test: before

Production on the single original server, 15 Dec 2026, run from Mubarak's Mac with `./loadtest/run.sh before`.

- **Peak users (k6 virtual users):** 200
- **Requests:** 87,598 over 13 min
- **Busiest minute:** 218.8 requests/s
- **Failed requests:** 17 (0.02%)
- **API p95 / p99:** 216 ms / 425 ms
- **Page p95:** 219 ms
- **Original server CPU (highest):** 27%
- **Database CPU (highest):** 9%
- **Database connections (most):** 36

## before: minute by minute

| Minute | Users | Requests/s | Failed | API p95 | Server CPU | DB CPU | DB conns |
|---|---|---|---|---|---|---|---|
| 1 | 9 | 2.1 | 0.0% | 399 ms |  | 4% | 1 |
| 2 | 29 | 22.2 | 0.0% | 437 ms | 11% | 4% | 5 |
| 3 | 42 | 37.2 | 0.0% | 484 ms |  | 5% | 7 |
| 4 | 59 | 52.4 | 0.0% | 351 ms |  | 5% | 9 |
| 5 | 84 | 79.7 | 0.0% | 171 ms |  | 5% | 16 |
| 6 | 109 | 106.0 | 0.2% | 177 ms |  | 9% | 16 |
| 7 | 134 | 132.8 | 0.0% | 176 ms | 22% | 8% | 36 |
| 8 | 159 | 159.0 | 0.0% | 190 ms |  | 7% | 36 |
| 9 | 184 | 190.0 | 0.0% | 164 ms |  | 8% | 16 |
| 10 | 200 | 213.1 | 0.0% | 178 ms |  | 8% | 17 |
| 11 | 200 | 218.8 | 0.0% | 175 ms |  | 9% | 20 |
| 12 | 200 | 204.7 | 0.0% | 174 ms | 9% | 8% | 19 |
| 13 | 131 | 42.0 | 0.0% | 290 ms |  | 8% | 19 |

The original server sends CloudWatch one CPU figure every 5 minutes, so most minutes have none.

## before: slowest endpoints

| Endpoint | Requests | p95 |
|---|---|---|
| `/api/v1/air/stations` | 4,770 | 232 ms |
| `/api/v1/proposals` | 4,654 | 228 ms |
| `/api/v1/analytics/summary` | 4,729 | 226 ms |
| `/api/v1/opendata/sdg11` | 4,654 | 225 ms |
| `/api/v1/waste/dispatch` | 4,771 | 216 ms |
| `/api/v1/traffic/state` | 4,780 | 216 ms |
| `/api/v1/energy/state` | 4,704 | 215 ms |
| `/api/v1/planning/scenarios` | 4,713 | 210 ms |
| `/api/v1/waste/bins` | 4,694 | 210 ms |
| `/api/v1/shell/registry` | 13,487 | 209 ms |

## What it means

One server held 200 users with room to spare. CPU stayed below 30%, so the Auto Scaling group (which adds a
server above 50% average CPU) would stay at one server at this load. Where a single server starts to slow down
has not been measured yet. A run with `-e PEAK=800` would find it.
