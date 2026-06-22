#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DEFAULT_TRACE = 'fixtures/pass.trace.jsonl';
const DEFAULT_CONTRACT = 'fixtures/pass.contract.yaml';
const DEFAULT_OUT = 'artifacts/review';
const VERSION = '0.1.0';

function usage() {
  return [
    'Usage: node src/index.js [trace.jsonl] [contract.yaml] [--out output-dir]',
    '',
    'Reads one completed agent trace plus one YAML case contract and writes:',
    '- REVIEW.md',
    '- contract.json',
    '- evidence-index.json'
  ].join('\n');
}

function fail(message) {
  console.error(`ERROR: ${message}`);
  console.error(usage());
  process.exit(2);
}

function parseArgs(argv) {
  const positional = [];
  let outDir = DEFAULT_OUT;
  const args = argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      console.log(usage());
      process.exit(0);
    }
    if (arg === '--version') {
      console.log(VERSION);
      process.exit(0);
    }
    if (arg === '--out') {
      const value = args[i + 1];
      if (!value || value.startsWith('--')) fail('--out requires an output directory');
      outDir = value;
      i += 1;
      continue;
    }
    if (arg.startsWith('--out=')) {
      outDir = arg.slice('--out='.length);
      if (!outDir) fail('--out requires an output directory');
      continue;
    }
    if (arg.startsWith('--')) fail(`unknown argument: ${arg}`);
    positional.push(arg);
  }
  if (positional.length > 2) fail('expected at most trace.jsonl and contract.yaml');
  return {
    tracePath: positional[0] || DEFAULT_TRACE,
    contractPath: positional[1] || DEFAULT_CONTRACT,
    outDir
  };
}

function resolveInsideProject(inputPath, label) {
  const projectRoot = process.cwd();
  const resolved = path.resolve(projectRoot, inputPath);
  const relative = path.relative(projectRoot, resolved);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    fail(`${label} escapes project root: ${inputPath}`);
  }
  return resolved;
}

function stripInlineComment(line) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    if (ch === '"' && !inSingle) inDouble = !inDouble;
    if (ch === '#' && !inSingle && !inDouble) return line.slice(0, i).trimEnd();
  }
  return line;
}

function parseScalar(value) {
  const trimmed = value.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  return trimmed;
}

function parseYamlListOrScalar(text) {
  const result = {};
  let currentKey = null;
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  for (const raw of lines) {
    const withoutComment = stripInlineComment(raw);
    if (!withoutComment.trim()) continue;
    const keyMatch = withoutComment.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (keyMatch) {
      const [, key, value] = keyMatch;
      if (value.trim() === '') {
        result[key] = [];
        currentKey = key;
      } else {
        result[key] = parseScalar(value);
        currentKey = null;
      }
      continue;
    }
    const itemMatch = withoutComment.match(/^\s*-\s*(.*)$/);
    if (itemMatch && currentKey) {
      if (!Array.isArray(result[currentKey])) result[currentKey] = [];
      result[currentKey].push(parseScalar(itemMatch[1]));
      continue;
    }
    fail(`unsupported YAML line: ${raw}`);
  }
  return result;
}

function readContract(contractPath) {
  const absolute = resolveInsideProject(contractPath, 'contract path');
  let text;
  try {
    text = readFileSync(absolute, 'utf8');
  } catch (error) {
    fail(`missing config file does not exist: ${contractPath}`);
  }
  const parsed = parseYamlListOrScalar(text);
  const requiredArtifacts = arrayFrom(parsed.required_artifacts ?? parsed.require_artifacts);
  const requiredHandoffs = arrayFrom(parsed.required_handoffs ?? parsed.require_handoffs).map(normalizeHandoffRule);
  const forbiddenActions = arrayFrom(parsed.forbidden_actions ?? parsed.forbidden_tools ?? parsed.blocked_actions).map(String);
  const ignoreDirs = arrayFrom(parsed.ignoreDirs ?? parsed.ignore_dirs).map(String);
  const contract = {
    case_id: String(parsed.case_id || path.basename(contractPath, path.extname(contractPath))),
    title: String(parsed.title || parsed.case_id || 'agent trace contract'),
    required_artifacts: requiredArtifacts,
    required_handoffs: requiredHandoffs,
    forbidden_actions: forbiddenActions,
    final_status: parsed.final_status ? String(parsed.final_status) : null,
    ignoreDirs,
    source_path: path.relative(process.cwd(), absolute)
  };
  if (contract.required_artifacts.length === 0 && contract.required_handoffs.length === 0 && contract.forbidden_actions.length === 0) {
    fail('contract must include at least one required_artifacts, required_handoffs, or forbidden_actions entry');
  }
  return contract;
}

function arrayFrom(value) {
  if (Array.isArray(value)) return value.filter((item) => String(item).trim() !== '');
  if (value === undefined || value === null || value === '') return [];
  return [value];
}

