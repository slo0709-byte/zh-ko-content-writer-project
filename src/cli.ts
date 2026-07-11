#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { migrateMarkdown } from './migration/markdown.js';
import { calibrationManifest, calibrationSummary } from './calibration/index.js';
import { calculateMetrics } from './metrics/index.js';
import { DomainError, ErrorCode } from './domain/errors.js';
import { runGenerate } from './pipeline/generate.js';
import { buildGateInput } from './pipeline/build-gate-input.js';
import { runGate } from './pipeline/gate.js';
import { finalizeGate } from './pipeline/finalize-gate.js';
import { DeterministicModel } from './ports/model.js';
import { defaultDetectors } from './gate/detectors.js';
import type { AutoGateResult, NativeReviewDecision, TranslationJob } from './domain/types.js';
import { FileFinalizeStore, InMemoryFinalizeStore } from './store/finalize.js';

const readInput = (): unknown => {
  const value = readFileSync(0, 'utf8');
  return value.trim() ? JSON.parse(value) : {};
};

function requireObject(input: unknown, name = 'input'): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new DomainError({ code: ErrorCode.E_SCHEMA_INVALID, message: `${name} must be an object` });
  }
  return input as Record<string, unknown>;
}

export async function run(command: string, input: unknown): Promise<unknown> {
  const object = requireObject(input);
  switch (command) {
    case 'migrate-markdown':
      return migrateMarkdown((object.files ?? object) as Record<string, string>).report;
    case 'calibrate': {
      const rows = Array.isArray(object.rows) ? object.rows : calibrationManifest(String(object.seed ?? 'default'));
      return calibrationSummary(rows as never);
    }
    case 'metrics':
      return calculateMetrics((object.metrics ?? {}) as never, (object.direction ?? 'ko->zh') as never);
    case 'generate': {
      const job = (object.job ?? object) as TranslationJob;
      if (!job.job_id || !job.article) throw new DomainError({ code: ErrorCode.E_SCHEMA_REQUIRED, message: 'generate requires TranslationJob' });
      return runGenerate(job, object.mock === true ? { model: new DeterministicModel() } : {});
    }
    case 'build-gate-input': {
      const args = (object.args ?? object) as Parameters<typeof buildGateInput>[0];
      if (!args.source_article || !args.candidate_draft || !args.locked_config) {
        throw new DomainError({ code: ErrorCode.E_SCHEMA_REQUIRED, message: 'build-gate-input requires source_article, candidate_draft and locked_config' });
      }
      return buildGateInput(args);
    }
    case 'gate': {
      const gateInput = (object.gate_input ?? object) as Parameters<typeof runGate>[0];
      if (!gateInput.gate_input_sha256) throw new DomainError({ code: ErrorCode.E_SCHEMA_REQUIRED, message: 'gate requires GateInput' });
      return runGate(gateInput, defaultDetectors());
    }
    case 'finalize-gate': {
      const auto = object.auto as AutoGateResult | undefined;
      if (!auto) throw new DomainError({ code: ErrorCode.E_SCHEMA_REQUIRED, message: 'finalize-gate requires auto result' });
      const review = object.review as NativeReviewDecision | undefined;
      if (review && (!review.key_id || !review.editor_role)) throw new DomainError({ code: ErrorCode.E_SCHEMA_REQUIRED, message: 'finalize-gate review requires key_id and editor_role' });
      const testMode = object.mock === true || object.test_mode === true;
      const trusted = object.trusted_keys;
      const publicKey = typeof object.public_key_pem === 'string' ? object.public_key_pem : undefined;
      if (publicKey && !testMode) throw new DomainError({ code: ErrorCode.E_SCHEMA_INVALID, message: 'inline public key requires explicit test mode' });
      const store = testMode
        ? new InMemoryFinalizeStore()
        : (typeof object.finalize_store_path === 'string' && object.finalize_store_path.length > 0
          ? new FileFinalizeStore(object.finalize_store_path)
          : undefined);
      if (!store) throw new DomainError({ code: ErrorCode.E_CONFIG_MISSING, message: 'durable finalize store is required' });
      return finalizeGate(auto, review, {
        store,
        resolveKey: (keyId, role) => {
          if (testMode && publicKey) return publicKey;
          if (!trusted || typeof trusted !== 'object' || Array.isArray(trusted)) return undefined;
          const row = (trusted as Record<string, unknown>)[`${keyId}:${role}`];
          return typeof row === 'string' ? row : undefined;
        },
      });
    }
    case 'finalize-query': {
      const jobId = typeof object.job_id === 'string' ? object.job_id : '';
      const path = typeof object.finalize_store_path === 'string' ? object.finalize_store_path : '';
      if (!jobId || !path) throw new DomainError({ code: ErrorCode.E_SCHEMA_REQUIRED, message: 'finalize-query requires job_id and finalize_store_path' });
      const store = new FileFinalizeStore(path);
      return { record: await store.get(jobId), audit_errors: await store.getAuditErrors(jobId) };
    }
    default:
      throw new DomainError({ code: ErrorCode.E_SCHEMA_INVALID, message: `unknown command: ${command}` });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const out = await run(process.argv[2] ?? '', readInput());
    process.stdout.write(`${JSON.stringify(out)}\n`);
  } catch (error) {
    const err = error instanceof DomainError ? error : new Error(String(error));
    process.stderr.write(`${JSON.stringify({ error: { name: err.name, message: err.message, code: error instanceof DomainError ? error.code : ErrorCode.E_SCHEMA_INVALID } })}\n`);
    process.exitCode = error instanceof DomainError ? 2 : 1;
  }
}
