# Hermes SEO automation

The host schedules `enqueue-seo-cycle.py` every day at 04:00 UTC. Before 2026-09-27, Superbowl.gg jobs used a general free-model route, ended as unpublished `artifact_ready` work and did not improve production.

The Superbowl.gg cycle now uses the registered coding route with Codex preferred and Antigravity available through the guarded router. It may publish only one small reversible change per day (maximum five files and 300 net lines). The prompt explicitly preserves indexed URLs/canonicals, prohibits fabricated sports and SEO data, and makes migrations, mass page generation, affiliate activation, outreach and legal claims report-only.

Automatic publication is fail-closed. The control-plane publisher checks the isolated patch against the fetched production head, runs `pnpm typecheck`, `pnpm test`, `pnpm build`, runs the Playwright visual suite before and after release, records a rollback baseline, pushes the exact validated commit, waits for both Railway services and `/api/health`, and reverts the release if production verification fails.

The daily worker must consult:

- `docs/seo/growth-baseline-2026-09-27.md`
- `data/seo/semrush-screenshot-baseline-2026-09-27.json`
- `data/seo/ai-visibility-prompts.csv`
- `/data-methodology`

No change is a valid daily outcome when evidence is insufficient. Semrush authentication without API units must never be represented as fresh ranking research.
