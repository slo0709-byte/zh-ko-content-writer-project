import type { Span, TypedEvidence } from '../domain/types';
import { ErrorCode } from '../domain/errors';

export type EvidenceInput = Omit<TypedEvidence, 'evidence_id'> & { evidence_id?: string };
const spanKey = (s: Span) => `${s.block_id}:${s.start}:${s.end}:${s.text_sha256}`;
export function validateEvidence(e: EvidenceInput): TypedEvidence {
  if (!e.code || !e.detector_id || !e.detector_version || !e.rule_id || !e.rule_version || !e.trace_id) throw new Error(ErrorCode.E_DETECTOR_INVALID_EVIDENCE);
  if (!Number.isFinite(e.confidence) || e.confidence < 0 || e.confidence > 1) throw new Error(ErrorCode.E_DETECTOR_INVALID_EVIDENCE);
  for (const s of [...e.source_spans, ...e.target_spans]) if (!s.block_id || s.start < 0 || s.end < s.start || !s.text_sha256) throw new Error(ErrorCode.E_DETECTOR_INVALID_EVIDENCE);
  return Object.freeze({ ...e, evidence_id: e.evidence_id ?? `${e.detector_id}:${e.code}:${e.source_spans.map(spanKey).join(',')}` });
}
export function sortEvidence(items: readonly EvidenceInput[]): readonly TypedEvidence[] {
  return items.map(validateEvidence).sort((a,b) => a.code.localeCompare(b.code) || a.detector_id.localeCompare(b.detector_id) || a.evidence_id.localeCompare(b.evidence_id));
}
