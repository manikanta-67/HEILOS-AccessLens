# Testing and verification

## Main application checks

The TypeScript source is compiled with strict type checking:

```bash
tsc -p tsconfig.json
```

Python unit tests:

```bash
python3 -m unittest discover -s analytics/python -p 'test_*.py' -v
```

Go unit tests:

```bash
go test ./adapters/go/cmd/accesslens-validate
```

Supported local tool checks are grouped in `scripts/test.sh`:

```bash
bash scripts/test.sh
```

The script runs Python, Go, C, C++, Kotlin, Swift, Ruby syntax and Bash syntax checks. It creates temporary build artifacts in `build/`; those are excluded from the source archive.

## Test coverage included

- Priority maximum and minimum cases, range validation and zero-weight handling (Python and Rust source tests).
- Empty schema and invalid schema / duplicate identifiers (Go).
- Kotlin and Swift field-audit model valid / invalid records (smoke tests).
- C file fingerprint and C++ image header inspection (compile checks; command-level manual checks should be run with representative fixture files).
- TypeScript compile-time type validation.
- Ruby parser / syntax validation.

## Execution status for this build environment

The actual creation environment provided Python 3.13, Node.js 22, TypeScript 5.8, Go 1.23, GCC/G++ toolchains, Kotlin 1.9, Swift 6.2, Ruby and Bash. It did not provide Rust, Dart, R, Julia or Lua runtimes. Therefore:

| Component | Status |
|---|---|
| TypeScript build | Executed; must be re-run after any further edits |
| Python unit tests | Executed; see final delivery report |
| Go tests | Executed; see final delivery report |
| C compile | Executed; see final delivery report |
| C++ compile | Executed; see final delivery report |
| Kotlin smoke test | Executed; see final delivery report |
| Swift smoke test | Executed; see final delivery report |
| Ruby syntax check | Executed; see final delivery report |
| Bash syntax check | Executed; see final delivery report |
| Rust `cargo test` | Not run: Rust toolchain absent |
| Dart smoke test | Not run: Dart SDK absent |
| R script | Not run: R runtime absent |
| Julia optimiser | Not run: Julia runtime absent |
| Lua evaluator | Not run: Lua runtime absent |

No unavailable test is reported as passed. The final archive contains source and documentation, not compiled executables or fake test results.

## Manual browser QA checklist

- [ ] Open at `http://127.0.0.1:8000` and confirm no external connection is required.
- [ ] Create, edit and delete an organisation.
- [ ] Create, edit and delete a building and floor.
- [ ] Add an observation and inspect its score factors.
- [ ] Change its status, edit it, then delete it.
- [ ] Upload a local floor image and place a marker linked to an observation.
- [ ] Create, edit, update and delete an improvement action.
- [ ] Change the budget and inspect the heuristic shortlist.
- [ ] Export JSON and CSV; import a JSON backup into a clean workspace.
- [ ] Print the report to PDF using the browser print dialog.
- [ ] Reload with network disconnected after service worker installation.
- [ ] Complete keyboard-only and screen-reader review.

A browser automation package was not available, and the installed headless Chromium process stalled during capture. End-to-end browser interaction and screenshot capture were therefore not completed in this environment. Static compilation and local HTTP serving were verified, but the manual browser QA checklist remains outstanding.
