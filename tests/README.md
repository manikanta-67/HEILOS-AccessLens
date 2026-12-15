# Test fixtures and manual QA

- `../examples/demo-workspace.json` is the synthetic v1 project used for import and reporting checks.
- Python unit tests are maintained beside the analytics package in `analytics/python/test_accesslens_analytics.py`.
- Go validator tests are maintained beside `main.go` in `adapters/go/cmd/accesslens-validate/main_test.go`.
- Kotlin and Swift models contain executable smoke checks.
- Follow the manual browser QA checklist in `TESTING.md` after UI changes.

Do not add real facility records, identifiable people or sensitive images to public test fixtures. Keep all sample observations synthetic.
