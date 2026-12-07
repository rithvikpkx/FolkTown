# FolkTown Performance Report

> [!IMPORTANT]
> **Status: AWAITING FIRST MANUAL BASELINE M1 RUN** (`countsTowardBudgets: false`)
> Performance budgets (`[perf]` lines in `docs/final-vision.md` §2) are defined exclusively on Rithvik's MacBook Air M1 (2020), 16 GB (`MacBookAir10,1`), on mains power at 1440×900 scaled in a visible, maximised Chrome window (`V-PERF-001`, `V-PERF-005`).
> Run `pnpm verify:perf --runner Rithvik --swarm-out .swarm/perf/$(date +%F).md` on the baseline M1 weekly to update this report.

- **Verdict:** PENDING BASELINE M1 RUN
- **Harness:** `pnpm verify:perf` (`tools/perf/verify-perf.mjs`, scenarios `S1`–`S8` in `tools/perf/scenarios.mjs`)
- **Quality tier:** `medium`
- **Counts toward `[perf]` budgets:** `false` (until recorded on `MacBookAir10,1` · Apple M1 · 16 GB)

## Budgets Enforced (`V-PERF-009`, `V-PERF-020`, `V-PERF-024`, `V-PERF-025`, `V-PERF-027`)

| Metric | Budget at Medium (`MacBookAir10,1` 16 GB) | Vision ID |
|---|---|---|
| Average frame rate | >= 60 fps | `V-PERF-009` |
| 1 s windows >= 45 fps | >= 99% | `V-PERF-009` |
| Minimum 1 s window | >= 30 fps | `V-PERF-009` |
| Frames > 100 ms | 0 | `V-PERF-020` |
| Frames > 50 ms per 10 min | <= 5 | `V-PERF-020` |
| Frames > 50 ms in 10 s after spawn | 0 | `V-PERF-020` |
| Main-camera draw calls | <= 800 | `V-PERF-024` |
| Shadow-map draw calls | <= 250 | `V-PERF-024` |
| Main-camera triangles | <= 3.00 M | `V-PERF-024` |
| Resident GPU texture memory | <= 1024 MB | `V-PERF-025` |
| Peak JS heap | <= 1024 MB | `V-PERF-027` |
| Peak total tab memory | <= 3072 MB | `V-PERF-027` |
| Full S1–S8 suite wall-clock | <= 60 min | `V-PERF-005` |

## Scenarios (`V-PERF-006`, `V-PERF-007`)

| ID | Name | Duration | Time | Weather | Mode | Summary |
|---|---|---:|---|---|---|---|
| `S1` | Campus walk | 300 s | `15:00` | `clear` | `walk` | Armory -> Mackey -> Slayter -> Bell Tower -> WALC -> Union -> Stewart -> Bechtel -> Cary Quad |
| `S2` | Full online match | 300 s | `14:00` | `clear` | `tdm` | 16 humans (15 `pnpm net:bench` clients), 15 opponents in view >= 60 s |
| `S3` | 128 bots | 300 s | `13:00` | `clear` | `ffa` | Single-player FFA with 128 bots |
| `S4` | Full Free Roam | 300 s | `10:50` | `rain` | `free_roam` | Civilians, traffic, non-combat quests, 10:50 class change in rain |
| `S5` | Sandbox destruction | 300 s | `16:00` | `clear` | `sandbox` | 32 bots, combat quest, sustained gunfire/grenades around Stewart & Union |
| `S6` | Interiors | 300 s | `11:30` | `clear` | `walk` | Walking into and out of WALC, Union, and Armstrong Hall interiors |
| `S7` | Flight | 300 s | `12:30` | `clear` | `free_roam` | Plane at 150 m across campus + car at full speed down State Street |
| `S8` | Night and snow | 300 s | `22:00` | `heavy_snow` | `walk` | `S1` route at 22:00 in heavy snow |
