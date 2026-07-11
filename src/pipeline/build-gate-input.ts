import type {Article,ConfigSnapshot,Direction,DraftResult,GateInput} from '../domain/types.js';
import {hashJson} from '../domain/canonical.js';
export function buildGateInput(args:Readonly<{job_id:string;direction:Direction;source_article:Article;candidate_draft:DraftResult;locked_config:ConfigSnapshot}>):GateInput{
 const source_sha256=hashJson(args.source_article as never);
 const draft_sha256=hashJson({...args.candidate_draft,draft_sha256:undefined} as never);
 const config_sha256=hashJson({...args.locked_config,config_sha256:undefined} as never);
 const base={schema_version:'1.0' as const,job_id:args.job_id,direction:args.direction,source_article:args.source_article,candidate_draft:args.candidate_draft,locked_config:args.locked_config,source_sha256,draft_sha256,config_sha256,canonicalization_version:'JCS-RFC8785-v1' as const};
 return Object.freeze({...base,gate_input_sha256:hashJson(base as never)});
}
export const canonicalGateInput=buildGateInput;
