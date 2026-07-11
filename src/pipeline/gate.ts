import type {GateInput,AutoGateResult} from '../domain/types.js';
import {DetectorRegistry} from '../gate/registry.js';
import {aggregateGate} from '../gate/decision.js';
import {defaultDetectors} from '../gate/detectors.js';
import {hashJson} from '../domain/canonical.js';
import {ErrorCode} from '../domain/errors.js';

const mandatory = ['fact','number-time','polarity','causality','quote','convention','template','overpolish'];
function validateBindings(input: GateInput): void {
  const source = hashJson(input.source_article as never);
  const draft = hashJson({...input.candidate_draft,draft_sha256:undefined} as never);
  const config = hashJson({...input.locked_config,config_sha256:undefined} as never);
  const base = {
    schema_version: input.schema_version,
    job_id: input.job_id,
    direction: input.direction,
    source_article: input.source_article,
    candidate_draft: input.candidate_draft,
    locked_config: input.locked_config,
    source_sha256: input.source_sha256,
    draft_sha256: input.draft_sha256,
    config_sha256: input.config_sha256,
    canonicalization_version: input.canonicalization_version
  };
  const gate = hashJson(base as never);
  if (source !== input.source_sha256 || draft !== input.draft_sha256 || config !== input.config_sha256 || gate !== input.gate_input_sha256) throw new Error(ErrorCode.E_GATE_INPUT_TAMPERED);
}
export function runGate(input:GateInput, registry:DetectorRegistry=defaultDetectors()):AutoGateResult {
  validateBindings(input);
  const missing = mandatory.filter(id => !registry.get(id));
  if (missing.length) throw new Error(ErrorCode.E_DETECTOR_UNAVAILABLE);
  return aggregateGate(input,registry);
}
export const gate=runGate;
