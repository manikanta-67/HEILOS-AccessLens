# Installation and run guide

## Supported core environment

- A modern desktop or mobile browser with IndexedDB and JavaScript module support.
- Python 3.10+ or another static web server for local hosting.
- Internet is not needed to run the app after the source files are present.

## Run without installing JavaScript packages

1. Extract the repository ZIP into a local folder.
2. Open a terminal in the repository folder.
3. Run:

   ```bash
   cd app
   python3 -m http.server 8000
   ```

4. Open `http://127.0.0.1:8000` in your browser.
5. Create an organisation, building and floor; or select **Load demo workspace** to explore synthetic sample records.

Use `Ctrl+C` in the terminal to stop the local server.

A service worker is registered only on localhost, 127.0.0.1 or HTTPS. It caches the same-origin app shell after a successful initial load. Directly opening `index.html` through `file://` is not supported because browser module and service-worker rules vary by browser.

## Rebuild TypeScript assets

The generated `app/public/main.js` and `app/public/local-store.js` are included. Rebuilding is optional.

Requirements: Node.js 20+ and TypeScript 5.8+.

```bash
npm install
npm run build
```

Only the development compiler is a package dependency. No framework or package is required at browser runtime.

## Optional language tools

| Tool | Runtime / compiler | Command |
|---|---|---|
| Rust engine | Rust stable toolchain | `cd engine/rust && cargo test` |
| Python analytics | Python 3.10+ | `python3 analytics/python/accesslens_analytics.py examples/demo-workspace.json --csv /tmp/accesslens-observations.csv --html /tmp/accesslens-summary.html` |
| Go validator | Go 1.23+ | `go run ./adapters/go/cmd/accesslens-validate examples/demo-workspace.json` |
| C checksum | C11 compiler | `cc -std=c11 -O2 adapters/c/integrity.c -o /tmp/accesslens-integrity` |
| C++ image inspector | C++17 compiler | `c++ -std=c++17 -O2 adapters/cpp/image_inspector.cpp -o /tmp/accesslens-image-inspect` |
| Kotlin model | Kotlin/JVM 1.9+ and JRE 17+ | `kotlinc mobile/kotlin/FieldAudit.kt -include-runtime -d /tmp/field-audit.jar && java -jar /tmp/field-audit.jar` |
| Swift model | Swift 5.8+ | `swiftc -D ACCESSLENS_SMOKE_TEST mobile/swift/FieldAudit.swift -o /tmp/field-audit && /tmp/field-audit` |
| Dart model | Dart 3+ | `dart mobile/dart/bin/smoke.dart` |
| Ruby report | Ruby 3+ | `ruby tools/ruby/report.rb examples/demo-workspace.json /tmp/accesslens-report.html` |
| R summary | R 4+ | Generate CSV with Python, then `Rscript tools/r/analyze.R /tmp/accesslens-observations.csv` |
| Julia optimiser | Julia 1.9+ | `julia tools/julia/budget_optimizer.jl /path/to/actions.tsv 250000` |
| Lua rule evaluator | Lua 5.4+ | `cd tools/lua && lua evaluate.lua 5 4 5 4 1 2 2` |
| Bash automation | Bash 4+ | `bash scripts/test.sh` |

All optional commands are local. Platform companions are data/validation cores, not complete Android, iOS or cross-platform Flutter projects.
