import { ErrorCode } from '../domain/errors';

export type GateSeverity = 'hard' | 'uncertain';
export type Policy = Readonly<{ code: string; severity: GateSeverity; ruleId: string; ruleVersion: string }>;

export const GATE_POLICY: Readonly<Record<string, Policy>> = Object.freeze({
  [ErrorCode.E_FACT_UNCERTAIN]: { code: ErrorCode.E_FACT_UNCERTAIN, severity: 'uncertain', ruleId: 'fact', ruleVersion: '1' },
  [ErrorCode.E_FACT_ENTITY]: { code: ErrorCode.E_FACT_ENTITY, severity: 'hard', ruleId: 'fact-entity', ruleVersion: '1' },
  [ErrorCode.E_FACT_NUMBER_TIME]: { code: ErrorCode.E_FACT_NUMBER_TIME, severity: 'hard', ruleId: 'fact-number-time', ruleVersion: '1' },
  [ErrorCode.E_FACT_NEGATION_MODALITY]: { code: ErrorCode.E_FACT_NEGATION_MODALITY, severity: 'hard', ruleId: 'fact-polarity', ruleVersion: '1' },
  [ErrorCode.E_FACT_CAUSALITY]: { code: ErrorCode.E_FACT_CAUSALITY, severity: 'hard', ruleId: 'fact-causality', ruleVersion: '1' },
  [ErrorCode.E_CAUSALITY_ALIGNMENT]: { code: ErrorCode.E_CAUSALITY_ALIGNMENT, severity: 'hard', ruleId: 'causality-alignment', ruleVersion: '1' },
  [ErrorCode.E_QUOTE_UNPROTECTED]: { code: ErrorCode.E_QUOTE_UNPROTECTED, severity: 'hard', ruleId: 'quote-lock', ruleVersion: '1' },
  [ErrorCode.E_QUOTE_REWRITTEN]: { code: ErrorCode.E_QUOTE_REWRITTEN, severity: 'hard', ruleId: 'quote-integrity', ruleVersion: '1' },
  [ErrorCode.E_AI_TEMPLATE]: { code: ErrorCode.E_AI_TEMPLATE, severity: 'hard', ruleId: 'template', ruleVersion: '1' },
  [ErrorCode.E_AI_OVERPOLISH]: { code: ErrorCode.E_AI_OVERPOLISH, severity: 'hard', ruleId: 'connector-density', ruleVersion: '1' },
  [ErrorCode.E_CONVENTION_MISMATCH]: { code: ErrorCode.E_CONVENTION_MISMATCH, severity: 'hard', ruleId: 'convention', ruleVersion: '1' },
  [ErrorCode.E_STYLE_UNCERTAIN]: { code: ErrorCode.E_STYLE_UNCERTAIN, severity: 'uncertain', ruleId: 'style', ruleVersion: '1' }
});
export const policyFor = (code: string): Policy => GATE_POLICY[code] ?? { code, severity: 'uncertain', ruleId: 'unknown', ruleVersion: '1' };
