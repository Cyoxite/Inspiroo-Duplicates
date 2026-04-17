# AGENTS.md

## Purpose

This repository contains a custom EspoCRM extension that adds a **Duplicates** area for finding duplicate data across selected entities, currently focused on:

- Leads
- Accounts

The extension is intended to be installable through:

- **Administration → Extensions → Select extension package**

and also maintainable as a normal source repository.

---

## Main goals

The extension should stay:

- simple to install,
- conservative in architecture,
- easy to debug,
- compatible with EspoCRM conventions,
- safe for incremental development.

This file is a working guide for agents, assistants, or developers making changes in this repository.

---

## Product scope

Current and planned duplicate checks:

- duplicate emails,
- duplicate websites / domains,
- duplicate addresses,
- summary statistics,
- drill-down into matching records.

Potential future additions:

- filtering by entity,
- filtering by target list or team,
- CSV export,
- merge suggestions,
- canonical "master record" suggestions,
- normalization rules per field type.

---

## Ground rules

### 1. Prefer boring EspoCRM patterns

Do not invent architecture if EspoCRM already has a standard way.

Prefer:

- metadata in `custom/Espo/Custom/Resources/...`
- API routes in `routes.json`
- frontend routes in `metadata/app/clientRoutes.json`
- client controllers/views under `client/custom/src/...`

Avoid fancy abstractions unless they clearly reduce maintenance cost.

### 2. Make one change at a time

When fixing the extension:

- change one layer,
- test,
- inspect logs,
- then continue.

Do not change routing, API shape, SQL, and frontend rendering all at once unless absolutely necessary.

### 3. Treat EspoCRM cache as part of deployment

After backend or metadata changes, assume cache must be rebuilt.

Typical steps after install/update:

1. install extension,
2. `Administration → Clear Cache`,
3. hard refresh browser.

If testing on server shell, also keep in mind that stale metadata may still mislead debugging.

### 4. Never guess blindly after a 500

If the UI shows:

- `Internal server error`
- `500` on `/api/v1/...`

then inspect:

- `data/logs/espocrm.log`

before producing another fix.

### 5. Keep compatibility high

Frontend should use Espo-compatible patterns. Avoid relying on syntax or APIs that may fail on the target EspoCRM version.

Use:

- `Espo.Ajax.getRequest(...)`
- standard controller actions like `actionIndex`
- conservative module definitions

Do not assume newer JS features are safe.

---

## Repository expectations

Typical repository layout for source code should follow something close to:

```text
.
├── AGENTS.md
├── README.md
├── manifest.json
├── files/
│   ├── application/
│   ├── client/
│   └── custom/
└── scripts/
```

If the repository is source-first rather than zip-first, keep raw source under a clean structure and generate the installable ZIP from it.

---

## EspoCRM extension packaging rules

EspoCRM extension packages generally use:

- `manifest.json`
- `files/` directory containing payload files

Example structure:

```text
manifest.json
files/
  custom/
    Espo/
      Custom/
        Resources/
          routes.json
  client/
    custom/
      src/
```

When preparing release ZIPs:

- ZIP the package contents, not the parent project folder by accident.
- Ensure `manifest.json` is at the ZIP root.
- Ensure `files/` is at the ZIP root.

Bad ZIP shape is a common packaging mistake.

---

## Development workflow

### Local source workflow

1. Edit source files in repo.
2. Build package structure if needed.
3. Create installable ZIP.
4. Install in EspoCRM.
5. Clear cache.
6. Test route, API, and UI.
7. Check logs.

### Debug workflow

Use this order:

1. **Routing**
   - Does `#Duplicates` resolve?
   - Does client route map to a real controller?

2. **Frontend controller**
   - Does the page render at all?
   - Are there JS console errors?

3. **API**
   - Does `/api/v1/DuplicatesReport` return JSON?
   - Does Network show `200`, `404`, `500`?

4. **Backend**
   - If `500`, inspect `data/logs/espocrm.log`.

5. **SQL/schema**
   - Verify table and column names against the actual database.

Never skip the log inspection step when backend fails.

---

## Known failure patterns from earlier iterations

These are real categories of failures already encountered and should be avoided.

### 1. Broken client route definitions

Symptom:

- `Action 'null#index' is not found`

Cause:

- wrong `clientRoutes.json` format.

Rule:

- use EspoCRM-supported client route metadata shape with proper `params.controller` and `params.action`.

### 2. Wrong controller action naming

Symptom:

- `Action 'Duplicates#index' is not found`

Cause:

- controller did not expose the action Espo expected.

Rule:

- provide `actionIndex` when route action is `index`.

### 3. Unsupported frontend helper methods

Symptom:

- `this.ajaxGetRequest is not a function`

Cause:

- using an unavailable helper instead of Espo AJAX API.

Rule:

- use `Espo.Ajax.getRequest(...)`.

### 4. SQL schema assumptions

Symptom:

- SQLSTATE unknown column, e.g. `r.name`

Cause:

- assuming entity table has `name` even when instance uses `first_name` and `last_name`.

Rule:

- detect schema defensively.
- do not hardcode one entity layout if multiple layouts are possible.

### 5. Ambiguous package state after repeated installs

Symptom:

- route/controller mismatch after multiple package attempts.

Cause:

- stale cache or overlapping old files.

