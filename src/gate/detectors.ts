import { ErrorCode } from '../domain/errors';
import type { Span } from '../domain/types';
import { extractFacts } from '../domain/facts';
import { compareQuote } from '../domain/quote';
import { DetectorRegistry } from './registry';
import type { Detector, DetectorContext } from './registry';
import type { EvidenceInput } from './evidence';
import { sha256 } from '../domain/canonical';

export type AdapterSignals = Readonly<Record<string, unknown>>;
type SignalKey = 'fact'|'numberTime'|'polarity'|'causality'|'quote'|'convention';
const textOf=(c:DetectorContext)=>c.input.candidate_draft.target_text;
const sourceOf=(c:DetectorContext)=>c.input.source_article.blocks.map(b=>b.text).join('\n');
const span=(id:string,text:string,start=0):Span=>({block_id:id,start,end:start+text.length,text_sha256:sha256(text)});
const ev=(code:string,id:string,c:DetectorContext,observed:unknown):EvidenceInput=>({code,detector_id:id,detector_version:'1',rule_id:code,rule_version:'1',source_spans:[],target_spans:[span('candidate',textOf(c))],observed,expected:false,confidence:1,provenance:'source_derived',trace_id:c.traceId});
const mismatch=(c:DetectorContext,key:SignalKey):boolean=>{
 const s=sourceOf(c), t=textOf(c); if(!s.trim()) return false;
 if(key==='convention'){const rules=JSON.stringify(c.input.locked_config.rules);const forbidden=[...rules.matchAll(/"(?:forbidden|avoid|source)"\s*:\s*"([^"]+)"/g)].map(m=>m[1]!).filter(Boolean);return forbidden.some(term=>t.includes(term));}
 if(key==='causality'){const f=(x:string)=>(x.match(/(?:因为|由于|因此|所以|导致|因而|때문|따라서|그러므로)/gu)||[]).length;return f(s)!==f(t);}
 if(key==='quote'){return c.input.source_article.blocks.filter(b=>b.kind==='quote').some(b=>{const d=c.input.candidate_draft.block_results.find(x=>x.block_id===b.block_id); if(!d)return true; const q=compareQuote(b.text,d.target_text); return !q.uncertain&&!q.equal;});}
 const filter=(f:any)=>key==='numberTime'?f.kind==='number'||f.kind==='time':key==='polarity'?f.kind==='polarity'||f.kind==='modality':true;
 const n=(f:any)=>f.kind+':'+f.normalized; const a=new Set(extractFacts(s).filter(filter).map(n)),b=new Set(extractFacts(t).filter(filter).map(n));
 return [...a].some(x=>!b.has(x))||[...b].some(x=>!a.has(x));
};
export const signalDetector=(id:string,code:string,key:SignalKey):Detector=>({id,version:'1',detect:c=>mismatch(c,key)?[ev(code,id,c,true)]:[]});
export const templateDetector:Detector={id:'template',version:'1',detect:c=>/(?:综上所述|总的来说|值得注意的是|결론적으로|종합하면)/.test(textOf(c))?[ev(ErrorCode.E_AI_TEMPLATE,'template',c,true)]:[]};
export const overpolishDetector:Detector={id:'overpolish',version:'1',detect:c=>{const t=textOf(c);const markers=t.match(/(?:此外|同时|因此|然而|另外|并且|또한|따라서|그러나|한편)/g)??[];const sentences=t.split(/[。！？.!?]/).filter(Boolean);const excessive=sentences.some(s=>(s.match(/(?:此外|同时|因此|然而|또한|따라서)/g)??[]).length>=2)||(t.length>=80&&markers.length/Math.max(1,sentences.length)>=2);return excessive?[ev(ErrorCode.E_AI_OVERPOLISH,'overpolish',c,markers.length)]:[];}};
export const defaultDetectors=():DetectorRegistry=>new DetectorRegistry().register(signalDetector('fact',ErrorCode.E_FACT_UNCERTAIN,'fact')).register(signalDetector('number-time',ErrorCode.E_FACT_NUMBER_TIME,'numberTime')).register(signalDetector('polarity',ErrorCode.E_FACT_NEGATION_MODALITY,'polarity')).register(signalDetector('causality',ErrorCode.E_FACT_CAUSALITY,'causality')).register(signalDetector('quote',ErrorCode.E_QUOTE_REWRITTEN,'quote')).register(signalDetector('convention',ErrorCode.E_CONVENTION_MISMATCH,'convention')).register(templateDetector).register(overpolishDetector);