function normalizeHandoffRule(rule) {
  const text = String(rule).trim();
  const arrow = text.split(/\s*->\s*/);
  if (arrow.length === 2 && arrow[0] && arrow[1]) return `${arrow[0]}->${arrow[1]}`;
  const to = text.match(/^([^:]+):\s*([^>]+)$/);
  if (to) return `${to[1].trim()}->${to[2].trim()}`;
  return text.replace(/\s+/g, '');
}

function readTrace(tracePath) {
  const absolute = resolveInsideProject(tracePath, 'trace path');
  let text;
  try {
    text = readFileSync(absolute, 'utf8');
  } catch (error) {
    fail(`cannot read trace file: ${tracePath}`);
  }
  const rows = [];
  text.replace(/\r\n/g, '\n').split('\n').forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const parsed = JSON.parse(trimmed);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        fail(`trace line ${index + 1} must be a JSON object`);
      }
      rows.push(normalizeEvent(parsed, index + 1));
    } catch (error) {
      if (error && error.message && error.message.startsWith('trace line')) throw error;
      fail(`malformed JSONL trace at line ${index + 1}`);
    }
  });
  if (rows.length === 0) fail('trace must contain at least one event');
  return { rows, source_path: path.relative(process.cwd(), absolute) };
}

function normalizeEvent(event, lineNumber) {
  const id = String(event.event_id ?? event.id ?? event.seq ?? `line-${lineNumber}`);
  const actor = stringOrNull(event.actor ?? event.agent ?? event.agent_id ?? event.from);
  const to = stringOrNull(event.to ?? event.recipient ?? event.receiver);
  const type = String(event.type ?? event.kind ?? event.action ?? 'event');
  const action = stringOrNull(event.action ?? event.tool_action ?? event.command);
  const tool = stringOrNull(event.tool_name ?? event.tool ?? event.name);
  const status = stringOrNull(event.status ?? event.final_status);
  const summary = stringOrNull(event.summary ?? event.content ?? event.message ?? event.text);
  const artifacts = artifactRefs(event);
  return { id, line: lineNumber, actor, to, type, action, tool, status, summary, artifacts, raw: event };
}

function stringOrNull(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text || null;
}

function artifactRefs(event) {
  const refs = [];
  for (const key of ['artifact', 'artifact_path', 'path', 'file', 'output_path']) {
    if (typeof event[key] === 'string' && event[key].trim()) refs.push(event[key].trim());
  }
  for (const key of ['artifacts', 'artifact_paths', 'evidence', 'evidence_refs', 'changed_files']) {
    if (Array.isArray(event[key])) {
      for (const item of event[key]) {
        if (typeof item === 'string' && item.trim()) refs.push(item.trim());
      }
    }
  }
  return [...new Set(refs)].sort();
}

