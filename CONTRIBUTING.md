# Contributing

Thank you for helping improve AccessLens. Accessibility software should be developed with people who experience the barriers it aims to address.

## Before contributing

- Read `CODE_OF_CONDUCT.md`, `SECURITY.md`, `PRIVACY.md` and `LIMITATIONS.md`.
- Open an issue describing the problem, affected workflow and proposed change.
- For audit categories, scoring changes or accessibility claims, provide the source guidance and explain who should review the proposal.

## Development rules

- Keep the core browser app dependency-free at runtime.
- Do not introduce API keys, hosted services, analytics beacons or remote project-data calls.
- Keep records portable through the versioned JSON contract.
- Validate imports and user input; do not trust project files.
- Keep observed facts separate from assumptions and recommendations.
- Never label an automated score as a legal compliance result or safety determination.
- Preserve keyboard operation, visible focus, labels and text alternatives.
- Avoid adding code in unrelated languages just to inflate language count or file size.

## Pull requests

1. Explain the user problem and expected behaviour.
2. Include tests for validation, calculations, data migration or export changes.
3. Run `tsc -p tsconfig.json` and `bash scripts/test.sh` where dependencies are available.
4. Document any command that could not be run and why.
5. Update documentation and the changelog.
6. Keep changes focused and avoid generated binaries or dependency folders.

## Accessibility review

For UI changes, test keyboard-only navigation, zoom/text scaling, visible focus, screen-reader names, colour contrast and reduced-motion behaviour. Automated checks should supplement—not replace—manual review with disabled people and accessibility specialists.
