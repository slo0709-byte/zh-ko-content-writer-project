import { describe, expect, it } from 'vitest';
import { constructSpans, validateArticle } from '../../src/domain/article.js';
import { compareFacts, extractEntities, extractFacts } from '../../src/domain/facts.js';
import { alignCausality, extractCausality } from '../../src/domain/causality.js';
import { compareQuote, quoteSemantics } from '../../src/domain/quote.js';
import type { Article, FactAnchor } from '../../src/domain/types.js';

const block = (block_id: string, ordinal: number, kind: 'title' | 'body' | 'quote', text: string) => ({ schema_version: '1.0' as const, block_id, ordinal, kind, text });

describe('article and semantic evidence', () => {
  it('preserves article ordering and token spans across title, body, and quote blocks', () => {
    const article: Article = { schema_version: '1.0', article_id: 'a1', source_language: 'zh', blocks: [
      block('title', 0, 'title', '北京 发布'), block('body', 1, 'body', '项目 因此 成功'), block('quote', 2, 'quote', '“必须 完成”'),
    ]};
    const validated = validateArticle(article);
    expect(validated.blocks.map(b => b.block_id)).toEqual(['title', 'body', 'quote']);
    expect(constructSpans(validated.blocks[1]!)).toHaveLength(3);
    expect(validated.blocks[2]!.source_spans?.[0]).toMatchObject({ block_id: 'quote', start: 0, end: 3 });
  });

  it('extracts numbers, times, entities, polarity, and modality', () => {
    const text = '北京 2025-06-01 12:30 42% 不 可能';
    const facts = extractFacts(text);
    expect(facts.some(f => f.kind === 'number' && f.text === '42%')).toBe(true);
    expect(facts.some(f => f.kind === 'time' && f.text === '12:30')).toBe(true);
    expect(facts.some(f => f.kind === 'polarity' && f.text === '不')).toBe(true);
    expect(facts.some(f => f.kind === 'modality' && f.text === '可能')).toBe(true);
    expect(extractEntities(text).map(e => e.text)).toContain('北京');
  });

  it('aligns causality and rejects missing relations', () => {
    const source = extractCausality('因为天气恶劣所以航班取消');
    const candidate = extractCausality('날씨가 나빠서 항공편이 취소되었다 따라서 운항이 중단');
    expect(source).toHaveLength(1);
    expect(candidate).toHaveLength(1);
    expect(alignCausality(source, candidate).every(r => r.alignment === 'aligned')).toBe(true);
    expect(() => alignCausality(source, [])).toThrowError(/causal relation count mismatch/);
  });

  it('preserves quote proposition, modality, and politeness', () => {
    expect(quoteSemantics('“请必须完成报告”')).toMatchObject({ proposition: '请完成报告', modality: '必须', politeness: '请' });
    expect(compareQuote('“请必须完成报告”', '请必须完成报告').equal).toBe(true);
    expect(compareQuote('“请必须完成报告”', '请完成报告').equal).toBe(false);
    expect(compareQuote('报告完成', '报告完成').uncertain).toBe(true);
  });

  it('accepts fact-preserving restructure and identifies changed facts', () => {
    const source: FactAnchor[] = [{ schema_version: '1.0', fact_id: 'n', kind: 'number', text: '42', source_spans: [], provenance: 'test' }];
    const restructured: FactAnchor[] = [{ ...source[0]!, text: '42' }];
    const changed: FactAnchor[] = [{ ...source[0]!, text: '43' }];
    expect(compareFacts(source, restructured)).toHaveLength(0);
    expect(compareFacts(source, changed).map(f => f.text)).toEqual(['42']);
  });
});
