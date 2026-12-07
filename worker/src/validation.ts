import { HttpError } from './http.ts';
import { MAX_REPORTED_ERRORS } from './config.ts';
import {
  payloadSchema,
  supportedSchemaVersions,
  taxonomy,
  validatePayload,
  validateSchema,
  visibilitySchema,
  type SubmittedPayload
} from './contract.ts';

const UNKNOWN_FIELD_SUFFIX = ': unknown field';

// Validation messages name schema paths. An unknown key is attacker-chosen text, so its name is dropped.
function sanitize(errors: string[]): string {
  const safe = errors.slice(0, MAX_REPORTED_ERRORS).map((error) => {
    if (!error.endsWith(UNKNOWN_FIELD_SUFFIX)) return error;
    const path = error.slice(0, -UNKNOWN_FIELD_SUFFIX.length);
    return `${path.slice(0, path.lastIndexOf('.'))}: unknown field`;
  });
  return `Payload failed validation. ${safe.join('; ')}`;
}

export function validateSubmission(body: unknown): SubmittedPayload {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError('invalid_payload', 'The body must be a JSON object.');
  }
  const version = (body as Record<string, unknown>).schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && !supportedSchemaVersions.includes(version)) {
    throw new HttpError('unsupported_schema', `Supported schema versions: ${supportedSchemaVersions.join(', ')}.`);
  }
  const result = validatePayload(body, payloadSchema, taxonomy) as { ok: boolean; errors: string[] };
  if (!result.ok) throw new HttpError('invalid_payload', sanitize(result.errors));
  return body as SubmittedPayload;
}

export function validateVisibility(body: unknown): boolean {
  const errors = validateSchema(visibilitySchema, body) as string[];
  if (errors.length > 0) throw new HttpError('invalid_payload', sanitize(errors));
  return (body as { showCodeInConstellations: boolean }).showCodeInConstellations;
}
