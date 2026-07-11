import type { GateInput } from '../domain/types';
import type { EvidenceInput } from './evidence';
export type DetectorContext = Readonly<{ input: GateInput; traceId: string }>;
export type Detector = Readonly<{ id: string; version: string; detect: (context: DetectorContext) => readonly EvidenceInput[] }>;
export class DetectorRegistry {
  private readonly detectors = new Map<string, Detector>();
  register(detector: Detector): this { if (!detector.id || !detector.version || this.detectors.has(detector.id)) throw new Error('E_DETECTOR_REGISTRY'); this.detectors.set(detector.id, detector); return this; }
  get(id: string): Detector | undefined { return this.detectors.get(id); }
  all(): readonly Detector[] { return [...this.detectors.values()].sort((a,b) => a.id.localeCompare(b.id)); }
  run(context: DetectorContext): readonly EvidenceInput[] { return this.all().flatMap(d => d.detect(context)); }
}
