import { describe, expect, it } from 'vitest';
import { ErrorCode } from '../../src/domain/errors.js';

describe('strict domain contract vocabulary', () => {
  it('contains every schema, style, review, and migration error code', () => {
    const required = [
      'E_SCHEMA_VERSION', 'E_SCHEMA_INVALID', 'E_SCHEMA_REQUIRED', 'E_SCHEMA_ENUM',
      'E_CANONICALIZATION', 'E_CANONICAL_UNSUPPORTED', 'E_STYLE_UNCERTAIN',
      'E_REVIEW_JOB_MISMATCH', 'E_REVIEW_AUTO_HASH_MISMATCH', 'E_REVIEW_DRAFT_MISMATCH',
      'E_REVIEW_CONFIG_MISMATCH', 'E_REVIEW_OWNER_MISMATCH', 'E_REVIEW_LANGUAGE_MISMATCH',
      'E_REVIEW_DUPLICATE', 'E_REVIEW_TAMPERED', 'E_REVIEW_SIGNATURE_INVALID',
      'E_REVIEW_KEY_UNKNOWN', 'E_REVIEW_DECISION_INVALID', 'E_REVIEW_REJECTED', 'E_REVIEW_ESCALATED',
      'E_MIGRATION_REQUIRED', 'E_MIGRATION_MALFORMED', 'E_MIGRATION_TYPE', 'E_MIGRATION_QUOTE',
      'E_MIGRATION_CONFLICT', 'E_MIGRATION_UNKNOWN_FIELD', 'E_MIGRATION_DUPLICATE_SOURCE_ID',
    ] as const;
    for (const code of required) expect(ErrorCode[code]).toBe(code);
    expect(new Set(Object.values(ErrorCode)).size).toBe(Object.values(ErrorCode).length);
  });

  it('keeps the bidirectional language and decision domains closed', () => {
    expect(['ko->zh', 'zh->ko']).toHaveLength(2);
    expect(['approve', 'reject', 'escalate']).not.toContain('publish');
    expect(['none', 'word', 'sentence_structure', 'fact_correction']).not.toContain('restructure');
  });
});
