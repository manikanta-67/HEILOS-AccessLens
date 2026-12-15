# AccessLens

**HEILOS.TECH — Making Accessibility Measurable. Making Improvements Actionable.**

AccessLens is an offline-first accessibility audit and improvement-planning workspace. It helps organisations structure observations across buildings and floors, understand why an issue has been prioritised, turn observations into assigned actions, compare estimates against a planning budget, and export a portable project file without sending project data to a cloud service.

> **Important:** AccessLens is an assessment and planning assistant. It is not an official accessibility certification tool, legal compliance checker, structural-safety inspection or substitute for professional judgement and consultation with people with disabilities. A score does not prove that a building is accessible, safe or legally compliant.

## The real-world problem

Accessibility barriers are often recorded in disconnected notes, photographs, spreadsheets and maintenance requests. That makes it difficult to connect an observation to a precise building location, understand its impact, agree what should happen next, plan costs and check whether an improvement was completed.

AccessLens provides a structured local record for that work. It is designed for schools, hospitals, libraries, offices, public buildings and community facilities. Its categories cover entrances, ramps, doors, lifts, toilets, corridors, signage, tactile guidance, seating, lighting, emergency information and digital information.

## Current implementation

<details>
<summary>Working in the browser application</summary>

- Organisation, building and floor creation, editing and deletion.
- Audit observations with location, category, observed facts, date, configurable ratings, assumptions, suggested improvements, estimated cost and optional local photograph.
- Deterministic 0–100 priority scoring with a visible factor breakdown and editable weights.
- Local floor-plan image import and issue markers.
- Improvement actions with owners, dates, estimates, dependencies and progress states.
- Budget limit and a transparent priority-per-cost shortlist heuristic.
- Live dashboard and data-derived category, priority and building analytics.
- JSON project backup and restore; CSV observation export; browser print / Save as PDF.
- IndexedDB persistence with localStorage fallback; dark/light theme; keyboard-visible focus; reduced-motion support.
- A clearly separate synthetic demo workspace.

</details>

## Screenshots

No screenshot is included in this initial source package. The local app was served successfully, but the available headless browser process stalled during capture in the creation environment. This is documented rather than substituting a mockup for a real application screenshot.

## Technology architecture

The browser application is dependency-free at runtime. TypeScript is compiled to browser JavaScript during development. Local project records and embedded floor-plan / observation images are stored in IndexedDB, with localStorage as a fallback. A same-origin service worker caches the application shell after first load on localhost or HTTPS. The application does not use API keys, cloud AI, hosted databases, remote authentication or project-data telemetry.

See [ARCHITECTURE.md](ARCHITECTURE.md) and [API_CONTRACTS.md](API_CONTRACTS.md).

## Programming languages and actual responsibilities

The repository contains meaningful source modules in all 15 requested languages. They are not all part of the running browser UI, and platform companions are not represented as finished mobile applications.

| Language | Responsibility | Status |
|---|---|---|
| Rust | Dependency-free deterministic priority engine and unit tests | Source implemented; not compiled in this environment (Rust toolchain unavailable) |
| Python | Offline analytics, CSV export and standalone HTML report generation | Implemented and tested |
| TypeScript | Main browser application and typed workflows | Implemented and type-checked |
| JavaScript | IndexedDB / localStorage persistence adapter | Implemented and type-checked with TypeScript |
| Go | Independent v1 JSON structure and duplicate-ID validator | Implemented and tested |
| C | Local file size and non-cryptographic FNV-1a fingerprint utility | Implemented; compiled during QA |
| C++ | PNG/JPEG/BMP format, dimension and EXIF-segment presence inspector | Implemented; compiled during QA |
| Kotlin | Offline field-audit model and validation companion core | Implemented and smoke-tested; not a full Android UI |
| Swift | Codable offline field-audit model and validation companion core | Implemented and smoke-tested; not a full iOS UI |
| Dart | JSON-capable offline field-audit model for a future tablet companion | Source implemented; Dart SDK unavailable for execution |
| Ruby | Standalone HTML report generator from a project JSON export | Implemented; syntax checked |
| R | Descriptive statistics over the generated observation CSV | Source implemented; R runtime unavailable for execution |
| Julia | Exact 0/1 budget-selection utility over a tab-separated action list | Source implemented; Julia runtime unavailable for execution |
| Lua | Externalisable scoring weights and thresholds with a rule evaluator | Source implemented; Lua runtime unavailable for execution |
| Bash | Repeatable build, test and ZIP packaging scripts | Implemented; shell syntax checked |

The optional language tools are separate, documented utilities. They do not need to be installed to run the main offline application.

## Quick start

### Run the already-built browser app

Requirements: Python 3.10+ (or any static file server) and a modern browser with IndexedDB support.

