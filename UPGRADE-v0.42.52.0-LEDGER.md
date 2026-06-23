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

---

## Status update — TIM-106 (CTO, 2026-06-23)

### Done & committed on this branch
- **Step 1 `bun install`** — clean (upstream deps resolved).
- **Step 2 TIM-94 bundle** (`048febf5`) — 3-way `cherry-pick` of `17b36ef7` onto
  v0.42.52.0; both sides kept at every conflict. cycle.ts: upstream
  `signal:AbortSignal` + TIM-51 `sourceId` (reuses `cycleSourceId`) + TIM-59
  zero-walk fallback + resolve_symbol_edges onProgress. serve-http.ts: upstream
  `GBRAIN_ADMIN_BOOTSTRAP_TOKEN`/`suppressBootstrapToken` + TIM `GBRAIN_ADMIN_TOKEN`
  (2nd automation bearer via `isValidBootstrapBearer`, reusing imported
  `safeHexEqual`); admin endpoints + graceful shutdown + watchdog alongside
  upstream /ingest + /webhooks/github.
- **Step 3 TIM-51/54** (`633803fe`) — extract.ts: `ExtractOpts.sourceId` threaded
  through all three fs-walk functions (re-derived; upstream restructured extract,
  old WIP only patched timeline) + stamped on link/timeline batch rows.
  legacy-token-scope.ts: `GBRAIN_LEGACY_DEFAULT_SOURCE` honored at the shared
  `parseLegacyTokenScope` chokepoint. google.ts: embedding `max_batch_tokens`.
  TIM-66 regression test added.
- **Dropped (confirmed):** TIM-54 markdown.ts flow-skip → superseded by upstream
  `yamlSafeLoad` disambiguation; TIM-74 oauth 401 → already upstream.
- **Step 5 typecheck** — `tsc --noEmit` clean. `test/pglite-engine.test.ts`
  101 pass / 0 fail (incl. new TIM-66 test). Full unit suite: in-progress.

### Step 4 verification — CUTOVER GATE (link-extraction patches NOT fully superseded)
Runtime-probed against upstream. The ledger's "superseded by #972/#1388" assumption
was **wrong**. Concrete gaps for the timelycare-vault (Obsidian + PARA):
- **PARA-numbered dirs (`a17e212a`) — GAP.** Path-qualified wikilinks
  `[[10_Projects/foo]]` (the form TimelyCare authors) resolve to **0 edges** in
  every mode: upstream `DIR_PATTERN` has no `\d+_word` alternative, so they fall
  to #972 pass-2c `needsResolution` → basename lookup, which strips slashes and
  never matches. Recurs the original "947 wikilinks → 0 edges" failure.
- **Alias / H1-title fallback (`1082e9f6`) — GAP.** Upstream wikilink resolution
  is **basename-only**; no frontmatter-`aliases:` and no H1-title resolution
  exist (those have no upstream equivalent). ~21 title/alias-resolved vault edges
  would be lost.
- **Basename — COVERED but opt-in, OFF by default.** Requires
  `GBRAIN_LINK_RESOLUTION_GLOBAL_BASENAME=1` (or `gbrain config set
  link_resolution.global_basename true`). When OFF, bare wikilinks → 0 edges.

**Conclusion:** cutting over now would regress the brain's link graph. Steps 6–8
(backup + `apply-migrations` + smoke + cutover) are **deferred** behind a
link-resolution re-port (re-port `a17e212a` PARA dirs + `1082e9f6` alias/title
index against upstream's reworked extract; set the global_basename flag), tracked
as a child issue of TIM-106. Patch 2 is ~746 lines and touches the schema, so it
reconciles alongside the brain migration. Live v0.35.8.0 checkout remains the
running gbrain until parity is restored.
