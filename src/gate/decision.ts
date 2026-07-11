import type { AutoGateResult, GateInput, Issue } from '../domain/types';
import { DetectorRegistry } from './registry';
import { sortEvidence } from './evidence';
import { policyFor } from './policy';
import { canonicalPayload, sha256 } from '../domain/canonical';
export function aggregateGate(input: GateInput, registry: DetectorRegistry): AutoGateResult {
  const raw = registry.run({ input, traceId: input.candidate_draft.model_trace.trace_id });
  const evidence = sortEvidence(raw);
  const hard = [...new Set(evidence.filter(e => policyFor(e.code).severity === 'hard').map(e => e.code))].sort();
  const status = hard.length ? 'fail' as const : 'needs_native_review' as const;
  const warnings: Issue[] = evidence.map(e => ({ code: e.code, message: `Detector ${e.detector_id} reported ${e.code}`, severity: policyFor(e.code).severity === 'hard' ? 'error' : 'warning', spans: e.target_spans }));
  const result = { schema_version: input.schema_version, kind: 'auto' as const, status, publishability: hard.length ? 'not_publishable' as const : 'awaiting_native' as const, job_id: input.job_id, direction: input.direction, source_sha256: input.source_sha256, draft_sha256: input.draft_sha256, config_sha256: input.config_sha256, target_language: input.candidate_draft.target_language, hard_fail_codes: hard, warnings, evidence, trace: input.candidate_draft.model_trace, native_owner_role: input.candidate_draft.target_language === 'ko' ? 'native_ko' as const : 'native_zh' as const, auto_gate_result_sha256: '' };
  return Object.freeze({ ...result, auto_gate_result_sha256: sha256(canonicalPayload('AutoGateResult', result)) });
}
