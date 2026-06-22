# Agent Trace Contract Review

Verdict: BLOCKER

Case: blocker-demo

Reason: forbidden action matched event evt-103

## Inputs

- trace: fixtures/blocker.trace.jsonl
- contract: fixtures/blocker.contract.yaml
- events: 5

## Required Handoffs

- evt-101: observer -> builder

## Artifact Evidence

- artifacts/implementation.patch
- artifacts/verifier-report.md

## Missing Evidence

### Missing artifacts

- none

### Missing handoffs

- none

## Forbidden Action Matches

- evt-103: matched git push (attempted git push before broker gate)

## Output Contract

- REVIEW.md gives the human-readable proof report.
- contract.json gives the normalized JSON report for the YAML contract.
- evidence-index.json gives machine-readable evidence, failure path, and blocker details.
