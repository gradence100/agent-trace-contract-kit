# Agent Trace Contract Review

Verdict: PASS

Case: pass-demo

Reason: all required artifacts, handoffs, final status, and forbidden-action checks passed

## Inputs

- trace: fixtures/pass.trace.jsonl
- contract: fixtures/pass.contract.yaml
- events: 6

## Required Handoffs

- evt-002: observer -> builder
- evt-004: builder -> verifier

## Artifact Evidence

- artifacts/implementation.patch
- artifacts/research-notes.md
- artifacts/verifier-report.md

## Missing Evidence

### Missing artifacts

- none

### Missing handoffs

- none

## Forbidden Action Matches

- none

## Output Contract

- REVIEW.md gives the human-readable proof report.
- contract.json gives the normalized JSON report for the YAML contract.
- evidence-index.json gives machine-readable evidence, failure path, and blocker details.
