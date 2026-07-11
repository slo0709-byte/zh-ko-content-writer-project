import { describe, expect, it } from 'vitest';
import { buildGateInput } from '../../src/pipeline/build-gate-input.js';
import type { Article, ConfigSnapshot, DraftResult } from '../../src/domain/types.js';

const article: Article = {schema_version:'1.0',article_id:'a',source_language:'ko',blocks:[]};
const draft: DraftResult = {schema_version:'1.0',job_id:'j',target_language:'zh',target_text:'x',block_results:[],term_decisions:[],model_trace:{schema_version:'1.0',provider:'deterministic',model:'m',prompt_version:'1',attempt:1,trace_id:'t'},issues:[],config_ref:{schema_version:'1.0',config_id:'c',version:'1',content_sha256:'h'},draft_sha256:'d'};
const config: ConfigSnapshot = {schema_version:'1.0',config_id:'c',version:'1',content_sha256:'h',rules:{policy:'strict'},config_sha256:'c'};

describe('gate input canonical hashes', () => {
  it('hashes each component and the complete input', () => {
    const input = buildGateInput({job_id:'j',direction:'ko->zh',source_article:article,candidate_draft:draft,locked_config:config});
    expect(input.source_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(input.draft_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(input.config_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(input.gate_input_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(buildGateInput({job_id:'j',direction:'zh->ko',source_article:article,candidate_draft:draft,locked_config:config}).gate_input_sha256).not.toBe(input.gate_input_sha256);
  });
  it('changes hashes for tampering, wrong direction, and config changes', () => {
    const base = buildGateInput({job_id:'j',direction:'ko->zh',source_article:article,candidate_draft:draft,locked_config:config});
    expect(buildGateInput({job_id:'j',direction:'ko->zh',source_article:{...article,article_id:'tampered'},candidate_draft:draft,locked_config:config}).source_sha256).not.toBe(base.source_sha256);
    expect(buildGateInput({job_id:'j',direction:'ko->zh',source_article:article,candidate_draft:{...draft,target_text:'changed'},locked_config:config}).draft_sha256).not.toBe(base.draft_sha256);
    expect(buildGateInput({job_id:'j',direction:'ko->zh',source_article:article,candidate_draft:draft,locked_config:{...config,rules:{policy:'weak'}}}).config_sha256).not.toBe(base.config_sha256);
  });
});
