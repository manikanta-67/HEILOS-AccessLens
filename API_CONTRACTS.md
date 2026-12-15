# API and interchange contracts

AccessLens has no HTTP API and does not expose a cloud service. This document describes the local JSON interchange contract shared by the browser and optional tools.

## Project envelope

A project export is a UTF-8 JSON object with `schemaVersion: 1` and the following arrays:

```json
{
  "schemaVersion": 1,
  "workspaceName": "AccessLens local workspace",
  "organisations": [],
  "buildings": [],
  "floors": [],
  "observations": [],
  "tasks": [],
  "weights": {
    "impact": 25,
    "peopleAffected": 20,
    "frequency": 15,
    "urgency": 20,
    "alternativesGap": 10,
    "effortEase": 5,
    "affordability": 5
  },
  "budgetLimit": 500000,
  "categories": [],
  "history": [],
  "demoWorkspace": false
}
```

## Record shapes

- Organisation: `id`, `name`, `sector`, `location`, `notes`.
- Building: `id`, `organisationId`, `name`, `address`, `type`, `notes`.
- Floor: `id`, `buildingId`, `name`, `level`, `rooms`, `planDataUrl`, `markers`.
- Observation: `id`, `organisationId`, `buildingId`, `floorId`, `title`, `description`, `category`, `location`, seven 1–5 ratings, `estimatedCost`, `observedOn`, `suggestion`, `assumptionNotes`, `status`, optional `photoDataUrl`.
- Task: `id`, `organisationId`, `observationId`, `title`, `owner`, `dueDate`, `estimatedCost`, `status`, `dependencies`, `completionNote`.
- History: `id`, ISO timestamp `date`, `action`, `detail`.

## Enumerations

Observation status: `open`, `in-progress`, `planned`, `resolved`.

Task status: `not-started`, `in-progress`, `completed`.

Priority labels are derived, not persisted: Critical ≥ 80; High ≥ 65; Moderate ≥ 45; Low < 45.

## Rating semantics

The app uses these ratings: impact, people potentially affected, frequency and urgency (1–5, higher means greater concern); alternative availability, remediation effort and relative cost band (1–5, higher means more availability / greater effort / higher relative cost). The last three are inverted for the priority formula as documented in `ARCHITECTURE.md`.

Estimated cost in INR is a planning input. It is distinct from the coarse cost band used by the score.

## File and image limits

- Observation photos: PNG/JPEG/WebP, maximum 2 MB per selected image.
- Floor-plan images: PNG/JPEG/WebP, maximum 3 MB per selected image.
- Images are embedded as data URLs in JSON exports.
- JSON import currently checks the version, required top-level arrays, weights object and duplicate/missing record IDs. The Go validator independently checks JSON shape and duplicate IDs. These checks do not prove that every business relationship is correct.

## Versioning

Breaking changes require a new `schemaVersion` and a migration path. Never silently reinterpret existing rating fields. Unknown fields should be preserved by tools that round-trip a project where practical.

## CSV exports

The browser exports `accesslens-observations.csv`. The Python analytics command can also write a compatible CSV including calculated score and priority label. CSV exports are reporting extracts, not full backups; use the JSON project export to preserve linked records and images.

## TSV for Julia utility

The optional Julia optimiser accepts one action per line:

```text
# action_id<TAB>priority_score<TAB>estimated_cost_inr
ACT-001<TAB>82.5<TAB>45000
ACT-002<TAB>63.0<TAB>22000
```

The optimiser rounds costs up to INR 1,000 units for bounded dynamic programming. It maximises the sum of the supplied scores subject to that rounded budget; it does not understand mandatory works, fairness or professional requirements.
