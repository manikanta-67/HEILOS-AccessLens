# QA execution record — AccessLens 0.1.0

## Environment

Linux x86_64. Available: Python 3.13.5, Node.js 22.16.0, TypeScript 5.8.3, Go 1.23.2, GCC/G++, Kotlin/JVM 1.9.0, Swift 6.2.1, Ruby and Bash. Unavailable: Rust/Cargo, Dart, R, Julia and Lua.

## Checks executed successfully

| Check | Result | Evidence / scope |
|---|---|---|
| `npm run build` / `tsc -p tsconfig.json` | PASS | Strict TypeScript compile emitted `app/public/main.js` and `local-store.js` |
| Python unit tests | PASS — 6 tests | Priority max/min, invalid rating, zero weights, empty summary, schema validation |
| Go validator tests | PASS — 3 tests | Empty v1 project, wrong version, duplicate record IDs |
| C11 compile | PASS | Built with `-Wall -Wextra -Werror`; ran against demo JSON and printed file size/FNV-1a64 |
| C++17 compile | PASS | Built with `-Wall -Wextra -Werror`; ran on a valid 1×1 PNG and identified dimensions |
| Kotlin smoke test | PASS | Valid/invalid offline field observations |
| Swift smoke test | PASS | Valid/invalid Codable field observations |
| Ruby syntax | PASS | `ruby -c tools/ruby/report.rb` returned `Syntax OK` |
| Ruby report | PASS | Generated standalone HTML report from the demo project |
| Bash syntax | PASS | `bash -n` passed for build, test and packaging scripts |
| JavaScript syntax | PASS | Node ESM syntax check for main/persistence modules and service worker |
| Go demo validation | PASS | `examples/demo-workspace.json` accepted |
| Python demo analytics | PASS | Generated a summary, observation CSV and standalone HTML report |
| Local HTTP serving | PASS | Python static server returned HTTP 200 for `app/index.html` |

The FNV-1a output is a non-cryptographic fingerprint only; it is not a security or authenticity guarantee.

## Checks not executed

| Component | Reason |
|---|---|
| Rust `cargo test` | Rust compiler and Cargo are not installed |
| Dart smoke script | Dart SDK is not installed |
| R analysis script | R/Rscript is not installed |
| Julia optimiser | Julia runtime is not installed |
| Lua evaluator | Lua interpreter is not installed |

These modules are present as source code, but no passing runtime result is claimed for them.

## Not completed

- End-to-end browser interaction testing. The installed headless Chromium process stalled during DOM/screenshot capture; HTTP serving and static compilation were verified, but browser workflows were not independently confirmed here.
- Screenshot delivery. No screenshot is included. A generated mockup would not be an honest substitute for a capture of the running application.
- Independent assistive-technology review or WCAG 2.2 AA audit.

## Packaging

The source ZIP passed `unzip -t` with no archive errors. Generated build binaries, JAR files, object files, `node_modules` and Python bytecode caches are excluded. The final compressed archive size is reported in the delivery message.

No result above implies legal, security, accessibility-conformance or production-readiness certification.
