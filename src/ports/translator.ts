import type { Direction, Span, Change, ModelTrace } from '../domain/types.js';
import type { ModelPort } from './model.js';

export type TranslationInput = Readonly<{ text: string; direction: Direction; source_spans?: readonly Span[] }>;
export type TranslationOutput = Readonly<{ text: string; changes: readonly Change[]; trace: ModelTrace }>;
export interface TranslatorPort { translate(input: TranslationInput): Promise<TranslationOutput> }

export class ModelTranslator implements TranslatorPort {
  constructor(private readonly model: ModelPort) {}
  async translate(input: TranslationInput): Promise<TranslationOutput> {
    const target = input.direction === 'ko->zh' ? 'natural publication-quality Chinese' : 'natural publication-quality Korean';
    const response = await this.model.generate({
      prompt_version: 'translate-v1',
      prompt: `Translate the source article block into ${target}. Preserve every fact, number, date, name, causal relation, negation, modality, and quotation meaning. Use conventional target-language names and terms. Output only the translated block.\nSOURCE_TEXT:\n${input.text}`,
    });
    return { text: response.text, trace: response.trace, changes: [{ change_id: `translation:${input.direction}:0`, kind: 'translation', source_spans: input.source_spans ?? [], target_spans: [], fact_ids: [], quote_locked: false }] };
  }
}

export class DeterministicTranslator extends ModelTranslator {}
export const MockTranslator = DeterministicTranslator;
