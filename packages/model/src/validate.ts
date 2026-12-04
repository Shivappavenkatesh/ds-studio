/**
 * Tiny dependency-free validators. Used to validate anything that crosses a trust
 * boundary: agent (LLM) output, uploaded inputs, plugin messages.
 *
 * Phase 1 can swap this for Zod without changing call sites: every validator is
 * `(value, path) => Issue[]`.
 */

export interface Issue {
  path: string;
  message: string;
}

export type Validator = (value: unknown, path: string) => Issue[];

const typeOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

export const str =
  (opts: { min?: number; pattern?: RegExp; oneOf?: readonly string[] } = {}): Validator =>
  (v, path) => {
    if (typeof v !== 'string') return [{ path, message: `expected string, got ${typeOf(v)}` }];
    if (opts.min !== undefined && v.length < opts.min) return [{ path, message: `must be at least ${opts.min} chars` }];
    if (opts.pattern && !opts.pattern.test(v)) return [{ path, message: `does not match ${opts.pattern}` }];
    if (opts.oneOf && !opts.oneOf.includes(v)) return [{ path, message: `must be one of ${opts.oneOf.join(', ')}` }];
    return [];
  };

export const num =
  (opts: { min?: number; max?: number; int?: boolean } = {}): Validator =>
  (v, path) => {
    if (typeof v !== 'number' || Number.isNaN(v)) return [{ path, message: `expected number, got ${typeOf(v)}` }];
    if (opts.int && !Number.isInteger(v)) return [{ path, message: 'expected integer' }];
    if (opts.min !== undefined && v < opts.min) return [{ path, message: `must be ≥ ${opts.min}` }];
    if (opts.max !== undefined && v > opts.max) return [{ path, message: `must be ≤ ${opts.max}` }];
    return [];
  };

export const bool = (): Validator => (v, path) =>
  typeof v === 'boolean' ? [] : [{ path, message: `expected boolean, got ${typeOf(v)}` }];

export const any = (): Validator => () => [];

export const arr =
  (item: Validator, opts: { min?: number } = {}): Validator =>
  (v, path) => {
    if (!Array.isArray(v)) return [{ path, message: `expected array, got ${typeOf(v)}` }];
    const issues: Issue[] = [];
    if (opts.min !== undefined && v.length < opts.min) issues.push({ path, message: `needs at least ${opts.min} items` });
    v.forEach((x, i) => issues.push(...item(x, `${path}/${i}`)));
    return issues;
  };

export const optional =
  (inner: Validator): Validator =>
  (v, path) =>
    v === undefined ? [] : inner(v, path);

export const record =
  (inner: Validator): Validator =>
  (v, path) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return [{ path, message: `expected object, got ${typeOf(v)}` }];
    return Object.entries(v).flatMap(([k, x]) => inner(x, `${path}/${k}`));
  };

export const obj =
  (shape: Record<string, Validator>, opts: { strict?: boolean } = {}): Validator =>
  (v, path) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return [{ path, message: `expected object, got ${typeOf(v)}` }];
    const o = v as Record<string, unknown>;
    const issues = Object.entries(shape).flatMap(([k, val]) => val(o[k], `${path}/${k}`));
    if (opts.strict) {
      for (const k of Object.keys(o)) if (!(k in shape)) issues.push({ path: `${path}/${k}`, message: 'unexpected property' });
    }
    return issues;
  };

export const hex = (): Validator => str({ pattern: /^#[0-9A-Fa-f]{6}$/ });

export class ValidationError extends Error {
  readonly issues: Issue[];
  constructor(issues: Issue[]) {
    super(`Validation failed:\n${issues.map((i) => `  ${i.path || '/'}: ${i.message}`).join('\n')}`);
    this.issues = issues;
  }
}

export function assertValid(validator: Validator, value: unknown, path = ''): void {
  const issues = validator(value, path);
  if (issues.length) throw new ValidationError(issues);
}
