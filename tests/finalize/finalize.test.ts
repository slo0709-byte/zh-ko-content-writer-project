import {describe,it,expect} from 'vitest';
import {generateKeyPairSync,sign} from 'node:crypto';
import {finalizeGate} from '../../src/pipeline/finalize-gate.js';
import {canonicalPayload,hashJson,sha256} from '../../src/domain/canonical.js';
import {InMemoryFinalizeStore} from '../../src/store/finalize.js';
const H='a'.repeat(64);
const autoBase:any={schema_version:'1.0',kind:'auto',status:'needs_native_review',publishability:'awaiting_native',job_id:'j1',direction:'ko->zh',source_sha256:H,draft_sha256:H,config_sha256:H,target_language:'zh',hard_fail_codes:[],warnings:[],evidence:[],trace:{schema_version:'1.0',provider:'p',model:'m',prompt_version:'v',attempt:1,trace_id:'t'},native_owner_role:'native_zh'};
const auto:any={...autoBase,auto_gate_result_sha256:sha256(canonicalPayload('AutoGateResult',autoBase))};
function review(decision='approve',modifications:any='none'){const {publicKey,privateKey}=generateKeyPairSync('ed25519');const r:any={schema_version:'1.0',review_id:'r',job_id:'j1',auto_gate_result_sha256:auto.auto_gate_result_sha256,config_sha256:H,draft_sha256:H,target_language:'zh',editor_role:'native_zh',editor_identity:'e',modifications,decision,timestamp:'2020',signature_algorithm:'Ed25519',key_id:'k'};r.review_sha256=hashJson({...r,signature:undefined,review_sha256:undefined});r.signature=sign(null,Buffer.from(r.review_sha256),privateKey).toString('base64');return {r,key:publicKey};}
describe('finalize gate',()=>{
  it('verifies native Ed25519 review and CAS idempotency',async()=>{
    const x=review();
    const store=new InMemoryFinalizeStore();
    const out=await finalizeGate(auto,x.r,{store,resolveKey:()=>x.key});
    expect(out.status).toBe('pass');
    await finalizeGate(auto,x.r,{store,resolveKey:()=>x.key});
    expect(await store.get('j1')).toBeTruthy();
  });
  it('rejects every modification variant',async()=>{
    for(const m of ['none','word','sentence_structure','fact_correction']){
      const x=review('reject',m);
      expect((await finalizeGate(auto,x.r,{resolveKey:()=>x.key})).status).toBe('not_publishable');
    }
  });
  it('only approves none and word',async()=>{
    for(const m of ['none','word']){
      const x=review('approve',m);
      expect((await finalizeGate(auto,x.r,{resolveKey:()=>x.key})).status).toBe('pass');
    }
    for(const m of ['sentence_structure','fact_correction']){
      const x=review('approve',m);
      await expect(finalizeGate(auto,x.r,{resolveKey:()=>x.key})).rejects.toThrow();
    }
  });
  it('hard fail finalizes without review as audited not publishable',async()=>{
    const hardBase={...auto,status:'fail',publishability:'not_publishable',auto_gate_result_sha256:''};
    const hard={...hardBase,auto_gate_result_sha256:sha256(canonicalPayload('AutoGateResult',hardBase))};
    const out=await finalizeGate(hard,undefined);
    expect(out.status).toBe('not_publishable');
    expect(out.native_review_sha256).toBeNull();
  });
  it('returns escalated only for a valid bound escalation',async()=>{
    const x=review('escalate','none');
    expect((await finalizeGate(auto,x.r,{resolveKey:()=>x.key})).status).toBe('escalated');
  });
  it('invalid binding throws DomainError',async()=>{
    const x=review();
    const otherBase={...auto,job_id:'other',auto_gate_result_sha256:''};
    const other={...otherBase,auto_gate_result_sha256:sha256(canonicalPayload('AutoGateResult',otherBase))};
    await expect(finalizeGate(other,x.r,{resolveKey:()=>x.key})).rejects.toThrow();
  });
});
