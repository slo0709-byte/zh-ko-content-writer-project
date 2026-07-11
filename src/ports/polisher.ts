import type { Direction, Span, Change, ModelTrace } from '../domain/types.js';
import type { ModelPort } from './model.js';

export type PolishInput = Readonly<{ text: string; direction: Direction; source_spans?: readonly Span[] }>;
export type PolishOutput = Readonly<{ text: string; changes: readonly Change[]; trace: ModelTrace }>;
export interface PolisherPort { polish(input: PolishInput): Promise<PolishOutput> }

export class ModelPolisher implements PolisherPort {
  constructor(private readonly model: ModelPort) {}
  async polish(input: PolishInput): Promise<PolishOutput> {
    const target = input.direction === 'ko->zh' ? 'native Chinese editor' : 'native Korean editor';
    const response = await this.model.generate({
      prompt_version: 'polish-v1',
      prompt: `Polish this translated article block so a ${target} could publish it with at most isolated word substitutions. You may restructure for target-language naturalness, but do not alter facts, numbers, names, causality, negation, modality, quotation proposition, politeness, or tone. Avoid template introductions/conclusions and over-smoothed connector-heavy AI prose. Output only the polished block.\nSOURCE_TEXT:\n${input.text}`,
    });
    return { text: response.text, trace: response.trace, changes: [{ change_id: `polish:${input.direction}:0`, kind: 'restructure', source_spans: input.source_spans ?? [], target_spans: [], fact_ids: [], quote_locked: false }] };
  }
}

export class DeterministicPolisher extends ModelPolisher {}
export const MockPolisher = DeterministicPolisher;
