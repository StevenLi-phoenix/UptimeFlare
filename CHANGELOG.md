# Changelog

All notable changes to this fork are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- Merged upstream lyc8503/UptimeFlare up to `8035521`: the remote-checker Durable Object name includes its location hint (#223), footer spelling (#225).
- Dropped the KV monitor: the platform's kvservice is retired on phm (its contract lives in the `api-cf-services` Worker as Workers KV, with no public route), so `https://api.lishuyu.app/kv/health` stops answering.
- The status and incidents pages take the shared console design of lishuyu.app (`styles/console.css`, tokens copied from the api repository's `packages/ui`): one filled card for the overall state, uptime bars and latency lines per monitor, drawings and icons in place of sentences, dark mode following the system.
- The status page opens on a live map (visitor, Cloudflare, the phm droplet, the Workers, the sites): one node per monitor with its own icon, dots flowing along healthy lines, broken lines in red, the droplet group shaded when the host is down; a node scrolls to its row.
- Every monitor has an icon (its tooltip is now the icon's title), the "22s" age became a ring counting to the next data write, uptime figures have a small ring (to scale; a gap of at least 2% below 100%), and a down day shows its 24 hours with the outages marked.
- Once the next data write is due the page re-reads its props in place instead of waiting for the reload at 300 s.
- The incidents page draws the month as a strip and lists, besides the configured maintenance, the real outages the monitors recorded (red): services that failed together are one card with their icons, times, duration and a shortened reason with addresses removed; 30 cards to a page.
- Months or days outside the 90 days the worker keeps are shown as missing data, not as free of incidents.

### Fixed

- The incidents page no longer crashes when it is filtered by monitor and a maintenance names one that is not in the config.
- An uptime figure no longer rounds up to 100.0% when there was downtime in the period.
- A maintenance still running from an earlier month is listed in the months it touches, not only in the month it started.

### Added

- `expectedHeaders` on HTTP monitors: the check fails when a response header is missing or different.
- "Comments (read + CORS)" monitor: reads a comment thread with the blog's Origin, so a broken database or CORS shows as down while `/comments/health` stays green.
- Weekly "Upstream PR" workflow: merges lyc8503/UptimeFlare `main` into an `upstream/<sha>` branch and opens a PR (or reports a conflict), instead of the upstream `sync.yaml` reset that would drop this fork's changes. The PR body lists each upstream commit, the diffstat, the files this fork also changed, and the full diff. It merges and deploys on its own when the merge is clean, upstream leaves this fork's setup files alone (`uptime.config.ts`, wrangler configs, `deploy.tf`, `deploy/`, `.github/`) and the worker tests, worker build and Pages build pass; otherwise the PR stays open with the reason.
- `npm test`: unit tests for the map layout, the day spans, the month strip, merging outages and data coverage.

## [0.3.0] - 2026-11-01

### Added

- `files-p2p` and `turingtest` monitors in the "Cloudflare Workers" group.

### Changed

- Messages, Notify, Email, Mailbox, Files and Pages moved to the "Cloudflare Workers" group and are probed on their public URL; mailbox tooltip now names its only inbound address, ai@lishuyu.app.

### Removed

- OSS row: oss is retired as a standalone service (it is now the files Worker's internal R2 byte store).

## [0.2.0] - 2026-11-01

### Changed

- Services cut over to Cloudflare Workers (`timeservice`, `commentservice`) are probed on their public URL in a new "Cloudflare Workers" group; core's report only sees the idle phm copy kept for rollback.

### Removed

- Logs and Secrets rows: logservice and secretsservice are retired (api repo docs/edge.md §2.1).

## [0.1.0] - 2026-09-26

### Added

- Core report monitoring: a `coreReport` monitor parses core's `GET https://api.lishuyu.app/health` (`{ ok, plugins: { <pluginId>: <phase> } }`; 200 or 503 both mean core is reachable), and `reportedBy: { monitor, plugin }` monitors derive their status from it without a request of their own. `active` and `probation` count as serving (`worker/src/controller.ts`, tests in `worker/test/`, `npm test` in `worker/`).
- Status page groups: "Platform (phm droplet)" and "Cloudflare Pages".

### Changed

- Only one monitor (`controller`) still goes through the enam RemoteChecker Durable Object; it is the only droplet row charting network latency. The 11 api.lishuyu.app path services are derived from its report by plugin id.
- Droplet hostnames with their own DNS / Cloudflare rules / Caddy site or listener (registry, auth, display, mail, location, pages.shuyuli.com) are probed directly from the cron colo, up/down only. Blog and resume (Cloudflare Pages) are unchanged.
- RemoteChecker exposes a single `check(monitor)` RPC method.

### Removed

- The Deployer row: the webhook deployer was retired with the fabric Host; core deploys through its control socket.
- Per-tick `cloudflare.com/cdn-cgi/trace` lookups in the cron and in every DO check (cron colo can't be pinned; DO checks are labelled by their location hint). Together with the DO consolidation this cuts subrequests per tick from 21 to 9, to bring the scheduled handler under the free-plan 10ms CPU limit (was 11–17ms).
