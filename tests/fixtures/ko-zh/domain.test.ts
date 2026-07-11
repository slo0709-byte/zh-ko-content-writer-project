import { describe, expect, it } from 'vitest';
import { validateArticle } from '../../../src/domain/article.js';
import { extractFacts } from '../../../src/domain/facts.js';
import { extractCausality } from '../../../src/domain/causality.js';
import { compareQuote } from '../../../src/domain/quote.js';

describe('ko→zh fixture domain semantics', () => {
  it('keeps title/body/quote blocks ordered and extracts Korean facts', () => {
    const article = validateArticle({ schema_version: '1.0', article_id: 'ko-zh', source_language: 'ko', blocks: [
      { schema_version: '1.0', block_id: 'title', ordinal: 0, kind: 'title', text: '서울 정책' },
      { schema_version: '1.0', block_id: 'body', ordinal: 1, kind: 'body', text: '2025년 때문에 변화' },
      { schema_version: '1.0', block_id: 'quote', ordinal: 2, kind: 'quote', text: '“반드시 시행해야 합니다”' },
    ]});
    expect(article.blocks.map(b => b.kind)).toEqual(['title', 'body', 'quote']);
    expect(extractFacts(article.blocks[1]!.text).some(f => f.kind === 'time')).toBe(true);
    expect(extractCausality(article.blocks[1]!.text)).toHaveLength(1);
  });

  it('accepts fact-preserving restructure but rejects number and quote changes', () => {
    expect(extractFacts('42명').filter(f => f.kind === 'number').map(f => f.text)).toContain('42');
    expect(extractFacts('43명').filter(f => f.kind === 'number').map(f => f.text)).not.toContain('42');
    expect(compareQuote('“반드시 시행해야 합니다”', '반드시 시행해야 합니다').equal).toBe(true);
    expect(compareQuote('“반드시 시행해야 합니다”', '시행할 수 있습니다').equal).toBe(false);
  });
});
