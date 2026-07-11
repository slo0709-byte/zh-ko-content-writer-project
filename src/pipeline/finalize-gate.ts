import { verify, type KeyObject } from 'node:crypto';
import type { AutoGateResult, FinalGateResult, NativeReviewDecision } from '../domain/types.js';
import { hashJson, canonicalPayload, sha256 } from '../domain/canonical.js';
import { DomainError, ErrorCode } from '../domain/errors.js';
import { validate } from '../domain/schema.js';
import type { FinalizeStore } from '../store/finalize.js';

export type ReviewKeyResolver = (keyId: string, role: string) => string | Uint8Array | KeyObject | undefined;
export type FinalizeOptions = Readonly<{ store?: FinalizeStore; resolveKey?: ReviewKeyResolver; now?: () => string }>;

function fail(code: ErrorCode, message: string): never { throw new DomainError({ code, message }); }
async function audit(options: FinalizeOptions, code: ErrorCode, job_id: string, details: string): Promise<never> {
  if (options.store?.appendAuditError) await options.store.appendAuditError({schema_version:'1.0',error_code:code,job_id,timestamp:(options.now ?? (()=>new Date().toISOString()))(),details});
  fail(code, details);
}

async function validateReview(auto: AutoGateResult, review: NativeReviewDecision, options: FinalizeOptions): Promise<void> {
  validate('NativeReviewDecision', review);
  const checks: [boolean, ErrorCode, string][] = [
    [review.job_id === auto.job_id, ErrorCode.E_REVIEW_JOB_MISMATCH, 'review job mismatch'],
    [review.auto_gate_result_sha256 === auto.auto_gate_result_sha256, ErrorCode.E_REVIEW_AUTO_HASH_MISMATCH, 'review auto hash mismatch'],
    [review.draft_sha256 === auto.draft_sha256, ErrorCode.E_REVIEW_DRAFT_MISMATCH, 'review draft mismatch'],
    [review.config_sha256 === auto.config_sha256, ErrorCode.E_REVIEW_CONFIG_MISMATCH, 'review config mismatch'],
    [review.target_language === auto.target_language, ErrorCode.E_REVIEW_LANGUAGE_MISMATCH, 'review language mismatch'],
    [review.editor_role === auto.native_owner_role, ErrorCode.E_REVIEW_OWNER_MISMATCH, 'review owner mismatch'],
  ];
  let code: ErrorCode | undefined; let message = '';
  for (const [ok, c, m] of checks) if (!ok) { code = c; message = m; break; }
  if (!code) {
    if (review.review_sha256 !== hashJson({ ...review, signature: undefined, review_sha256: undefined })) { code = ErrorCode.E_REVIEW_TAMPERED; message = 'review hash mismatch'; }
    else {
      const key = options.resolveKey?.(review.key_id, review.editor_role);
      if (!key) { code = ErrorCode.E_REVIEW_KEY_UNKNOWN; message = 'review key unknown'; }
      else if (!verify(null, Buffer.from(review.review_sha256, 'utf8'), key instanceof Uint8Array ? Buffer.from(key) : key, Buffer.from(review.signature, 'base64'))) { code = ErrorCode.E_REVIEW_SIGNATURE_INVALID; message = 'review signature invalid'; }
    }
  }
  if (code) {
    if (options.store?.appendAuditError) await options.store.appendAuditError({ schema_version: '1.0', error_code: code, job_id: auto.job_id, timestamp: (options.now ?? (() => new Date().toISOString()))(), details: message });
    fail(code, message);
  }
}

export async function finalizeGate(auto: AutoGateResult, review?: NativeReviewDecision, options: FinalizeOptions = {}): Promise<FinalGateResult> {
  validate('AutoGateResult', auto);
  if (auto.auto_gate_result_sha256 !== sha256(canonicalPayload('AutoGateResult', auto as unknown as Record<string, unknown>))) await audit(options, ErrorCode.E_GATE_INPUT_TAMPERED, auto.job_id, 'auto gate result hash mismatch');
  const now = options.now ?? (() => new Date().toISOString());
  if (review) await validateReview(auto, review, options);
  if (auto.status === 'needs_native_review' && !review) fail(ErrorCode.E_REVIEW_DECISION_INVALID, 'native review required');
  let status: 'pass' | 'not_publishable' | 'escalated' = 'not_publishable';
  if (auto.status === 'fail') status = 'not_publishable';
  else if (review!.decision === 'escalate') status = 'escalated';
  else if (review!.decision === 'reject') status = 'not_publishable';
  else if (review!.decision === 'approve') { if (review!.modifications === 'sentence_structure' || review!.modifications === 'fact_correction') await audit(options, ErrorCode.E_REVIEW_DECISION_INVALID, auto.job_id, 'approval modification is invalid'); status = 'pass'; }
  else await audit(options, ErrorCode.E_REVIEW_DECISION_INVALID, auto.job_id, 'unknown review decision');
  const base = { schema_version: '1.0' as const, final_kind: status, status, publishability: status === 'pass' ? ('publishable' as const) : ('not_publishable' as const), job_id: auto.job_id, direction: auto.direction, source_sha256: auto.source_sha256, draft_sha256: auto.draft_sha256, config_sha256: auto.config_sha256, auto_gate_result_sha256: auto.auto_gate_result_sha256, native_review_sha256: review?.review_sha256 ?? null, target_language: auto.target_language, trace: auto.trace, decision_trace: review ? [auto.status, review.decision, review.modifications] : [auto.status] };
  const result: FinalGateResult = Object.freeze({ ...base, final_result_sha256: hashJson(base) });
  if (options.store) await options.store.append({ schema_version: '1.0', record_id: `final:${auto.job_id}`, job_id: auto.job_id, auto_gate_result_sha256: auto.auto_gate_result_sha256, review_sha256: review?.review_sha256 ?? null, final_result_sha256: result.final_result_sha256, timestamp: now() });
  return result;
}
export const runFinalizeGate = finalizeGate;
