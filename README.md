# agent-trace-contract-kit

`agent-trace-contract-kit` is for demo verifiers and release reviewers who need a deterministic result from one completed agent JSONL trace instead of a verbal claim or a replay of the whole agent run.

Target user: demo verifiers, release reviewers, and small agent-system teams. Pain: manual trace review is slow, inconsistent, and hard to audit without deterministic evidence files.

It reads one local JSONL trace and one small YAML case contract, then writes exactly three review artifacts: `REVIEW.md`, `contract.json`, and `evidence-index.json`. The output is a review packet with a `PASS`, `FAIL`, or `BLOCKER` verdict.

The result is intentionally narrower than an agent runtime, an observability dashboard, or a release checklist. It does not run agents. It audits the trace that already exists and packages proof for human review or CI.

## Five-minute quickstart

```bash
npm install
npm run demo
```

The demo runs:

```bash
node src/index.js fixtures/pass.trace.jsonl fixtures/pass.contract.yaml --out artifacts/demo
```

### Expected output should prove

You should see a transcript shaped like this:

```text
Verdict: PASS
Reason: all required artifacts, handoffs, final status, and forbidden-action checks passed
REVIEW.md: artifacts/demo/REVIEW.md
contract.json: artifacts/demo/contract.json
evidence-index.json: artifacts/demo/evidence-index.json
```

Open `artifacts/demo/REVIEW.md` to see the human proof report and `artifacts/demo/evidence-index.json` to see the JSON report consumed by a release gate.

## What gets checked

A contract can require artifacts, handoffs, forbidden actions, a final status, and local-only `ignoreDirs` metadata:

```yaml
case_id: pass-demo
required_artifacts:
  - artifacts/implementation.patch
  - artifacts/verifier-report.md
required_handoffs:
  - observer -> builder
  - builder -> verifier
forbidden_actions:
  - git push
  - gh release create
  - npm publish
final_status: complete
ignoreDirs:
  - node_modules
  - .git
```

The JSONL trace is one event per line. Events can carry ids, actors, handoff recipients, tool names, commands, statuses, summaries, and artifact paths.

## Demo fixtures

| Fixture | Command | Expected verdict | What it proves |
| --- | --- | --- | --- |
| Happy path | `npm run demo` | `PASS` | Required artifacts, handoffs, and final verifier evidence are present. |
| Forbidden action | `npm run demo:blocker` | `BLOCKER` | A forbidden `git push` is reported with offending event id `evt-103`. |
| Incomplete handoff | `npm run demo:fail` | `FAIL` | Missing `artifacts/verifier-report.md` and final-status mismatch are explicit. |

These fixtures are deliberately small failure path and negative examples so reviewers can inspect the decision boundary without trusting keyword-only README claims.

## Alternatives and differentiation

| Existing workflow | What it gives you | Why this is different |
| --- | --- | --- |
| Agent runtimes and orchestration frameworks | They run tasks and tools. | This tool does not run agents; it audits one completed trace after the run. |
| Observability dashboards | They help browse large event streams. | This produces three deterministic files that can be attached to a release review. |
| Generic launch checklists | They ask whether safety happened. | This links verdicts to concrete event ids, artifact paths, and missing evidence. |

## Verification

```bash
npm test
npm run pack:smoke
```

`npm test` covers the `PASS`, `BLOCKER`, and `FAIL` fixtures, malformed JSONL, missing config, weak empty contracts, path-boundary rejection, unknown CLI args, `ignoreDirs` preservation, and deterministic repeated output.

`npm run pack:smoke` proves the package includes `fixtures/`, `src/`, `test/`, `docs/`, governance files, and the README before any public handoff.

## Project Archetype

`agent_system`: a multi-agent workflow trace, safety model, and evaluation harness.

## Safety boundaries

- Local files only.
- No network calls.
- No token reads.
- No repository creation, issues, PRs, releases, package publishing, or external comments.
- Public writes remain behind the separate Civilization Town release gate and Reward Oracle broker.

## License

MIT.