```bash
cd app
python3 -m http.server 8000
```

Open `http://127.0.0.1:8000`. The app runs locally. After the first successful load, the service worker caches the shell for offline use in supported browsers. No cloud account is required.

### Rebuild the frontend

Requirements: Node.js 20+ and TypeScript 5.8+ (`tsc`). The checked-in compiled browser files are included, so a rebuild is optional.

```bash
npm install
npm run build
```

The application runtime has no third-party JavaScript dependencies. The only npm dependency is the TypeScript development compiler.

## Test and quality commands

```bash
# Main supported checks (Python, Go, C, C++, Kotlin, Swift, Ruby and Bash)
bash scripts/test.sh

# TypeScript strict type-check and build
tsc -p tsconfig.json

# Python unit tests only
python3 -m unittest discover -s analytics/python -p 'test_*.py' -v

# Go validator tests
go test ./adapters/go/cmd/accesslens-validate

# Rust core tests, on a machine with Rust installed
cd engine/rust && cargo test
```

Dart, R, Julia and Lua sources include self-contained modules but require their language runtimes to execute. They were not executed in the creation environment. Exact test status is in [TESTING.md](TESTING.md).

## Sample data

The browser provides a separate **Load demo workspace** action. It replaces the active local workspace after confirmation. A standalone synthetic file is also available at [`examples/demo-workspace.json`](examples/demo-workspace.json). The demo records are fictional examples and must not be presented as real facility data.

## Offline storage and privacy

- Workspace data is stored in browser IndexedDB, with localStorage fallback.
- Optional image attachments are stored as data URLs in the project and included in a downloaded JSON backup.
- The app does not send project data to a server.
- The application makes no third-party analytics or AI calls.
- Browser storage is **not encrypted** by AccessLens. Do not treat a browser profile as a secure records vault.
- Download backups regularly. Clearing browser site data can delete the local workspace.

See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).

## Accessibility and guidance

The interface uses semantic page landmarks, labels, native controls, keyboard-accessible buttons, visible focus styling, responsive layouts, screen-reader status notices, reduced-motion support and accessible text summaries for charts. WCAG 2.2 AA is a development target, not a claim of verified conformance. Automated checks cannot establish full accessibility; human evaluation with people with disabilities is required.

References:

- [W3C Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/)
- [Government of India — Harmonised Guidelines and Space Standard for Universal Accessibility in India, 2021](https://depwd.gov.in/en/document/harmonised-guidelines-and-space-standard-for-universal-accessibility-in-india-2021/)

These are reference materials. AccessLens does not embed a legal rules database and does not determine which requirements apply to a particular site.

## Known limitations

- The main product is a local browser application, not a multi-user hosted service.
- No multi-device synchronisation, accounts, cloud backup or shared collaboration is provided.
- The Rust priority engine is a separately implemented core library and is not yet compiled to WebAssembly or called by the browser build. The current browser scoring implementation is the active runtime path.
- Kotlin and Swift are offline companion model/validation cores, not fully native Android/iOS apps. Dart is an optional model for a future tablet companion.
- The browser budget shortlist is a greedy heuristic. The Julia utility provides a separate exact 0/1 knapsack model when supplied with a TSV action list; neither overrides mandatory work or professional judgement.
- PDF export uses the browser print dialog. No dedicated PDF rendering engine is bundled.
- Photo handling stores user-provided bytes but does not strip EXIF metadata automatically.
- The floor-plan marker view is a simple local image overlay, not a measured CAD/GIS model.
- Full historical trends require repeated audit snapshots; this version does not invent time-series data.
- WCAG and built-environment requirements need human assessment and current local interpretation.

See [LIMITATIONS.md](LIMITATIONS.md) and [ROADMAP.md](ROADMAP.md).

## Repository structure

```text
HEILOS-AccessLens/
├── app/                    # Offline browser application
│   ├── index.html
│   ├── public/              # Compiled JS and CSS served locally
│   ├── src/                 # TypeScript and JS persistence adapter
│   ├── service-worker.js
│   └── manifest.webmanifest
├── engine/rust/             # Dependency-free priority engine
├── analytics/python/        # Offline analytics, CSV/HTML exports and tests
├── adapters/                # Go, C and C++ local tools
├── mobile/                  # Kotlin, Swift and Dart offline companion models
├── tools/                   # Ruby, R, Julia and Lua utilities
├── rules/                   # Lua scoring configuration
├── examples/                # Synthetic demo project export
├── docs/                    # Supplementary diagrams and references
└── scripts/                 # Build, test and packaging scripts
```

## License

MIT. See [LICENSE](LICENSE). Third-party components and their licences should be reviewed before any future dependency is added.

## Maintainer

**B. Mokshith Manikanta**

GitHub: https://github.com/manikanta-67
