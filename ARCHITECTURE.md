# Architecture

## Design goals

1. Local-first: project records remain in the browser profile unless a user exports them.
2. Explainability: the priority score is a visible weighted calculation, not a black-box model.
3. Portability: project JSON is the interchange and backup boundary.
4. Modularity: optional tools use standard file formats and do not block the core browser application.
5. Honest scope: AccessLens is not a certification or compliance determination system.

## System context

```mermaid
flowchart TD
  U[Facility auditor / planning team] --> UI[Browser application]
  UI --> TS[TypeScript workflows]
  TS --> JS[JavaScript local persistence adapter]
  JS --> DB[(IndexedDB)]
  JS --> LS[(localStorage fallback)]
  TS --> SCORE[Deterministic priority calculation]
  TS --> FILES[JSON / CSV / printable HTML]
  FILES --> USER[User-controlled local files]
  FILES --> PY[Python analytics]
  FILES --> GO[Go project validator]
  FILES --> RUBY[Ruby HTML report generator]
  CSV[Observation CSV] --> R[R descriptive analysis]
  TSV[Action TSV] --> JULIA[Julia knapsack utility]
```

## Browser modules

- `app/src/main.ts` owns the application state model, screen rendering, validation, audit workflows, explainable scoring, reporting and export.
- `app/src/local-store.js` owns browser persistence. It tries IndexedDB first and uses localStorage only as a fallback.
- `app/public/styles.css` supplies the responsive visual system, themes, focus styles, reduced-motion behaviour and print rules.
- `app/service-worker.js` caches the same-origin application shell for offline reload after the first load. It does not cache cross-origin content or send project data elsewhere.

## Priority model

Every rating is a user-entered integer from 1 to 5. The browser, Rust, Python and Lua implementations use the same default weights:

| Factor | Input mapping | Default weight |
|---|---|---:|
| Accessibility impact | Higher impact → higher rating | 25 |
| People potentially affected | More people → higher rating | 20 |
| Frequency | More frequent → higher rating | 15 |
| Urgency | More urgent → higher rating | 20 |
| Lack of alternatives | `6 - alternative availability` | 10 |
| Remediation feasibility | `6 - effort` | 5 |
| Cost accessibility | `6 - relative cost band` | 5 |

The score is a weighted average on the 1–5 scale, multiplied by 20 and rounded to one decimal place. Priority labels: Critical ≥ 80; High ≥ 65; Moderate ≥ 45; Low below 45. Weights are normalised by their total, so their raw sum does not need to equal 100.

This is a prioritisation aid only. Low estimated cost or high estimated effort must never be used to dismiss an urgent access or safety need. The actual cost estimate is used in planning and budget comparisons; the cost band is a separate subjective rating.

## Data flow

```mermaid
sequenceDiagram
  participant Auditor
  participant UI as Browser UI
  participant Store as IndexedDB
  participant File as Local JSON file
  Auditor->>UI: Enter observation and ratings
  UI->>UI: Validate fields and calculate score
  UI->>Store: Save complete local workspace
  Auditor->>UI: Export project backup
  UI->>File: Download JSON via browser Blob
  Auditor->>UI: Restore selected project file
  UI->>UI: Validate schema and duplicate IDs
  UI->>Store: Replace local workspace after confirmation
```

## Interchange format

`schemaVersion: 1` JSON stores organisation, building, floor, observation, task, scoring and history arrays. Images are optional data URLs. The browser and language adapters avoid a remote database schema. See [API_CONTRACTS.md](API_CONTRACTS.md).

## Optional language modules

- Rust is a dependency-free library for the scoring rule and its parity tests. It is not currently compiled to WASM.
- Python generates aggregate data and static reports from exported JSON.
- Go validates core JSON shape and duplicate record IDs.
- C computes a non-cryptographic FNV-1a file fingerprint for local change comparison.
- C++ inspects supported local image signatures, dimensions and JPEG EXIF APP1 segment presence. It does not modify the file.
- Kotlin, Swift and Dart provide offline field-observation data models and input validation for potential companion applications.
- Ruby generates a standalone HTML summary.
- R computes descriptive statistics from a generated CSV.
- Julia solves a simplified 0/1 budget allocation problem for a user-prepared TSV.
- Lua holds configurable scoring weights/thresholds and a local evaluator.
- Bash automates build, supported test and source packaging steps.

The language modules are deliberately separate. The browser can run without any of their runtimes.
