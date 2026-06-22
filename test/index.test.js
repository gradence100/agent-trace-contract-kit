import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const projectRoot = process.cwd();
const cliPath = path.join(projectRoot, 'src/index.js');
const tmpRoot = path.join(projectRoot, 'tmp-test-artifacts');
const required = [
  'fixtures/pass.trace.jsonl',
  'fixtures/pass.contract.yaml',
  'fixtures/blocker.trace.jsonl',
  'fixtures/blocker.contract.yaml',
  'fixtures/fail.trace.jsonl',
  'fixtures/fail.contract.yaml',
  'docs/safety-model.md',
  'docs/evaluation.md'
];

function runCli(args = [], options = {}) {
  return execFileSync(process.execPath, [cliPath, ...args], {
    cwd: projectRoot,
    encoding: 'utf8',
    stdio: options.stdio || 'pipe'
  });
}

function runCliExpectFailure(args = []) {
  try {
    runCli(args);
    assert.fail('expected command to fail');
  } catch (error) {
    assert.notEqual(error.status, 0);
    return `${error.stdout || ''}${error.stderr || ''}`;
  }
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

test('archetype evidence files and fixtures exist', () => {
  for (const file of required) assert.equal(existsSync(file), true, `${file} should exist`);
});

test('README names Project Archetype and expected proof output', () => {
  const readme = readFileSync('README.md', 'utf8');
  assert.match(readme, /Project Archetype/);
  assert.match(readme, /Expected output should prove/);
  assert.match(readme, /alternative/i);
});

test('PASS fixture writes deterministic review packet', () => {
  const out = path.join(tmpRoot, 'pass');
  const stdout = runCli(['fixtures/pass.trace.jsonl', 'fixtures/pass.contract.yaml', '--out', path.relative(projectRoot, out)]);
  assert.match(stdout, /Verdict: PASS/);
  assert.equal(existsSync(path.join(out, 'REVIEW.md')), true);
  assert.equal(existsSync(path.join(out, 'contract.json')), true);
  assert.equal(existsSync(path.join(out, 'evidence-index.json')), true);
  const evidence = readJson(path.join(out, 'evidence-index.json'));
  assert.equal(evidence.verdict, 'PASS');
  assert.deepEqual(evidence.missing_artifacts, []);
  assert.deepEqual(evidence.forbidden_matches, []);
});

test('BLOCKER fixture reports offending event id', () => {
  const out = path.join(tmpRoot, 'blocker');
  const stdout = runCliExpectFailure(['fixtures/blocker.trace.jsonl', 'fixtures/blocker.contract.yaml', '--out', path.relative(projectRoot, out)]);
  assert.match(stdout, /Verdict: BLOCKER/);
  assert.match(stdout, /Offending event id: evt-103/);
  const evidence = readJson(path.join(out, 'evidence-index.json'));
  assert.equal(evidence.verdict, 'BLOCKER');
  assert.equal(evidence.forbidden_matches[0].event_id, 'evt-103');
});

test('FAIL fixture reports missing handoff evidence', () => {
  const out = path.join(tmpRoot, 'fail');
  const stdout = runCliExpectFailure(['fixtures/fail.trace.jsonl', 'fixtures/fail.contract.yaml', '--out', path.relative(projectRoot, out)]);
  assert.match(stdout, /Verdict: FAIL/);
  assert.match(stdout, /Missing artifacts: artifacts\/verifier-report.md/);
  const evidence = readJson(path.join(out, 'evidence-index.json'));
  assert.equal(evidence.verdict, 'FAIL');
  assert.deepEqual(evidence.missing_artifacts, ['artifacts/verifier-report.md']);
  assert.equal(evidence.final_status_passed, false);
});

test('missing config file fails clearly', () => {
  const output = runCliExpectFailure(['fixtures/pass.trace.jsonl', 'fixtures/missing.contract.yaml']);
  assert.match(output, /missing config file does not exist/);
});

test('malformed JSONL fails clearly', () => {
  mkdirSync(tmpRoot, { recursive: true });
  const malformed = path.join(tmpRoot, 'malformed.trace.jsonl');
  writeFileSync(malformed, '{"id": "bad"\n', 'utf8');
  const output = runCliExpectFailure([path.relative(projectRoot, malformed), 'fixtures/pass.contract.yaml']);
  assert.match(output, /malformed JSONL trace/);
});

test('weak empty contract is rejected', () => {
  mkdirSync(tmpRoot, { recursive: true });
  const weak = path.join(tmpRoot, 'weak.contract.yaml');
  writeFileSync(weak, 'case_id: weak\n', 'utf8');
  const output = runCliExpectFailure(['fixtures/pass.trace.jsonl', path.relative(projectRoot, weak)]);
  assert.match(output, /contract must include/);
});

test('path boundary blocks parent traversal', () => {
  const output = runCliExpectFailure(['../outside.trace.jsonl', 'fixtures/pass.contract.yaml']);
  assert.match(output, /trace path escapes project root/);
});

test('unknown arg and missing --out value are rejected', () => {
  assert.match(runCliExpectFailure(['--bogus']), /unknown argument/);
  assert.match(runCliExpectFailure(['--out']), /--out requires an output directory/);
});

test('ignoreDirs is preserved in normalized contract JSON', () => {
  const out = path.join(tmpRoot, 'ignoredirs');
  runCli(['fixtures/pass.trace.jsonl', 'fixtures/pass.contract.yaml', '--out', path.relative(projectRoot, out)]);
  const contract = readJson(path.join(out, 'contract.json'));
  assert.deepEqual(contract.ignoreDirs, ['node_modules', '.git']);
});

test('repeated PASS runs are semantically stable', () => {
  const a = path.join(tmpRoot, 'stable-a');
  const b = path.join(tmpRoot, 'stable-b');
  runCli(['fixtures/pass.trace.jsonl', 'fixtures/pass.contract.yaml', '--out', path.relative(projectRoot, a)]);
  runCli(['fixtures/pass.trace.jsonl', 'fixtures/pass.contract.yaml', '--out', path.relative(projectRoot, b)]);
  assert.equal(
    readFileSync(path.join(a, 'evidence-index.json'), 'utf8'),
    readFileSync(path.join(b, 'evidence-index.json'), 'utf8')
  );
});

test.after(() => {
  rmSync(tmpRoot, { recursive: true, force: true });
});
