import { describe, expect, it } from 'vitest';
import { run } from '../../src/cli.js';
import { DomainError } from '../../src/domain/errors.js';
import { canonicalPayload, sha256 } from '../../src/domain/canonical.js';

const job = {
  schema_version: '1.0' as const,
  job_id: 'cli-job',
  source_language: 'ko' as const,
  target_language: 'zh' as const,
  direction: 'ko->zh' as const,
  article: {
    schema_version: '1.0' as const,
    article_id: 'a1',
    source_language: 'ko' as const,
    blocks: [{ schema_version: '1.0' as const, block_id: 'body', ordinal: 0, kind: 'body' as const, text: '테스트 기사입니다' }],
  },
  config_ref: { schema_version: '1.0' as const, config_id: 'default', version: '1', content_sha256: 'config' },
  trace_id: 'trace-cli',
};

const config = {
  ...job.config_ref,
  rules: {},
  config_sha256: 'config',
};

describe('CLI commands', () => {
  it('runs the real offline pipeline without network', async () => {
    const draft = await run('generate', { job, mock: true }) as any;
    expect(draft.job_id).toBe('cli-job');

    const gateInput = await run('build-gate-input', {
      job_id: job.job_id,
      direction: job.direction,
      source_article: job.article,
      candidate_draft: draft,
      locked_config: config,
    }) as any;
    expect(gateInput.gate_input_sha256).toMatch(/^[a-f0-9]{64}$/);

    const auto = await run('gate', { gate_input: gateInput }) as any;
    expect(auto.kind).toBe('auto');
    expect(['fail', 'needs_native_review']).toContain(auto.status);

    const hardBase = { ...auto, status: 'fail', publishability: 'not_publishable', auto_gate_result_sha256: '' };
    const hardFail = { ...hardBase, auto_gate_result_sha256: sha256(canonicalPayload('AutoGateResult', hardBase)) };
    const final = await run('finalize-gate', { auto: hardFail, mock: true }) as any;
    expect(final.status).toBe('not_publishable');

    expect((await run('calibrate', {} ) as any).n).toBe(32);
    expect((await run('migrate-markdown', { files: { 'brief.md': 'x' } }) as any).final_decision).toBeNull();
  });

  it('returns domain errors for unknown command', async () => {
    await expect(run('nope', {})).rejects.toBeInstanceOf(DomainError);
  });
});
