# agent-trace-contract-kit Spec

## Wedge

Read one completed JSONL agent trace plus one YAML case contract and write three deterministic review artifacts: `REVIEW.md`, `contract.json`, and `evidence-index.json`.

## Inputs

- `trace.jsonl`: one JSON object per line. Supported fields include `id`, `event_id`, `actor`, `agent`, `type`, `action`, `tool_name`, `command`, `to`, `status`, `summary`, `path`, `artifact`, `artifacts`, and `evidence_refs`.
- `contract.yaml`: a small local YAML subset with scalar keys and list values.

Supported contract keys:

- `case_id`
- `required_artifacts`
- `required_handoffs`
- `forbidden_actions`
- `final_status`
- `ignoreDirs`

## Verdicts

- `PASS`: all required artifacts, handoffs, final status, and forbidden-action checks pass.
- `BLOCKER`: any forbidden action appears in an event. The review must include the offending event id.
- `FAIL`: no forbidden action appears, but required artifacts, handoffs, or final status are missing.

## Outputs

- `REVIEW.md`: human proof report with verdict, reason, handoffs, artifacts, missing evidence, and forbidden matches.
- `contract.json`: normalized JSON report for the YAML contract.
- `evidence-index.json`: machine-readable proof report for CI or release review.

## Acceptance

- `npm run demo` generates a PASS packet from fixture inputs.
- `npm run demo:blocker` generates a BLOCKER packet with `evt-103` as the offending event id.
- `npm run demo:fail` generates a FAIL packet with missing verifier evidence.
- `npm test` covers PASS, FAIL, BLOCKER, missing config, malformed JSONL, weak contracts, path boundaries, argument errors, `ignoreDirs`, and deterministic repeated output.
- `npm run pack:smoke` succeeds without network calls.
- The package is local-only and does not perform GitHub writes or package publishing.
