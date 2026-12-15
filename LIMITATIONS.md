# Known limitations

This is an initial 0.1.0 engineering release. Use it as a local planning tool and prototype, not as the authoritative record for a statutory inspection or safety decision.

## Product scope

- Single browser profile; no user accounts, teams, concurrent editing or sync.
- No cloud or remote backup. Users control downloaded JSON backups.
- Browser storage is not encrypted. The application does not claim encryption.
- Storage quotas vary by browser and device. Embedded images can increase the size of project exports.
- Import checks the schema version, required arrays and duplicate/missing IDs but does not yet validate every cross-reference, every field range or every possible malformed nested object.
- Duplicate-content detection is not implemented; only duplicate IDs are checked on import / by the Go validator.
- Audit templates are represented by editable categories and default fields; a full reusable template designer is not yet implemented.
- Floor plans are image backgrounds with percentage markers, not georeferenced plans or dimensionally accurate CAD drawings.
- Historical trends are not meaningful until audit snapshots exist; the application avoids generating fictional trend lines.
- Optional photos and floor-plan images are stored as supplied. EXIF metadata is not automatically removed.
- Print-to-PDF depends on the user's browser and selected print settings.
- The UI has not received a full independent WCAG 2.2 AA audit. An accessible design target is not evidence of conformance.

## Scoring

- Ratings are subjective user-entered 1–5 inputs.
- People potentially affected is a qualitative rating, not a measured headcount.
- Cost accessibility is a relative 1–5 rating; actual estimated cost is a separate amount.
- The score is not a prediction of harm, legal status or a professional access assessment.
- The browser budget shortlist is greedy and may miss a better combination. It should not override mandatory work or the judgement of affected people and qualified professionals.

## Language modules

- Rust is a separate dependency-free library; not integrated into the browser runtime and not compiled in this environment because Rust was unavailable.
- Python, Go, C, C++, Kotlin, Swift, TypeScript/JavaScript, Ruby and Bash were available for the declared checks.
- Dart, R, Julia and Lua source could not be executed here because their toolchains were absent.
- Kotlin and Swift modules are field-audit domain models and validators, not native Android/iOS applications.
- Dart is a model/validation core, not a Flutter application.
- C FNV-1a output is a non-cryptographic checksum and must not be described as secure integrity protection.
- C++ image inspection is metadata-presence inspection, not secure image sanitisation or full EXIF parsing.

## Jurisdiction and standards

Requirements differ by jurisdiction, occupancy, building use and applicable law. The included references provide context only; AccessLens does not encode a complete or current legal ruleset. Seek current local guidance and qualified professional review.
