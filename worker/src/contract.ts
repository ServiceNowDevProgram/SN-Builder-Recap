// Single entry point to the shared contract. Nothing here forks contract logic.
import taxonomyJson from '../../contract/taxonomy.json' with { type: 'json' };
import wordlistsJson from '../../contract/wordlists.json' with { type: 'json' };
import payloadSchemaJson from '../../contract/payload.schema.json' with { type: 'json' };
import visibilitySchemaJson from '../../contract/visibility.schema.json' with { type: 'json' };

export { validatePayload, validateSchema, buildVector, cosine, similarityPercent } from '../../contract/src/index.js';

export interface Genre {
  id: string;
  codeWord: string;
}

export interface Taxonomy {
  schemaVersion: number;
  genres: Genre[];
  sumTolerance: number;
}

export const taxonomy = taxonomyJson as unknown as Taxonomy;
export const animals = (wordlistsJson as { animals: string[] }).animals;
export const payloadSchema: unknown = payloadSchemaJson;
export const visibilitySchema: unknown = visibilitySchemaJson;

// Schema versions this Worker accepts. A taxonomy change bumps the version (CONTRACT.md section 10).
export const supportedSchemaVersions: number[] = [taxonomy.schemaVersion];

export interface SubmittedPayload {
  schemaVersion: number;
  year: number;
  build: Record<string, number>;
  summary: { topBuildGenre: string };
  visibility: { showCodeInConstellations: boolean };
}
