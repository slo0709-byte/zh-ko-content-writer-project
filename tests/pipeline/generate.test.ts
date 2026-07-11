import { describe, expect, it } from 'vitest';
import { runGenerate } from '../../src/pipeline/generate.js';
import { DeterministicModel } from '../../src/ports/model.js';
import type { TranslationJob } from '../../src/domain/types.js';

const job = (direction: 'ko->zh' | 'zh->ko'): TranslationJob => ({
  schema_version: '1.0',
  job_id: `job-${direction}`,
  source_language: direction === 'ko->zh' ? 'ko' : 'zh',
  target_language: direction === 'ko->zh' ? 'zh' : 'ko',
  direction,
  trace_id: 'trace-1',
  config_ref: { schema_version: '1.0', config_id: 'cfg', version: '1', content_sha256: 'cfg-hash' },
  article: { schema_version: '1.0', article_id: 'a', source_language: direction === 'ko->zh' ? 'ko' : 'zh', blocks: [{ schema_version: '1.0', block_id: 'b1', ordinal: 0, kind: 'body', text: '안녕하세요 세계' }] },
});

describe('offline generate', () => {
  it.each(['ko->zh', 'zh->ko'] as const)('is deterministic for %s', async direction => {
    const model = new DeterministicModel();
    const a = await runGenerate(job(direction), { model });
    const b = await runGenerate(job(direction), { model });
    expect(a).toEqual(b);
    expect(a.target_text).toBeTruthy();
    expect(a.draft_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(a.model_trace.provider).toBe('mock');
    expect(a.block_results[0]!.changes.map(change => change.kind)).toEqual(['translation', 'restructure']);
  });

  it('requires a production API key when no model is injected', async () => {
    await expect(runGenerate(job('ko->zh'))).rejects.toThrow(/OPENAI_API_KEY/);
  });
});
