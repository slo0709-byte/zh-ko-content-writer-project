import { appendFileSync, closeSync, existsSync, openSync, readFileSync, unlinkSync } from 'node:fs';
import type { AuditErrorRecord, FinalizeRecord } from '../domain/types.js';
import { DomainError, ErrorCode } from '../domain/errors.js';

export interface FinalizeStore {
  append(record: FinalizeRecord): Promise<void>;
  appendAuditError?(record: AuditErrorRecord): Promise<void>;
  get(jobId: string): Promise<FinalizeRecord | undefined>;
  getAuditErrors?(jobId: string): Promise<readonly AuditErrorRecord[]>;
}

export class InMemoryFinalizeStore implements FinalizeStore {
  private readonly records = new Map<string, FinalizeRecord>();
  private readonly auditErrors = new Map<string, AuditErrorRecord[]>();
  async append(record: FinalizeRecord): Promise<void> {
    const old = this.records.get(record.job_id);
    if (old) {
      const same = old.job_id === record.job_id && old.auto_gate_result_sha256 === record.auto_gate_result_sha256 && old.review_sha256 === record.review_sha256 && old.final_result_sha256 === record.final_result_sha256;
      if (!same) throw new DomainError({ code: ErrorCode.E_FINAL_ALREADY_SET, message: 'final result already set' });
      return;
    }
    this.records.set(record.job_id, Object.freeze({ ...record }));
  }
  async appendAuditError(record: AuditErrorRecord): Promise<void> {
    const rows = this.auditErrors.get(record.job_id) ?? [];
    rows.push(Object.freeze({ ...record }));
    this.auditErrors.set(record.job_id, rows);
  }
  async get(jobId: string): Promise<FinalizeRecord | undefined> { return this.records.get(jobId); }
  async getAuditErrors(jobId: string): Promise<readonly AuditErrorRecord[]> { return this.auditErrors.get(jobId) ?? []; }
}
export class FileFinalizeStore implements FinalizeStore {
  private readonly path: string;
  constructor(path: string) { this.path = path; }
  private rows(): Array<FinalizeRecord | AuditErrorRecord> {
    if (!existsSync(this.path)) return [];
    return readFileSync(this.path, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as FinalizeRecord | AuditErrorRecord);
  }
  private appendRow(row: FinalizeRecord | AuditErrorRecord): void {
    appendFileSync(this.path, `${JSON.stringify(row)}\n`, { encoding: 'utf8', flag: 'a' });
  }
  private withLock<T>(work: () => T): T {
    const lockPath = `${this.path}.lock`;
    let fd: number;
    try {
      fd = openSync(lockPath, 'wx');
    } catch {
      throw new DomainError({ code: ErrorCode.E_FINAL_ALREADY_SET, message: 'finalization store is locked' });
    }
    try {
      return work();
    } finally {
      closeSync(fd);
      unlinkSync(lockPath);
    }
  }
  async append(record: FinalizeRecord): Promise<void> {
    this.withLock(() => {
      const old = this.rows().find((row): row is FinalizeRecord => 'record_id' in row && row.record_id === record.record_id);
      if (old) {
        const same = old.job_id === record.job_id && old.auto_gate_result_sha256 === record.auto_gate_result_sha256 && old.review_sha256 === record.review_sha256 && old.final_result_sha256 === record.final_result_sha256;
        if (!same) throw new DomainError({ code: ErrorCode.E_FINAL_ALREADY_SET, message: 'final result already set' });
        return;
      }
      this.appendRow(Object.freeze({ ...record }));
    });
  }
  async appendAuditError(record: AuditErrorRecord): Promise<void> { this.appendRow(Object.freeze({ ...record })); }
  async get(jobId: string): Promise<FinalizeRecord | undefined> {
    return this.rows().find((row): row is FinalizeRecord => 'record_id' in row && row.job_id === jobId);
  }
  async getAuditErrors(jobId: string): Promise<readonly AuditErrorRecord[]> {
    return this.rows().filter((row): row is AuditErrorRecord => 'error_code' in row && row.job_id === jobId);
  }
}
export const FinalizeMemoryStore = InMemoryFinalizeStore;
