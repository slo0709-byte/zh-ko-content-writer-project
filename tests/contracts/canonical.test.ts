import { describe, expect, it } from 'vitest';
import { DomainError, ErrorCode } from '../../src/domain/errors.js';
import { canonicalize, hashJson, hashUtf8, payloadWhitelist, rejectDuplicateIds, sha256 } from '../../src/domain/canonical.js';

describe('canonical contract', () => {
  it('is stable across object insertion order and nested values', () => {
    const a = { z: 1, nested: { b: true, a: 'text' }, list: [3, null] };
    const b = { list: [3, null], nested: { a: 'text', b: true }, z: 1 };
    expect(canonicalize(a)).toBe('{"list":[3,null],"nested":{"a":"text","b":true},"z":1}');
    expect(hashJson(a)).toBe(hashJson(b));
  });

  it('preserves UTF-8 string-byte sensitivity and rejects non-finite numbers', () => {
    expect(hashUtf8('가')).not.toBe(hashUtf8('가'));
    expect(hashUtf8('')).toBe(sha256(new TextEncoder().encode('')));
    expect(() => canonicalize({ value: Number.NaN })).toThrowError(DomainError);
    try { canonicalize({ value: Infinity }); } catch (error) { expect((error as DomainError).code).toBe(ErrorCode.E_CANONICAL_UNSUPPORTED); }
  });

  it('whitelists only declared payload keys and detects duplicate IDs', () => {
    expect(payloadWhitelist({ id: 'a', keep: 1, secret: 2 }, ['id', 'keep'])).toEqual({ id: 'a', keep: 1 });
    expect(() => rejectDuplicateIds([{ id: 'a' }, { id: 'a' }], 'blocks')).toThrow(/duplicate blocks id/);
    expect(() => rejectDuplicateIds([{ id: 'a' }, { id: 'b' }])).not.toThrow();
  });
});
