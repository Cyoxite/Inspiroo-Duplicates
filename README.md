# EspoCRM Duplicates Extension

Custom EspoCRM extension that adds a **Duplicates** page for identifying duplicate records across selected entities.

Current focus:

- Leads
- Accounts

Duplicate checks currently planned or implemented:

- email duplicates
- website duplicates
- address duplicates
- summary statistics for duplicate groups

---

## Screenshot

Duplicates view in EspoCRM (`#Duplicates`): grouped Lead and Account duplicates (email, website, address) with links to records and inline delete actions.

![Duplicates page in EspoCRM](screenshots/duplicates-page.png)

---

## Why this exists

EspoCRM does not provide a convenient built-in screen for quickly reviewing duplicate emails, websites, or addresses across Leads and Accounts in a simple operational workflow.

This extension is intended to provide:

- one place to review duplicates,
- quick stats,
- drill-down into matching records,
- a base for future cleanup tooling.

---

## Features

### Current / intended core features

- Duplicates page available in EspoCRM
- duplicate detection for:
  - Lead emails
  - Lead websites
  - Lead addresses
  - Account emails
  - Account websites
  - Account billing addresses
- summary statistics:
  - number of duplicate groups
  - number of records participating in duplicates
  - largest duplicate group
- warnings section for schema or data issues
- record links for opening matched records

### Planned future features

- filter by entity
- filter by Target List
- export to CSV
- duplicate scoring
- domain-only website grouping
- merge suggestions
- master-record suggestion

---

## Repository structure

Typical package structure:

```text
.
├── AGENTS.md
├── README.md
├── manifest.json
├── build_extension.py
├── screenshots/
│   └── duplicates-page.png
└── files/
    ├── client/
    └── custom/
```

For EspoCRM installable packages, `manifest.json` and `files/` must be at the ZIP root.

---

## Building the extension package (`build_extension.py`)

The repository includes `build_extension.py`, a small **Python 3** helper that produces an EspoCRM-ready ZIP: only `manifest.json` at the archive root and everything under `files/`.

### Requirements

- Python 3.6+ (uses the interpreter from `#!/usr/bin/env python3`)

### Usage

From the repository root:

```bash
python3 build_extension.py
```

By default the script:

1. Reads `manifest.json` for `name` and `version`
2. Writes **`dist/<name>-<version>.zip`** (spaces in `name` are replaced with hyphens)
3. Prints the output path

Examples:

```bash
# Explicit repo path (defaults to current directory)
python3 build_extension.py /path/to/Espo-Duplicates

# Custom output file
python3 build_extension.py --out ./inspiroo-duplicates-extension-1.2.3.zip
```

### What goes into the ZIP

- **`manifest.json`** at the ZIP root
- **`files/**`** recursively (same layout EspoCRM expects after upload)

The script skips common junk so it does not pollute the package: `.DS_Store`, `__MACOSX`, `.git`, `.idea`, `.vscode`, `.venv`, `node_modules`, `__pycache__`, and similar path segments (see `is_junk()` in the script).

### Errors

The script exits with a non-zero status if:

- `manifest.json` is missing or invalid JSON
- the `files/` directory is missing

---

## Installation

### Via EspoCRM UI

1. Build the extension ZIP (for example run `python3 build_extension.py`) or use an existing release archive.
2. Open EspoCRM.
3. Go to **Administration → Extensions**.
4. Upload the ZIP package.
5. After install, go to **Administration → Clear Cache**.
6. Hard refresh the browser.
7. Open the page:

```text
#Duplicates
```

If a menu entry is added by the extension, it should also be accessible from there.

---

## Development notes

### Important EspoCRM areas

Common paths used by this extension:

- backend metadata:
  - `custom/Espo/Custom/Resources/...`
- API routes:
  - `custom/Espo/Custom/Resources/routes.json`
- frontend routes:
  - `custom/Espo/Custom/Resources/metadata/app/clientRoutes.json`
- frontend controllers/views:
  - `client/custom/src/...`

### Typical workflow

1. edit source files,
2. package the extension (`python3 build_extension.py` or your own ZIP process),
3. install in EspoCRM,
4. clear cache,
5. hard refresh browser,
6. test page and API,
7. inspect logs if needed.

---

## Debugging

### Browser-side checks

Use browser devtools:

- **Console** for JS/module/controller errors
- **Network** for API responses, especially:
  - `/api/v1/DuplicatesReport`

### Server-side checks

If API returns 500 or the page shows internal server error, inspect:

```bash
tail -n 100 /path/to/espocrm/data/logs/espocrm.log
```

or:

```bash
tail -f /path/to/espocrm/data/logs/espocrm.log
```

Do not guess backend errors without reading the log.

---

## Known pitfalls

### 1. Cache not cleared

After installing or updating metadata, routes, or controllers:

- clear EspoCRM cache,
- hard refresh the browser.

### 2. Wrong client route metadata

If routing is malformed, Espo may show errors like:

- `Action 'null#index' is not found`

### 3. Wrong controller action

If controller action names do not match route expectations, Espo may show:

- `Action 'Duplicates#index' is not found`

### 4. Unsupported frontend helper methods

Do not assume helper methods exist on the controller instance. Prefer standard Espo AJAX access.

### 5. Schema differences

Some entities may not expose the same fields in every instance.

Example:

- `Lead` may use `first_name` + `last_name` instead of `name`

Write backend logic defensively.

---

## API shape

Suggested endpoint:

```text
GET /api/v1/DuplicatesReport
```

Suggested response structure:

```json
{
  "success": true,
  "warnings": [],
  "stats": {},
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

The frontend should tolerate partial data and display warnings where sections could not be computed.

---

## Normalization rules

Duplicate detection is more useful when values are normalized.

### Email
- trim whitespace
- lowercase

### Website
- lowercase
- strip `http://`
- strip `https://`
- strip `www.`
- trim trailing slash

### Address
- combine relevant fields
- normalize whitespace
- lowercase or otherwise normalize consistently

Document exact normalization behavior in code when extending the logic.

---

## Coding conventions

### PHP
- keep code explicit and readable
- do not hardcode schema assumptions without checks
- prefer warnings over hard crashes where possible

### JavaScript
- keep syntax conservative
- follow EspoCRM client module conventions
- avoid modern syntax that may be unsupported in target instances

### Comments
- comments in English only

---

## Packaging releases

When building a release ZIP:

1. update version in `manifest.json`
2. build the package with **`python3 build_extension.py`** (or `--out` with your preferred filename)
3. verify the archive root contains only:
   - `manifest.json`
   - `files/`
4. verify route and controller paths in source match what you ship under `files/`
5. run PHP syntax check if possible
6. install-test in EspoCRM
7. clear cache
8. open `#Duplicates`
9. confirm API returns expected JSON

The default output name is derived from `manifest.json` (`dist/<name>-<version>.zip`). Align with the recommended pattern below when using `--out`.

Recommended filename pattern:

```text
inspiroo-duplicates-extension-x.y.z.zip
```

Examples:

- `inspiroo-duplicates-extension-1.2.2-client-route-fix.zip`
- `inspiroo-duplicates-extension-1.2.3-schema-fix.zip`

---

## Suggested git workflow

A practical commit style for this repo:

- `fix: correct client route metadata`
- `fix: use Espo.Ajax.getRequest in duplicates page`
- `fix: handle Lead schema without name column`
- `feat: add website duplicate stats`
- `feat: add CSV export for duplicate groups`

Keep one logical change per commit when possible.

---

## Roadmap

Suggested next milestones:

### v1
- stable page routing
- stable API endpoint
- duplicate stats
- basic sections for Leads and Accounts

### v1.1
- CSV export
- better warnings
- normalized website matching
- better UI grouping

### v1.2
- Target List filter for Leads
- Team filter
- duplicate severity score

### v2
- merge suggestions
- cleanup workflow
- dashboard widget
- scheduled scans / snapshots

---

## Troubleshooting

### Page does not open
Check:
- frontend route metadata
- controller registration
- cache clear
- browser hard refresh

### API returns 500
Check:
- `data/logs/espocrm.log`
- SQL assumptions
- route/controller class names

### Duplicates missing
Check:
- field normalization
- whether fields are actually populated
- whether custom schema changed field names

### Old behavior still appears after install
Check:
- cache was cleared
- browser cache was cleared
- old package files were not left behind

---

## License / project status

Project status: internal custom extension, under active development.

Add your preferred license here if this repository will be shared publicly.
