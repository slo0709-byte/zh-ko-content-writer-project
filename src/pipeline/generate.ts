import type { DraftResult, ModelTrace, TranslationJob } from '../domain/types.js';
import { validateArticle, constructSpans } from '../domain/article.js';
import { hashJson } from '../domain/canonical.js';
import { type ModelOptions, type ModelPort, OpenAICompatibleModel } from '../ports/model.js';
import type { TranslatorPort } from '../ports/translator.js';
import { ModelTranslator } from '../ports/translator.js';
import type { PolisherPort } from '../ports/polisher.js';
import { ModelPolisher } from '../ports/polisher.js';

export type GenerateOptions = Readonly<{ model?: ModelPort; translator?: TranslatorPort; polisher?: PolisherPort; modelOptions?: ModelOptions }>;

export async function runGenerate(job: TranslationJob, options: GenerateOptions = {}): Promise<DraftResult> {
  const article = validateArticle(job.article);
  const model = options.model ?? new OpenAICompatibleModel();
  const translator = options.translator ?? new ModelTranslator(model);
  const polisher = options.polisher ?? new ModelPolisher(model);
  const results = [];
  let trace: ModelTrace | undefined;

  for (const block of article.blocks) {
    const sourceSpans = block.source_spans ?? constructSpans(block);
    const translated = await translator.translate({ text: block.text, direction: job.direction, source_spans: sourceSpans });
    const polished = await polisher.polish({ text: translated.text, direction: job.direction, source_spans: sourceSpans });
    trace = polished.trace;
    results.push({
      block_id: block.block_id,
      target_text: polished.text,
      source_spans: sourceSpans,
      target_spans: [],
      changes: [...translated.changes, ...polished.changes],
    });
  }

  if (!trace) throw new Error('article has no translatable blocks');
  const target_text = results.map(result => result.target_text).join('\n');
  const base = {
    schema_version: '1.0' as const,
    job_id: job.job_id,
    target_language: job.target_language,
    target_text,
    block_results: results,
    term_decisions: [],
    model_trace: trace,
    issues: [],
    config_ref: job.config_ref,
  };
  return Object.freeze({ ...base, draft_sha256: hashJson(base) });
}

export const generate = runGenerate;
