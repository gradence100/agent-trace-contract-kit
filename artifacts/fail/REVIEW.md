# Agent Trace Contract Review

Verdict: FAIL

Case: fail-demo

Reason: missing artifacts: artifacts/verifier-report.md; final_status is not complete

## Inputs

- trace: fixtures/fail.trace.jsonl
- contract: fixtures/fail.contract.yaml
- events: 4

## Required Handoffs

- evt-201: observer -> builder
- evt-203: builder -> verifier

## Artifact Evidence

- artifacts/implementation.patch

## Missing Evidence

### Missing artifacts

- artifacts/verifier-report.md

### Missing handoffs

- none

## Forbidden Action Matches

- none

## Output Contract

- REVIEW.md gives the human-readable proof report.
- contract.json gives the normalized JSON report for the YAML contract.
- evidence-index.json gives machine-readable evidence, failure path, and blocker details.
