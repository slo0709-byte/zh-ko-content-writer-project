import { DomainError, ErrorCode } from '../domain/errors.js';
import type { ModelTrace } from '../domain/types.js';

export type ModelRequest = Readonly<{ prompt: string; provider?: string; model?: string; prompt_version?: string; seed?: number; timeout_ms?: number }>;
export type ModelResponse = Readonly<{ text: string; trace: ModelTrace }>;
export interface ModelPort { generate(request: ModelRequest): Promise<ModelResponse> }
export type ModelOptions = Readonly<{ provider?: string; model?: string; prompt_version?: string; timeout_ms?: number; retries?: number; seed?: number }>;

export class OpenAICompatibleModel implements ModelPort {
  constructor(
    private readonly apiKey = process.env.OPENAI_API_KEY,
    private readonly baseUrl = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
    private readonly defaultModel = process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
  ) {}

  async generate(request: ModelRequest): Promise<ModelResponse> {
    if (!this.apiKey) throw new DomainError({ code: ErrorCode.E_MODEL_PROVIDER, message: 'OPENAI_API_KEY is required for production generation' });
    if (!request.prompt.trim()) throw new DomainError({ code: ErrorCode.E_MODEL_OUTPUT_INVALID, message: 'empty model prompt' });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeout_ms ?? 60_000);
    const model = request.model ?? this.defaultModel;
    const promptVersion = request.prompt_version ?? 'translation-polish-v1';
    try {
      const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, temperature: 0.2, messages: [{ role: 'user', content: request.prompt }] }),
        signal: controller.signal,
      });
      if (!response.ok) throw new DomainError({ code: ErrorCode.E_MODEL_PROVIDER, message: `model provider returned ${response.status}` });
      const body = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const text = body.choices?.[0]?.message?.content?.trim();
      if (!text) throw new DomainError({ code: ErrorCode.E_MODEL_OUTPUT_INVALID, message: 'model returned empty output' });
      return { text, trace: { schema_version: '1.0', provider: 'openai-compatible', model, prompt_version: promptVersion, attempt: 1, trace_id: `openai:${model}:${Date.now()}` } };
    } catch (error) {
      if (error instanceof DomainError) throw error;
      if (error instanceof Error && error.name === 'AbortError') throw new DomainError({ code: ErrorCode.E_MODEL_TIMEOUT, message: 'model request timed out', cause: error });
      throw new DomainError({ code: ErrorCode.E_MODEL_PROVIDER, message: error instanceof Error ? error.message : String(error), cause: error });
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class DeterministicModel implements ModelPort {
  readonly options: Required<Pick<ModelOptions, 'provider' | 'model' | 'prompt_version' | 'timeout_ms' | 'retries'>> & Pick<ModelOptions, 'seed'>;
  constructor(options: ModelOptions = {}) {
    this.options = { provider: options.provider ?? 'mock', model: options.model ?? 'deterministic', prompt_version: options.prompt_version ?? 'v1', timeout_ms: options.timeout_ms ?? 5_000, retries: options.retries ?? 0, ...(options.seed === undefined ? {} : { seed: options.seed }) };
  }
  async generate(request: ModelRequest): Promise<ModelResponse> {
    const provider = request.provider ?? this.options.provider;
    if (provider === 'timeout') throw new DomainError({ code: ErrorCode.E_MODEL_TIMEOUT, message: 'model request timed out' });
    if (provider === 'provider-error') throw new DomainError({ code: ErrorCode.E_MODEL_PROVIDER, message: 'model provider failed' });
    const seed = request.seed ?? this.options.seed;
    const trace: ModelTrace = { schema_version: '1.0', provider, model: request.model ?? this.options.model, prompt_version: request.prompt_version ?? this.options.prompt_version, attempt: 1, trace_id: `mock:${provider}:${request.model ?? this.options.model}:${request.prompt_version ?? this.options.prompt_version}:1`, ...(seed === undefined ? {} : { seed }) };
    if (!request.prompt.trim()) throw new DomainError({ code: ErrorCode.E_MODEL_OUTPUT_INVALID, message: 'empty model prompt', trace_id: trace.trace_id });
    const sourceMarker = 'SOURCE_TEXT:\n';
    const source = request.prompt.includes(sourceMarker) ? request.prompt.slice(request.prompt.lastIndexOf(sourceMarker) + sourceMarker.length) : request.prompt;
    return { text: source.trim(), trace };
  }
}

export function classifyModelFailure(error: unknown): DomainError {
  if (error instanceof DomainError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();
  const code = lower.includes('timeout') ? ErrorCode.E_MODEL_TIMEOUT : lower.includes('provider') ? ErrorCode.E_MODEL_PROVIDER : ErrorCode.E_MODEL_OUTPUT_INVALID;
  return new DomainError({ code, message, cause: error });
}

export async function generateWithRetry(port: ModelPort, request: ModelRequest, retries = 0): Promise<ModelResponse> {
  let last: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await port.generate(request);
      return { ...result, trace: { ...result.trace, attempt: attempt + 1, trace_id: `${result.trace.trace_id}:attempt-${attempt + 1}` } };
    } catch (error) { last = error; }
  }
  const failure = classifyModelFailure(last);
  throw new DomainError({ code: ErrorCode.E_MODEL_RETRY_EXHAUSTED, message: `model retries exhausted: ${failure.message}`, ...(failure.trace_id === undefined ? {} : { trace_id: failure.trace_id }), cause: failure });
}

export const MockModel = DeterministicModel;
