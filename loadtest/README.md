# Load test

A [k6](https://k6.io) script that plays residents opening the app and reading city data, ramping from 25 to
200 users over about 12 minutes. It only reads: it never signs in, sends a text, takes a payment, votes, reports
or writes a row, so it is safe to run against production.

Each simulated resident opens a page (`/`, `/citizen/air` or `/citizen`) with the micro-frontend registry,
waits 1 to 3 seconds, reads 3 or 4 city endpoints (bins, routes, traffic, energy, air, analytics, SDG 11,
proposals, planning, live summary) and `/health`, then waits 2 to 5 seconds.

Pass marks: under 1% failed requests, API p95 under 1.5 s, page p95 under 1 s. The run stops early if a quarter
of requests fail for a minute, so it can't keep hammering a server that has fallen over.

## Running it (from a Mac)
```bash
brew install k6                        # once
cd cc-group-1-prosit-3 && git pull     # on the branch with loadtest/
export AWS_PROFILE=bernard             # only used to read CloudWatch afterwards

SKIP_CLOUDWATCH=1 ./loadtest/run.sh smoke -e PROFILE=smoke   # 30 s with 2 users, checks it works
./loadtest/run.sh before                    # the real run, about 16 minutes with the CloudWatch wait
```
After auto scaling is on, the same command with another label: `./loadtest/run.sh after`.
Then `python3 loadtest/report.py before after` prints both runs side by side.

Other options go straight to k6: `-e PEAK=300` for more users, `-e PROFILE=quick` for a 90 s climb,
`-e BASE_URL=https://d1gea2hkrsc6ge.cloudfront.net` for staging.

## What a run saves
`loadtest/results/<label>/`
- `report.md`: the summary, a minute-by-minute table (users, requests a second, p95, errors, CPU, servers) and
  the slowest endpoints
- `k6.txt` and `summary.json`: k6's own summary
- `cloudwatch.json`: server, load balancer and database CPU and connections for the same minutes
- `requests.csv.gz`: every request (not committed, it's large)

The original server sends CPU to CloudWatch only every 5 minutes, so its column is coarse. Servers in the Auto
Scaling group report every minute.
