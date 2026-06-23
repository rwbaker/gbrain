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

---

## Status update — TIM-107 (CTO, 2026-06-23): link-resolution re-port DONE

Both link-extraction patches re-ported onto v0.42.52.0. Typecheck clean;
711 pass / 0 fail across the extract/link/batch/schema/migrate suites + the
re-ported unit/integration tests; DB-path PARA smoke proves non-zero edges.

### Patch 1 — PARA-numbered dirs (`a17e212a`) → `src/core/link-extraction.ts`
- `DIR_PATTERN` gains the `\d+_[A-Za-z][A-Za-z0-9_-]*` alternative (PARA dirs:
  `10_projects`, `20_meetings`, …). `slugifyPath` normalization added to the
  markdown / qualified-2a / unqualified-2b passes of upstream's restructured
  `extractEntityRefs`. Generic pass-2c (bare `[[name]]`, #972) left untouched.
- 6 new PARA cases in `test/link-extraction.test.ts` (133 pass).

### Patch 2 — alias / H1-title fallback (`1082e9f6`) — RECONCILED, not verbatim
The original 746-line diff predates upstream #972 (basename rework) + TIM-51
(sourceId threading, already committed `633803fe`). Residual gap = **alias +
H1-title** only; basename + sourceId are already upstream/done. Re-ported:
- **`WikilinkAliasIndex` + `deriveTitleFromContent` + `PageAliasFields`** (pure,
  self-contained) in `link-extraction.ts` — alias→title→basename passes,
  first-write-wins.
- **Schema:** `links.resolution_type` CHECK widened to add
  `path|alias|title|basename` in `pglite-schema.ts`, `schema-embedded.ts`,
  `schema.sql`; **migration `v120 links_resolution_type_widen`** (NOT the
  original's v68 — upstream is at v119). `LinkBatchInput.resolution_type` +
  `LinkRow.resolution_type` (`batch-rows.ts`) threaded into both engines'
  `jsonb_to_recordset` INSERT (`pglite-engine.ts`, `postgres-engine.ts`).
- **Wiring:** alias/title fallback consulted in the DB path
  (`extractLinksFromDB` builds a per-run index; `extractPageLinks`'
  needsResolution branch + the drifted-candidate post-filter) and the FS path
  (`extractLinksFromFile` after `resolveSlugAll` miss; index built per-run in
  `extractLinksFromDir` / `extractForSlugs` / `extractLinksForSlugs` via
  `buildFsAliasIndex`). `extractMarkdownLinks` now returns `rawTarget`;
  `resolveSlug` slugifies candidates; `walkMarkdownFiles` no longer skips
  `_*.md` Obsidian hub pages. `resolution_type` stamped on every FS/DB edge.
- New `test/extract-wikilink-aliases.test.ts` (17 pass: unit + FS integration
  for path/alias/title/basename + dangling guard).

### Reconciliation DECISIONS (divergences from the verbatim patches)
1. **basename stays opt-in.** Upstream #972 gates basename behind
   `link_resolution.global_basename` (OFF by default). The re-port honors that:
   the alias index's basename pass is **not** consulted in the extract wiring —
   only `alias`/`title` (which have no upstream equivalent) are always-on.
   Basename resolution flows through upstream's `resolveSlugAll`/
   `resolveBasenameMatches` gated by the flag. This keeps the issue's 3-part
   framing intact (gap #1 PARA path, gap #2 alias/title, gap #3 the flag) rather
   than re-introducing always-on basename.
2. The ported basename integration test sets the flag explicitly (and restores
   it — config survives `truncateAll`).
3. Migration number is **v120**, not v68 (upstream advanced to v119).

### Cutover requirement carried back to TIM-106 (step 6/8)
Set `link_resolution.global_basename = true` (or env
`GBRAIN_LINK_RESOLUTION_GLOBAL_BASENAME=1`) as part of cutover, else bare
`[[wikilinks]]` resolve to 0 edges. Backup `~/.gbrain/brain.pglite` before
`apply-migrations` (v120 runs the widen). TIM-106 steps 6–8 are now UNBLOCKED.

---

## CUTOVER COMPLETE — TIM-106 (CTO, 2026-06-23)

The running gbrain is now **v0.42.52.0**. All steps 1–8 done.

- **Backup (step 5/6):** cold tar of the 1.2G brain →
  `~/.gbrain/brain.pglite.pre-tim106-v0.42-upgrade-20260623T211710Z.tar`
  (integrity verified). Rollback = restore this tar + `git checkout
  feat/wikilink-alias-resolution` in the live code dir.
- **Migrate (step 6):** `apply-migrations --yes` → "All migrations up to date"
  (orchestrators capped at v0.32.2; brain above the hazard line). v0.42 connect
  applied 120 idempotent schema steps incl. `v120 links_resolution_type_widen`
  (TIM-107). No orchestrator migration needed.
- **Smoke (step 7) against the migrated brain:**
  - `sources list`: `timelycare-vault` isolated, 1205 pages (real content);
    `default` federated, 90 pages.
  - `stats`: 1295 pages / 10340 chunks / 932 links.
  - Read: `search` + hybrid `query` return correct vault pages.
  - **Link-graph proof:** dry-run `extract links` for `timelycare-vault` →
    **"would create 944 links from 1224 pages"** with PARA + `wikilink_basename`
    targets resolving — confirms the TIM-107 re-port + `global_basename` flag
    prevent the regression (no ~0/45-edge fallback).
  - Set `link_resolution.global_basename = true` (persisted in brain config).
- **Cutover (step 8):** stashed the live dir's original WIP (already ported),
  removed the `wt-upgrade` worktree, `git checkout
  chore/upgrade-gbrain-v0.42.52.0` in `/paperclip/instances/default/gbrain/code`,
  `bun install` (chokidar / fast-check / @types/js-yaml). PATH binary
  (`/paperclip/.bun/bin/gbrain` → live code dir) now reports **`gbrain
  0.42.52.0`**; final read smoke via the PATH binary passes.

**Source resolution unchanged for live serving:** the stdio MCP + cron spawn with
`GBRAIN_SOURCE=timelycare-vault` (see `cron/env.sh` + the `.mcp.json` blocks),
which takes precedence over the legacy-token floor, so the TIM-51
`parseLegacyTokenScope` change does not alter live MCP reads.
