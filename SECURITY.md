# Security policy

## Supported version

The current pre-release line is `0.1.x`. Security fixes should target the current source tree.

## Reporting a vulnerability

Do not publish passwords, personal records, private project exports or exploit details in a public issue. Contact the maintainers through the security contact configured on the eventual GitHub repository. No security mailbox is invented in this source package.

## Data and threat model

AccessLens processes project information locally in the browser. It has no server authentication boundary, no cloud API and no encrypted storage layer. Browser profile access, device compromise, malicious browser extensions, local malware and unsafe exported project files remain relevant risks.

- Treat imported JSON and image files as untrusted input.
- Do not open project exports from unknown sources in a workspace containing sensitive records.
- Keep the browser updated and protect the device account.
- Export backups to a protected location and manage them according to organisational policy.
- The C FNV-1a tool is non-cryptographic and must not be used for authenticity or tamper-proof evidence.
- AccessLens does not encrypt data at rest. Do not store sensitive personal information unless a separate approved policy and technical control covers it.

## Secure development

- No secrets or credentials should be committed.
- Do not add third-party analytics or remote network calls to the core app.
- Pin and review any future external dependencies.
- Validate file schema, IDs, ranges and file sizes.
- Keep image processing local and treat metadata as potentially sensitive.
