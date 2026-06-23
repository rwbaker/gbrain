# gbrain upgrade: v0.35.8.0 → v0.42.52.0 (TIM-105)

Branch: `chore/upgrade-gbrain-v0.42.52.0` (base = upstream `origin/master` @ `bb2e88c4` = v0.42.52.0).

## Why
Running gbrain was **v0.35.8.0** (this checkout; the PATH binary symlinks to
`src/cli.ts`), **135 commits / 7 minor versions behind** upstream
garrytan/gbrain `v0.42.52.0`. The deployed brain is a customized fork: local
TIM patches on top of 0.35.8.0, plus uncommitted WIP. Upstream rebuilds (linear,
not a `git pull`) onto v0.42.52.0 with only the still-needed TIM patches.

## TIM patch reconciliation ledger

| Patch | Subsystem | Decision | Status |
|---|---|---|---|
| TIM-37 salience: exclude `briefings/*` from own Brain Pulse | cycle/salience | **PORT** | ✅ applied clean (`0cc133bd`) |
| TIM-38 anomalies: suppress cohorts w/o baseline history | anomaly | **PORT** | ✅ applied clean (`81134657`) |
| TIM-62 search: env-driven recency default + decay-map | search | **PORT** | ✅ applied; trivial `KNOBS_HASH_VERSION` conflict resolved (kept upstream `=11`) (`80109eef`) |
| TIM-66 search: normalize `/` in FTS query | search/engines | **PORT** | ✅ applied; import conflicts resolved, `normalizeKeywordQuery` wired at all 4 FTS sites (`b0fcdbb1`) |
| TIM-74 OAuth: throw `InvalidTokenError` → 401 not 500 | oauth-provider | **DROP — upstreamed** | upstream already throws `InvalidTokenError` at `oauth-provider.ts:616,701` |
| `feat(extract): PARA-numbered dirs` | link-extraction | **DROP/VERIFY — superseded** | upstream #972 reworked bare-wikilink/`needsResolution` (pass 2c) |
| `feat(extract): wikilink alias/title/basename fallback` | link-extraction | **DROP/VERIFY — superseded** | upstream `v0.42.10.0` shipped opt-in global-basename wikilink resolution (#1388) |
| TIM-94 resolve_symbol_edges logging + liveness watchdog | cycle | **PORT — pending** | bundles TIM-51 + TIM-59 + admin-token; conflicts w/ upstream AbortSignal + suppressBootstrapToken rework |
| TIM-51 sourceId threading (extract/cycle/legacy default source) | extract/cycle/oauth | **PORT — pending** | needed for source-scoped JOINs; merge w/ upstream `signal` param |
| TIM-59 refuse silent zero-walk when link graph empty | cycle | **PORT — pending** | rides in TIM-94 commit |
| `GBRAIN_ADMIN_TOKEN` + `safeHexEqual` automation auth | serve-http | **PORT — pending** | security-sensitive; merge w/ upstream `suppressBootstrapToken` |
| TIM-54 Gemini `max_batch_tokens` + YAML flow-collection skip | ai/recipes, markdown | **PORT — pending** | from uncommitted WIP |

## Remaining steps (review-gated)
1. `bun install` — upstream added deps (`chokidar`, `fast-check`, `js-yaml` types surface as missing in test typecheck).
2. Reconcile TIM-94 bundle in `src/core/cycle.ts` + `src/commands/serve-http.ts`
   (merge both sides — keep upstream `signal: AbortSignal` AND TIM `sourceId`;
   keep upstream `suppressBootstrapToken` AND TIM `GBRAIN_ADMIN_TOKEN`/`safeHexEqual`).
3. Port TIM-54 WIP (`extract.ts` sourceId arg, `google.ts` batch budget, `markdown.ts` YAML skip).
4. Confirm the two link-extraction patches are fully covered by upstream #972/#1388; re-port any residual gap.
5. `bun run typecheck` + `bun run test` green.
6. **Back up `~/.gbrain/brain.pglite`** (history of corruption — `brain.pglite.broken-*` snapshots exist), then `gbrain upgrade` / `gbrain apply-migrations --yes` (forward schema migrations; brain is above the pre-v0.34 bootstrap hazard line).
7. Smoke MCP / extract / search against the migrated brain.
8. Cut over: make this branch the running checkout (the PATH binary follows the checked-out branch).

## Note
Running checkout was restored to `feat/wikilink-alias-resolution` (v0.35.8.0)
after preparing this branch — live gbrain serving content ops is unchanged.
