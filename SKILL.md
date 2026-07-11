---
name: ko-zh-content-polisher
description: Translate, post-edit, polish, and quality-gate article or news copy between Korean and Chinese (ko→zh and zh→ko). Use when the user asks Codex to translate Korean/Chinese prose, make a translation publication-ready, preserve facts/quotes/causality, detect AI-style wording, or prepare a native-editor review artifact.
---

# Korean–Chinese Content Polisher

Produce publication-ready Korean↔Chinese article copy while preserving facts, numbers, time expressions, polarity, modality, causality, speaker attribution, and quote meaning.

## Workflow

1. Determine direction from the source text or the user's explicit request. Do not guess when the text is mixed or direction is materially ambiguous.
2. Read the relevant rules:
   - shared style: `config/style/common.yaml`
   - Chinese output: `config/style/zh.yaml` and `config/terms/ko-zh.yaml`
   - Korean output: `config/style/ko.yaml` and `config/terms/zh-ko.yaml`
3. Extract a compact source ledger before rewriting:
   - named entities and titles
   - numbers, dates, times, and units
   - negation and modality
   - causal/conditional relations
   - quotations, speakers, politeness, and attribution
4. Translate for meaning first, then polish for native target-language flow. Sentence restructuring is allowed only when the source ledger remains unchanged.
5. Run an independent comparison against the source. Treat factual, numeric, temporal, polarity, causality, quotation, and required-term changes as blocking.
6. Remove templated AI phrasing and excessive connective density without adding claims.
7. Return the polished text plus a concise quality report. Never claim native-editor approval unless an actual native review artifact was provided.

## Output

Use this shape unless the user requests only the translation:

```markdown
## Final copy
<publication-ready target-language text>

## Quality gate
- Direction: ko→zh | zh→ko
- Facts/numbers/time: preserved | blocked — <reason>
- Polarity/modality/causality: preserved | blocked — <reason>
- Quotes/attribution: preserved | blocked — <reason>
- Terminology/style: passed | review needed — <reason>
- Native review: not performed | awaiting review | verified from supplied artifact
```

## Deterministic tooling

For repository-backed work, install dependencies with `pnpm install`, then use the TypeScript pipeline in `src/cli.ts`. Prefer the typed pipeline for batch processing, signed native review, calibration, migration, or audit/CAS requirements. Use `mock: true` only for tests and offline demonstrations; never present mock output as a real translation.

Run `pnpm test` after modifying the bundled implementation. Do not weaken hash, signature, audit, schema, or gate checks to make a document pass.
