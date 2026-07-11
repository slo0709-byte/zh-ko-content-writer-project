import {DomainError,ErrorCode} from '../domain/errors.js';
import {hashJson} from '../domain/canonical.js';
import type {ConfigRef,ConfigSnapshot} from '../domain/types.js';
export interface ConfigLoader { load(ref:ConfigRef):Promise<ConfigSnapshot> }
export class DeterministicConfigLoader implements ConfigLoader {
  constructor(private readonly rules:Readonly<Record<string,unknown>>={}) {}
  async load(ref:ConfigRef):Promise<ConfigSnapshot>{
    if(ref.schema_version!=='1.0') throw new DomainError({code:ErrorCode.E_SCHEMA_VERSION,message:'unsupported config schema'});
    const config_sha256=hashJson(this.rules as never);
    const expected=ref.content_sha256;
    if(expected && expected!==config_sha256) throw new DomainError({code:ErrorCode.E_CONFIG_HASH,message:'config content hash mismatch'});
    return {...ref,rules:this.rules,config_sha256};
  }
}
export const MockConfigLoader=DeterministicConfigLoader;
