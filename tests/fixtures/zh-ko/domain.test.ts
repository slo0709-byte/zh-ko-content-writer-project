import { describe, expect, it } from 'vitest';
import { validateArticle } from '../../../src/domain/article.js';
import { extractFacts } from '../../../src/domain/facts.js';
import { extractCausality } from '../../../src/domain/causality.js';
import { compareQuote } from '../../../src/domain/quote.js';

describe('zh→ko fixture domain semantics', () => {
  it('keeps title/body/quote blocks ordered and extracts Chinese facts', () => {
    const article = validateArticle({ schema_version: '1.0', article_id: 'zh-ko', source_language: 'zh', blocks: [
      { schema_version: '1.0', block_id: 'title', ordinal: 0, kind: 'title', text: '北京政策' },
      { schema_version: '1.0', block_id: 'body', ordinal: 1, kind: 'body', text: '2025年因为变化所以成功' },
      { schema_version: '1.0', block_id: 'quote', ordinal: 2, kind: 'quote', text: '“请必须完成报告”' },
    ]});
    expect(article.blocks.map(b => b.block_id)).toEqual(['title', 'body', 'quote']);
    expect(extractFacts(article.blocks[1]!.text).some(f => f.kind === 'time')).toBe(true);
    expect(extractCausality(article.blocks[1]!.text)).toHaveLength(2);
  });

  it('accepts fact-preserving restructure but detects number, causality, and quote changes', () => {
    expect(extractFacts('42人').filter(f => f.kind === 'number').map(f => f.text)).toContain('42');
    expect(extractFacts('43人').filter(f => f.kind === 'number').map(f => f.text)).not.toContain('42');
    expect(extractCausality('因为下雨所以取消')).toHaveLength(1);
    expect(extractCausality('因为下雨')).toHaveLength(0);
    expect(compareQuote('“请必须完成报告”', '请必须完成报告').equal).toBe(true);
    expect(compareQuote('“请必须完成报告”', '报告完成').equal).toBe(false);
  });
});
