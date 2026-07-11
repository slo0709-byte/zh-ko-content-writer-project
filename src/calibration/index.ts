import type {Direction, EditorCalibration, NativeRole} from '../domain/types.js';

export const CALIBRATION_SIZE = 16;
const DIRECTIONS: Direction[] = ['ko->zh', 'zh->ko'];
type CalibrationRow = EditorCalibration & {cell_id: string; provenance: string; owner: NativeRole; expected_outcome: EditorCalibration['decision']};

export function calibrationManifest(seed = 'default'): CalibrationRow[] {
  const out: CalibrationRow[] = [];
  for (const direction of DIRECTIONS) {
    const owner: NativeRole = direction === 'ko->zh' ? 'native_zh' : 'native_ko';
    for (let cell = 0; cell < 8; cell++) for (let replicate = 0; replicate < 2; replicate++) {
      const decision = cell % 3 === 0 ? 'publishable' : cell % 3 === 1 ? 'not_publishable' : 'escalate';
      out.push({schema_version:'1.0', sample_id:`${seed}:${direction}:c${cell+1}:r${replicate+1}`, direction,
        cell_id:`cell-${cell+1}`, owner, editor_role:owner, blind:true,
        modifications:decision === 'publishable' ? 'none' : 'word', decision,
        expected_outcome:decision, provenance:`calibration:${seed}:cell-${cell+1}`,
        rule_version:'1.0', timestamp:'1970-01-01T00:00:00.000Z'});
    }
  }
  return out;
}
export function calibrationSummary(rows: readonly EditorCalibration[]) {
  const byDirection = Object.fromEntries(DIRECTIONS.map(direction => { const r=rows.filter(x=>x.direction===direction); const publishable=r.filter(x=>x.decision==='publishable').length; return [direction,{n:r.length,publishable,rate:r.length?publishable/r.length:null,zero_denominator:r.length===0}]; }));
  return {n:rows.length,byDirection};
}
export function validateCalibration(rows: readonly EditorCalibration[]): void {
  if(rows.length!==32) throw new Error('calibration requires 16 samples per direction');
  if(new Set(rows.map(x=>x.sample_id)).size!==rows.length) throw new Error('duplicate calibration sample');
  for(const direction of DIRECTIONS) {
    const r=rows.filter(x=>x.direction===direction) as CalibrationRow[];
    if(r.length!==16) throw new Error('calibration requires 16 samples per direction');
    const cells=new Map<string,CalibrationRow[]>();
    for(const row of r) cells.set(row.cell_id,[...(cells.get(row.cell_id)??[]),row]);
    if(cells.size!==8||[...cells.values()].some(x=>x.length!==2)) throw new Error('calibration cells must be balanced');
    const owner=direction==='ko->zh'?'native_zh':'native_ko';
    if(r.some(x=>x.owner!==owner||x.editor_role!==owner)) throw new Error('calibration owner mismatch');
    if(new Set(r.map(x=>x.decision)).size<2) throw new Error('calibration outcomes must vary');
    if(r.some(x=>!x.provenance)) throw new Error('calibration provenance missing');
  }
}