Rule:

- clear cache after install/update,
- keep package versioning clear,
- prefer clean replace over layered hacks.

---

## Backend guidance

### API design

Keep API responses explicit and stable.

Recommended endpoint pattern:

- `GET /api/v1/DuplicatesReport`

Suggested response envelope:

```json
{
  "success": true,
  "warnings": [],
  "stats": {
    "leadEmailDuplicateGroups": 0,
    "leadEmailDuplicateRecords": 0
  },
  "sections": {
    "leadEmail": [],
    "leadWebsite": [],
    "leadAddress": [],
    "accountEmail": [],
    "accountWebsite": [],
    "accountAddress": []
  }
}
```

If a section cannot be computed because schema differs, do not hard-crash if avoidable. Prefer:

- add warning,
- skip section,
- still return partial results.

### SQL and normalization

Normalization matters more than raw equality.

Examples:

- email → lowercased and trimmed,
- website → strip protocol, strip `www.`, trim trailing slash,
- address → normalized concatenation of fields with whitespace cleanup.

Be explicit about what is considered equal.

### Entity assumptions

Do not assume all EspoCRM entities expose the same columns.

Examples:

- `Lead` may not have `name`,
- `Account` usually has `name`,
- address fields may differ in naming or completeness by entity type or customization.

Before writing query logic, verify schema.

### Defensive coding

Prefer:

- checking column existence,
- checking table existence if joining custom tables,
- returning warnings rather than throwing where reasonable.

But do not silently swallow critical developer errors during development. Log meaningful details.

---

## Frontend guidance

### Controller strategy

Keep the Duplicates page simple:

- one controller,
- one main view,
- one API call,
- minimal derived state.

Do not over-engineer this as a full SPA inside EspoCRM.

### UI expectations

The page should show:

1. top summary stats,
2. warnings,
3. grouped duplicate sections,
4. links to records,
5. counts per duplicate group.

Nice-to-have:

- collapse/expand groups,
- copy-to-clipboard normalized key,
- filter by entity,
- export current view.

### Failure visibility

If API returns an error or warnings:

- show them in the page,
- do not fail silently.

User should know whether the extension found no duplicates or failed to compute them.

---

## Coding rules

### PHP

- Use clear, plain PHP.
- Avoid framework-style cleverness if EspoCRM native classes already handle the job.
- Validate assumptions.
- Keep query-building readable.

### JavaScript

- Keep syntax conservative.
- Avoid bleeding-edge features.
- Use Espo module conventions.
- Keep controller and view names predictable.

### Comments

- Write code comments in English only.
- Keep comments brief and useful.
- Do not comment obvious lines.

---

## Versioning

Use semantic-ish versions:

- `1.0.0` initial package
- `1.0.1` small bugfix
- `1.1.0` feature addition
- `2.0.0` breaking internal or API changes

When releasing a fix, document:

- what was broken,
- what changed,
- whether cache clear is required,
- whether reinstall is recommended.

---

## Release checklist

Before shipping a new ZIP:

1. `manifest.json` version updated
2. package structure validated
3. client route checked
4. API route checked
5. action/controller names checked
6. syntax checked for PHP
7. manual UI smoke test completed
8. API smoke test completed
9. `espocrm.log` checked for unexpected errors
10. installation notes updated in `README.md`

---

## Testing checklist

Minimum smoke test:

1. install extension in EspoCRM,
2. clear cache,
3. open `#Duplicates`,
4. ensure page renders,
5. ensure API responds,
6. ensure stats render,
7. ensure at least one section loads,
8. verify record links open correctly.

If testing against production-like data:

- verify duplicate counts on a known sample,
- verify normalization logic,
- verify no entity permissions issue blocks access.

---

## Troubleshooting guide

### Route opens 404 or action not found

Check:

- frontend route metadata,
- controller path,
- `actionIndex`,
- cache clear.

### Console shows JS module error

Check:

- module name,
- `define(...)` usage,
- unsupported JS syntax,
- referenced view/controller path.

### API returns 500

Check:

- `data/logs/espocrm.log`,
- namespace/class names,
- SQL column names,
- response building.

### No duplicates shown but should exist

Check:

- normalization logic,
- permissions,
- whether source fields are actually stored where expected,
- whether empty values are filtered out too aggressively.

---

## Future roadmap ideas

Good next steps for this extension:

- Target List filtering for Leads
- Team filtering
- dedupe by domain only
- CSV export
- merge candidate flagging
- score duplicate severity
- duplicate dashboard widget
- scheduled duplicate scan snapshot
- cleanup suggestions based on newest/oldest record

---

## Agent instructions

If you are an agent or assistant modifying this repository:

1. read `README.md` first,
2. inspect current package structure before changing paths,
3. keep changes minimal and traceable,
4. prefer one bugfix per commit,
5. when backend breaks, ask for `espocrm.log`,
6. do not claim a package is production-safe unless it was actually tested,
7. always mention when a fix requires:
   - reinstall,
   - clear cache,
   - hard refresh.

If you create a new release archive, include the version in filename, for example:

- `inspiroo-duplicates-extension-1.2.2-client-route-fix.zip`

---

## Final principle

This extension should reduce operational friction in EspoCRM.

Any change that makes the codebase more fragile, harder to install, or harder to debug is likely the wrong change.
