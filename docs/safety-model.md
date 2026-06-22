# Safety Model

`agent-trace-contract-kit` is local-only review packaging.

Allowed behavior:

- read local JSONL traces
- read local YAML case contracts
- create local output artifacts under the chosen `--out` directory
- preserve local `ignoreDirs` metadata for reviewer context

Forbidden behavior:

- network calls
- token reads
- repository creation
- issues, pull requests, releases, package publishing, or external comments
- path traversal outside the project root

The CLI rejects parent-directory input paths and has no dependency that can perform hidden GitHub or package-registry writes. External publishing stays behind a separate release gate and Reward Oracle broker.
