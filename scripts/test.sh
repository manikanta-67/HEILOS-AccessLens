#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
python3 -m unittest discover -s analytics/python -p 'test_*.py' -v
go test ./adapters/go/cmd/accesslens-validate
mkdir -p build
cc -std=c11 -Wall -Wextra -Werror -O2 adapters/c/integrity.c -o build/accesslens-integrity
c++ -std=c++17 -Wall -Wextra -Werror -O2 adapters/cpp/image_inspector.cpp -o build/accesslens-image-inspect
kotlinc mobile/kotlin/FieldAudit.kt -include-runtime -d build/field-audit-kotlin.jar
java -jar build/field-audit-kotlin.jar
swiftc -D ACCESSLENS_SMOKE_TEST mobile/swift/FieldAudit.swift -o build/field-audit-swift
./build/field-audit-swift
ruby -c tools/ruby/report.rb
bash -n scripts/dev.sh scripts/test.sh scripts/package.sh
printf '\nStatic language checks completed. Rust, Dart, R, Julia and Lua need their respective runtimes to execute.\n'
