import {createHash} from 'node:crypto';
import type {Article, ArticleBlock, MigrationReport} from '../domain/types.js';
import {ErrorCode} from '../domain/errors.js';

export type MarkdownInput = Readonly<Record<string,string>>;
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export function migrateMarkdown(input: MarkdownInput): {report: MigrationReport; candidates: Article[]} {
 const files=Object.keys(input).sort(); const diagnostics:string[]=[]; const codes:string[]=[]; const unknown:string[]=[];
 const allowed=new Set(['brief.md','draft.md','reaction.md','gate.json']);
 for(const f of files) if(!allowed.has(f)){unknown.push(f);codes.push(ErrorCode.E_MIGRATION_UNKNOWN_FIELD);diagnostics.push(`unknown file: ${f}`)}
 const sourceIds:string[]=[]; const blocks:ArticleBlock[]=[]; const anchorIds:string[]=[]; const quoteIds:string[]=[];
 let direction:'ko->zh'|'zh->ko'='ko->zh';
 let directionSeen=false;
 for(const f of files){const text=input[f] ?? ''; if(!text.trim()){codes.push(ErrorCode.E_MIGRATION_MALFORMED); diagnostics.push(`empty file: ${f}`);continue} sourceIds.push(hash(`${f}\0${text}`));
  if(f==='gate.json'){try{const gate=JSON.parse(text) as Record<string,unknown>; if(gate.direction==='zh->ko'||gate.direction==='ko->zh'){direction=gate.direction;directionSeen=true}else{codes.push(ErrorCode.E_MIGRATION_MALFORMED);diagnostics.push('gate.json direction must be ko->zh or zh->ko')} for(const key of ['anchor_ids','quote_ids']) for(const id of (Array.isArray(gate[key])?gate[key]:[])) if(typeof id==='string') (key==='anchor_ids'?anchorIds:quoteIds).push(id); diagnostics.push(`preserved typed gate artifacts from ${f}`)}catch{codes.push(ErrorCode.E_MIGRATION_MALFORMED);diagnostics.push(`malformed JSON: ${f}`)} continue}
  text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).forEach((line,i)=>blocks.push({schema_version:'1.0',block_id:`${f}:${i+1}`,ordinal:blocks.length,kind:i===0?'heading':'body',text:line})); }
 if(!directionSeen){codes.push(ErrorCode.E_MIGRATION_MALFORMED);diagnostics.push('direction absent; compatibility default ko->zh applied')}
 const article:Article={schema_version:'1.0',article_id:hash(files.map(f=>`${f}\0${input[f]??''}`).join('|')),source_language:direction==='ko->zh'?'ko':'zh',blocks,metadata:{direction}};
 const report:MigrationReport={schema_version:'1.0',source_files:files,source_ids:sourceIds,article_block_ids:blocks.map(b=>b.block_id),anchor_ids:anchorIds,quote_ids:quoteIds,unknown_fields:unknown,diagnostics,error_codes:[...new Set(codes)],final_decision:null,final_result_sha256:null};
 return {report,candidates:[article]};
}
export const migrate=migrateMarkdown;
