import { describe, expect, it } from 'vitest';
import { runGate } from '../../src/pipeline/gate.js';
import { DetectorRegistry } from '../../src/gate/registry.js';
import { defaultDetectors } from '../../src/gate/detectors.js';
import { buildGateInput } from '../../src/pipeline/build-gate-input.js';
import type { DraftResult } from '../../src/domain/types.js';

const input = (text = '普通文本', signals?: Record<string, unknown>, sourceText = '') => {
  const draft = {
    schema_version: '1.0',
    job_id: 'j',
    target_language: 'zh',
    target_text: text,
    block_results: signals?.quote ? [{
      block_id: 'body',
      target_text: text,
      source_spans: [],
      target_spans: [],
      changes: [{ change_id: 'quote-change', kind: 'restructure', source_spans: [], target_spans: [], fact_ids: [], quote_locked: true }],
    }] : [],
    term_decisions: [],
    model_trace: { schema_version: '1.0', provider: 'deterministic', model: 'm', prompt_version: '1', attempt: 1, trace_id: 'trace' },
    issues: [
      ...(signals?.numberTime ? [{ code: 'E_FACT_NUMBER_TIME', message: 'number/time mismatch', severity: 'error' as const }] : []),
      ...(signals?.polarity ? [{ code: 'E_FACT_NEGATION_MODALITY', message: 'polarity mismatch', severity: 'error' as const }] : []),
      ...(signals?.causality ? [{ code: 'E_CAUSALITY_ALIGNMENT', message: 'causality mismatch', severity: 'error' as const }] : []),
    ],
    config_ref: { schema_version: '1.0', config_id: 'c', version: '1', content_sha256: 'h' },
    draft_sha256: 'd',
  } as DraftResult;
  return buildGateInput({
    job_id: 'j',
    direction: 'ko->zh',
    source_article: { schema_version: '1.0', article_id: 'a', source_language: 'ko', blocks: sourceText ? [{ schema_version: '1.0', block_id: 'body', ordinal: 0, kind: signals?.quote ? 'quote' : 'body', text: sourceText }] : [] },
    candidate_draft: draft,
    locked_config: { schema_version: '1.0', config_id: 'c', version: '1', content_sha256: 'h', rules: {}, config_sha256: 'c' },
  });
};

describe('auto gate policy', () => {
  it('returns only needs_native_review or fail', () => {
    expect(runGate(input()).status).toBe('needs_native_review');
    expect(runGate(input('综上所述')).status).toBe('fail');
  });

  it('detects four hard failures and gives hard precedence', () => {
    const result = runGate(input('x', { quote: true }, '因为他不在2024年说：“你好”'));
    expect(result.status).toBe('fail');
    expect(result.hard_fail_codes).toEqual(expect.arrayContaining(['E_FACT_CAUSALITY', 'E_FACT_NEGATION_MODALITY', 'E_FACT_NUMBER_TIME']));
  });

  it('keeps uncertain style evidence non-hard in a short window', () => {
    const registry = defaultDetectors().register({
      id: 'style',
      version: '1',
      detect: ctx => [{ code: 'E_STYLE_UNCERTAIN', detector_id: 'style', detector_version: '1', rule_id: 'style', rule_version: '1', source_spans: [], target_spans: [], observed: true, expected: false, confidence: 1, provenance: 'candidate_derived', trace_id: ctx.traceId }],
    });
    const result = runGate(input('中性文本'), registry);
    expect(result.status).toBe('needs_native_review');
    expect(result.hard_fail_codes).toEqual([]);
  });

  it('orders evidence and rejects detector registry errors', () => {
    const ordered = new DetectorRegistry().register({ id: 'z', version: '1', detect: () => [] }).register({ id: 'a', version: '1', detect: () => [] });
    expect(ordered.all().map(x => x.id)).toEqual(['a', 'z']);
    expect(() => ordered.register({ id: 'a', version: '2', detect: () => [] })).toThrow('E_DETECTOR_REGISTRY');
    const invalid = defaultDetectors().register({
      id: 'bad',
      version: '1',
      detect: () => [{ code: 'x', detector_id: 'bad', detector_version: '1', rule_id: 'x', rule_version: '1', source_spans: [], target_spans: [], observed: true, expected: false, confidence: 2, provenance: 'candidate_derived', trace_id: 't' }],
    });
    expect(() => runGate(input(), invalid)).toThrow('E_DETECTOR_INVALID_EVIDENCE');
  });
});
