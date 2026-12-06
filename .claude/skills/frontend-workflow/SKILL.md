---
name: frontend-workflow
description: Use when working in fe/ — building or debugging Vue 3 / Vuetify components, views, Pinia stores, the openapi-fetch API client, TanStack Query hooks, i18n, or Vitest component tests; or when pnpm/lint/typecheck/codegen behave oddly. Covers the container-only tooling rule (never run pnpm/node on the host) and the strict-TS regime. Load before editing anything under fe/src.
paths:
  - "fe/src/**"
  - "fe/eslint.config.js"
---

# Frontend Workflow (Vue 3 + Vuetify + strict TS)

For domain terms see `project-concepts`. For end-to-end / Playwright, load
`playwright-e2e`. For the debugging *method*, **REQUIRED BACKGROUND:**
superpowers:systematic-debugging.

## Container-only tooling (non-negotiable)

There is **no host Node or pnpm**. Every FE command runs in a container via
`scripts/fe-in-container.sh <pnpm-script>` (or the `rdt` wrappers). Never run
`pnpm`, `node`, `npx`, or `vite` directly on the host.

| Need | Command |
|---|---|
| Dev server (Vite :5173 → http://my-fam-tree.docker) | `rdt fe` (or `rdt start` for the whole stack) |
| Lint (eslint + typecheck + knip) | `rdt lint` (FE parts) or `scripts/fe-in-container.sh lint` |
| Type-check only | `scripts/fe-in-container.sh typecheck` |
| Component tests (Vitest) | `rdt test` or `scripts/fe-in-container.sh test` |
| Coverage | `scripts/fe-in-container.sh coverage` |
| Regenerate API types after a backend change | `rdt openapi` |

`fe-in-container.sh` routes `test:e2e`/`playwright`/`exec` to the dedicated
`playwright` service; everything else runs `pnpm <script>` in the `fe` service.

## Source layout (`fe/src`)

```
api/           openapi-fetch client, generated schema.d.ts, hooks/, request helpers
components/     common/, layout/, tree/ (d3-based FamilyTree)
views/          page components grouped by route (auth, tree, families, admin, ...)
stores/         Pinia: auth, activeFamily, locale, ui
router/         routes + beforeEach guards (auth hydrate, family reconcile, admin gate)
i18n/           vue-i18n; en.json / de.json
design-system/  Vuetify theme + tokens (TS only)
types/          brand.ts — branded ID types (UserId, FamilyId, ...)
```

`main.ts` installs Pinia, Router, i18n, Vuetify, VueQuery; `App.vue` switches layout
via `route.meta.layout`.

## The API client (the part to get right)

Calls go through the typed `openapi-fetch` client (`src/api/client.ts`) whose
middleware stack injects **`X-Family-Id`** from the activeFamily store, refreshes on
401, translates `problem+json` → `ApiClientError`, and surfaces `meta.warnings` as
toasts. **Do not call the client raw from components.** Use the hooks in
`src/api/hooks/` and the helpers in `src/api/request.ts`:

- `unwrap(call)` — awaits, throws on error, returns inner `data`.
- `expectOk(call)` — for writes whose body you ignore (DELETE/POST).
- `useApiMutation({ mutationFn, success, invalidate, onSuccess })` — wraps
  TanStack `useMutation` with a success toast + query-key invalidation. Errors bubble
  to the central `queryClient` error handler (i18n message from the `code`).

**Generated types:** `src/api/schema.d.ts` is produced by `openapi-typescript` and is
**gitignored — never hand-edit it.** After any backend endpoint change, run
`rdt openapi` (dumps the spec to `fe/openapi.json`, then regenerates the types). An
eslint `no-restricted-imports` rule forbids importing `@/api/schema*` outside
`src/api/` — consume the re-exported types from `src/api/types.ts` instead. The
committed source is `fe/openapi.json`; the full backend→frontend type contract (utoipa
→ `ApiDoc` → `openapi-dump` → `fe/openapi.json` → `openapi-typescript` → `schema.d.ts`)
is described in `project-concepts`.

**Lint regime:** `strictTypeChecked` typescript-eslint plus strict Vue rules; `prettier --check`
(`format:check`); `no-raw-text` (every template string through i18n); folder layers —
`components` may not import `views`; `stores`, `api`, `composables` may not import `views` or
`components`; `utils`, `design-system`, `types` may not import `views`, `components`, `stores` or
`api` (static and dynamic, alias and relative; enforced in `eslint.config.js`, tested in
`tests/eslint-rules/`). The local rule `fe/eslint-rules/no-raw-color.js` forbids hex/rgb/hsl
literals outside `src/design-system/` — add a token instead.

## i18n — translate every user-facing string

**Never hardcode a user-facing string.** Every label, message, and toast goes through
vue-i18n (`useI18n().t('some.key')` / `$t('some.key')`). Catalogs live in
`src/i18n/en.json` (default + fallback) and `src/i18n/de.json` — two locales, nested
keys, loaded in `src/i18n/index.ts`.

When you add a key, **add it to ALL locale files** (`en.json` *and* `de.json`) and keep
them structurally in sync — a key missing from `de` silently falls back to English.
This includes backend errors: a new backend `ErrorCode` slug needs an
`errorCodes.<slug>` entry, and a new field-validation code needs its matching key, in
**both** files — otherwise the toast falls back to the raw English server title.

## Errors, warnings & toasts — always give feedback

Outcomes must be visible to the user as toasts (`useUiStore().pushToast`, rendered by
`components/common/ToastContainer.vue`; kinds `info` / `success` / `error`). The wiring
is centralized — lean on it, don't bypass it:

- **Errors:** every TanStack query/mutation error runs through `queryClient`'s
  `onError` → `reportError` (`src/api/queryClient.ts`), which translates the
  `problem+json` (`fields[]` → `errorCodes.<code>` → server `title`) into an **error
  toast**. So **let API errors propagate** — never `try/catch`-and-swallow. A 401 that
  reaches here means the session is gone → `errorCodes.session_expired` toast.
- **Success:** give positive feedback on writes — pass `success` (an i18n key) to
  `useApiMutation`, which pushes a **success toast** and invalidates queries.
- **Warnings:** the client's `warningsBroadcaster` turns `meta.warnings` into **info
  toasts** automatically.

If you must handle an error locally, still surface a translated toast via
`useUiStore().pushToast({ kind: 'error', message: t('...') })`.

## Form validation

Forms are Vuetify `<v-form @submit.prevent="...">` with `v-text-field`/etc. Use
field-level checks for immediate UX — the `required` attribute, or `:rules="[...]"`
arrays for specific constraints — and keep every rule message i18n'd (`t('...')`).

**The backend is the validation authority.** Handlers return `422` with
`FieldViolation[]` (`{ path, code, message, params }`) whose `code`s are i18n keys; the
central `reportError` translates them (joining multiple with `; `) into an error toast.
So client-side rules are a UX nicety, not the source of truth — don't let them diverge
from the server contract, and don't reimplement complex backend rules in the browser. A
new validation `code` needs an entry in both locale files (see i18n above). Server
violations are not bound per-input today; for per-field display, read `err.body.fields`
off the caught `ApiClientError`.

## Public pages, SEO and first paint

The public pages (`/en`, `/de`, imprint, data policy) are prerendered by vite-ssg; every
other route is served the SPA shell (`fe/index.html`).

- **Head tags come from `usePageMeta` via the `ROUTE_META` map in
  `fe/src/composables/useRouteMeta.ts`.** Routes without `meta.public` are `noindex` and get
  no canonical. `pnpm build` ends with `fe/scripts/check-prerender.js`, which fails the build
  when a prerendered page lacks its own language, title, description, canonical, hreflang,
  robots or JSON-LD. A new public page needs an entry in `expectedPages()` there.
- **`vite-ssg` and `@unhead/vue` must share one unhead major.** With two, the prerender
  silently drops the whole head. Bump them together and let the build check confirm it.
- **Sitemap dates are content dates.** `pages` in `fe/scripts/generate-sitemap.js` holds a
  `lastmod` per page: set it to today in the same commit when a page's text or structure
  changes for readers (not for refactors, styling or dependency bumps).
- **noindex pages are not disallowed in `robots.txt`.** A crawler that may not fetch a page
  never sees its noindex.
- **Theme before first paint.** `fe/index.html` decides light or dark (`theme-init`) and
  switches the prerendered markup (`theme-apply`); `fe/src/design-system/themePreference.ts`
  hands the same theme to Vuetify. Never derive first-render markup from the theme: use
  `useResolvedTheme()` (light until mounted) for an icon, or render both variants and switch
  them in CSS on `[data-theme]` (`fe/src/components/common/TreeScreenshot.vue`).
- **A new route needs an nginx entry.** `.docker/fe/nginx.conf` serves the shell only for the
  routes in its `$spa_route` map and answers anything else with 404; arch-tests compare the
  map with `fe/src/router/index.ts`.
- **Content pages come from a registry and a build flag.** `fe/src/content/pages.json` lists
  them (`slug`, `key`, `group`, `lastmod`); the copy lives under `content.<key>` in
  `fe/src/i18n/{en,de}/content.json` and one view (`ContentPageView.vue`) renders them all.
  Routes, menu, links, prerender list, sitemap and the build check all read the registry, so a
  new page is one registry line plus copy in both languages (300 to 500 words, enforced by
  `fe/tests/content/registry.test.ts`). `VITE_CONTENT_PAGES=false` at build time removes the
  pages, the menu entry and every link; anything else leaves them on. nginx serves them as
  prerendered files (`try_files $uri $uri.html`), so they need no `$spa_route` entry.
- **The shell exists in two languages.** `fe/scripts/generate-shell.js` writes
  `dist/index.de.html` from `dist/index.html` at build time (language, title, descriptions);
  nginx serves it for `/de/…` app routes and 404s. A change to those tags in `fe/index.html`
  must keep the script's replacements matching, or the build fails.
- **Fonts are self-hosted** (`@fontsource/*`, imported in `fe/src/main.ts`). No third-party
  requests from the public site; the data policy says so.

## Strict-TS regime

`tsconfig.json`: `strict` + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`
+ `verbatimModuleSyntax` + `noImplicitReturns`/`noFallthroughCasesInSwitch`/
`noPropertyAccessFromIndexSignature`. ESLint: `no-explicit-any` and
`no-non-null-assertion` are **errors**; `consistent-type-imports` enforced (use
`import type`). `knip` fails on dead exports/deps. Branded IDs live in
`src/types/brand.ts` — don't pass bare strings where a branded ID is expected.
Formatting: 4-space indent, `printWidth: 120` (Prettier matches `.editorconfig`).
File size: non-test files soft 300 / hard 500 lines.

## Component tests (Vitest)

`happy-dom` environment. Tests live in `fe/tests/` mirroring `src/`, named
**`*.test.ts`** (never `.spec.ts`). Composables/hooks use
`fe/tests/helpers/hook-wrapper.ts` (`makeHookWrapper`) which mounts a test component
with Pinia + i18n + vue-query. Coverage gate: `fe/src/` ≥ 80% lines. Run with
`rdt test`.

## Common mistakes

| Symptom | Cause / fix |
|---|---|
| `pnpm: command not found` / wrong node_modules | You ran it on the host. Use `scripts/fe-in-container.sh` / `rdt`. |
| eslint error importing `@/api/schema` | Import the re-export from `src/api/types.ts`, not the generated schema. |
| Types stale after backend change | Run `rdt openapi`; don't edit `schema.d.ts` by hand. |
| `any` / `!` rejected by lint | Narrow the type or use a guard; both are hard errors here. |
| `local/no-raw-color` error | Move the colour into `src/design-system/tokens.ts` and import the token. |
| `no-restricted-imports` layer error | Move the code down a layer (e.g. a helper out of `components/` into `utils/`); never import upward. |
| Raw `client.GET(...)` in a component | Add/extend a hook in `src/api/hooks/` using `unwrap`/`useApiMutation`. |
| Hardcoded user-facing string | Wrap in `t('...')` and add the key to `en.json` **and** `de.json`. |
| Error caught and swallowed (no toast) | Let it propagate to `queryClient` `onError`, or push a translated error toast yourself. |
| New backend `ErrorCode` shows English title | Add an `errorCodes.<slug>` entry to both locale files. |
