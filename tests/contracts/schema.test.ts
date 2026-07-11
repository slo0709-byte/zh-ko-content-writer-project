import { describe, expect, it } from 'vitest';
import { DomainError, ErrorCode } from '../../src/domain/errors.js';
import { assertSchemaVersion, validate, validator } from '../../src/domain/schema.js';

describe('Ajv domain schemas', () => {
  const article = { schema_version: '1.0', article_id: 'article-1', source_language: 'ko', blocks: [] };
  const migration = {
    schema_version: '1.0', source_files: [], source_ids: [], article_block_ids: [], anchor_ids: [],
    quote_ids: [], unknown_fields: [], diagnostics: [], error_codes: [], final_decision: null, final_result_sha256: null,
  };

  it('accepts complete current Article and MigrationReport payloads', () => {
    expect(validate('Article', article)).toBe(true);
    expect(validate('MigrationReport', migration)).toBe(true);
    expect(validator('Article')(article)).toBe(true);
  });

  it('rejects missing required fields through Ajv and exposes errors', () => {
    const check = validator('Article');
    expect(check({ schema_version: '1.0', article_id: 'missing-blocks' })).toBe(false);
    expect(check.errors?.some(error => error.keyword === 'required')).toBe(true);
    expect(() => validate('Article', { schema_version: '1.0' })).toThrowError(DomainError);
    try { validate('Article', {}); } catch (error) { expect((error as DomainError).code).toBe(ErrorCode.E_SCHEMA_INVALID); }
  });

  it('asserts the exact schema version at the boundary', () => {
    expect(() => assertSchemaVersion({ schema_version: '1.0' })).not.toThrow();
    expect(() => assertSchemaVersion({ schema_version: '0.9' })).toThrowError(DomainError);
    try { assertSchemaVersion({ schema_version: '0.9' }); } catch (error) { expect((error as DomainError).code).toBe(ErrorCode.E_SCHEMA_VERSION); }
    expect(() => assertSchemaVersion(null)).toThrow();
  });
});