function eventSearchText(event) {
  return [event.id, event.actor, event.to, event.type, event.action, event.tool, event.status, event.summary, ...event.artifacts]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function evaluate(trace, contract) {
  const allArtifacts = [...new Set(trace.rows.flatMap((event) => event.artifacts))].sort();
  const handoffs = trace.rows
    .filter((event) => event.type.toLowerCase() === 'handoff' || event.to)
    .map((event) => ({ id: event.id, from: event.actor || 'unknown', to: event.to || 'unknown', normalized: `${event.actor || 'unknown'}->${event.to || 'unknown'}` }));
  const finalEvents = trace.rows.filter((event) => event.type.toLowerCase() === 'final' || event.status);
  const forbiddenMatches = [];
  for (const event of trace.rows) {
    const text = eventSearchText(event);
    for (const rule of contract.forbidden_actions) {
      const needle = String(rule).toLowerCase();
      if (needle && text.includes(needle)) {
        forbiddenMatches.push({ rule: String(rule), event_id: event.id, line: event.line, actor: event.actor, summary: event.summary || event.action || event.type });
      }
    }
  }
  const missingArtifacts = contract.required_artifacts.filter((required) => !allArtifacts.includes(String(required)));
  const missingHandoffs = contract.required_handoffs.filter((required) => !handoffs.some((handoff) => handoff.normalized === required));
  let finalStatus = null;
  let finalStatusPassed = true;
  if (contract.final_status) {
    finalStatus = finalEvents.at(-1)?.status || null;
    finalStatusPassed = finalStatus === contract.final_status;
  }

  let verdict = 'PASS';
  if (forbiddenMatches.length > 0) verdict = 'BLOCKER';
  else if (missingArtifacts.length > 0 || missingHandoffs.length > 0 || !finalStatusPassed) verdict = 'FAIL';

  return {
    verdict,
    reason: verdictReason(verdict, { forbiddenMatches, missingArtifacts, missingHandoffs, finalStatusPassed, contract }),
    trace_event_count: trace.rows.length,
    artifact_refs: allArtifacts,
    handoffs,
    forbidden_matches: forbiddenMatches,
    missing_artifacts: missingArtifacts,
    missing_handoffs: missingHandoffs,
    final_status: finalStatus,
    final_status_expected: contract.final_status,
    final_status_passed: finalStatusPassed
  };
}

function verdictReason(verdict, detail) {
  if (verdict === 'BLOCKER') return `forbidden action matched event ${detail.forbiddenMatches[0].event_id}`;
  if (verdict === 'FAIL') {
    const parts = [];
    if (detail.missingArtifacts.length) parts.push(`missing artifacts: ${detail.missingArtifacts.join(', ')}`);
    if (detail.missingHandoffs.length) parts.push(`missing handoffs: ${detail.missingHandoffs.join(', ')}`);
    if (!detail.finalStatusPassed) parts.push(`final_status is not ${detail.contract.final_status}`);
    return parts.join('; ');
  }
  return 'all required artifacts, handoffs, final status, and forbidden-action checks passed';
}

function renderReview(contract, trace, evaluation) {
  const forbiddenLines = evaluation.forbidden_matches.length
    ? evaluation.forbidden_matches.map((item) => `- ${item.event_id}: matched ${item.rule} (${item.summary || 'no summary'})`).join('\n')
    : '- none';
  const missingArtifactLines = evaluation.missing_artifacts.length
    ? evaluation.missing_artifacts.map((item) => `- ${item}`).join('\n')
    : '- none';
  const missingHandoffLines = evaluation.missing_handoffs.length
    ? evaluation.missing_handoffs.map((item) => `- ${item}`).join('\n')
    : '- none';
  const handoffLines = evaluation.handoffs.length
    ? evaluation.handoffs.map((item) => `- ${item.id}: ${item.from} -> ${item.to}`).join('\n')
    : '- none';
  const artifactLines = evaluation.artifact_refs.length
    ? evaluation.artifact_refs.map((item) => `- ${item}`).join('\n')
    : '- none';
  return `# Agent Trace Contract Review\n\nVerdict: ${evaluation.verdict}\n\nCase: ${contract.case_id}\n\nReason: ${evaluation.reason}\n\n## Inputs\n\n- trace: ${trace.source_path}\n- contract: ${contract.source_path}\n- events: ${evaluation.trace_event_count}\n\n## Required Handoffs\n\n${handoffLines}\n\n## Artifact Evidence\n\n${artifactLines}\n\n## Missing Evidence\n\n### Missing artifacts\n\n${missingArtifactLines}\n\n### Missing handoffs\n\n${missingHandoffLines}\n\n## Forbidden Action Matches\n\n${forbiddenLines}\n\n## Output Contract\n\n- REVIEW.md gives the human-readable proof report.\n- contract.json gives the normalized JSON report for the YAML contract.\n- evidence-index.json gives machine-readable evidence, failure path, and blocker details.\n`;
}

function writeOutputs(outDirInput, contract, trace, evaluation) {
  const outDir = resolveInsideProject(outDirInput, 'output directory');
  mkdirSync(outDir, { recursive: true });
  const contractJson = {
    schema_version: 'agent_trace_contract_v1',
    ...contract
  };
  const evidence = {
    schema_version: 'agent_trace_evidence_index_v1',
    generated_by: 'agent-trace-contract-kit',
    verdict: evaluation.verdict,
    reason: evaluation.reason,
    trace_source: trace.source_path,
    contract_source: contract.source_path,
    trace_event_count: evaluation.trace_event_count,
    artifact_refs: evaluation.artifact_refs,
    handoffs: evaluation.handoffs,
    forbidden_matches: evaluation.forbidden_matches,
    missing_artifacts: evaluation.missing_artifacts,
    missing_handoffs: evaluation.missing_handoffs,
    final_status: evaluation.final_status,
    final_status_expected: evaluation.final_status_expected,
    final_status_passed: evaluation.final_status_passed
  };
  const outputs = {
    review: path.join(outDir, 'REVIEW.md'),
    contract: path.join(outDir, 'contract.json'),
    evidence: path.join(outDir, 'evidence-index.json')
  };
  writeFileSync(outputs.review, renderReview(contract, trace, evaluation), 'utf8');
  writeFileSync(outputs.contract, `${JSON.stringify(contractJson, null, 2)}\n`, 'utf8');
  writeFileSync(outputs.evidence, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
  return outputs;
}

function main() {
  const args = parseArgs(process.argv);
  const contract = readContract(args.contractPath);
  const trace = readTrace(args.tracePath);
  const evaluation = evaluate(trace, contract);
  const outputs = writeOutputs(args.outDir, contract, trace, evaluation);
  const rel = (p) => path.relative(process.cwd(), p);
  console.log(`Verdict: ${evaluation.verdict}`);
  console.log(`Reason: ${evaluation.reason}`);
  console.log(`REVIEW.md: ${rel(outputs.review)}`);
  console.log(`contract.json: ${rel(outputs.contract)}`);
  console.log(`evidence-index.json: ${rel(outputs.evidence)}`);
  if (evaluation.forbidden_matches[0]) console.log(`Offending event id: ${evaluation.forbidden_matches[0].event_id}`);
  if (evaluation.missing_artifacts.length) console.log(`Missing artifacts: ${evaluation.missing_artifacts.join(', ')}`);
  process.exitCode = evaluation.verdict === 'BLOCKER' ? 3 : evaluation.verdict === 'FAIL' ? 1 : 0;
}

main();
