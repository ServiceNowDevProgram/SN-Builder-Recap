import { validateSchema } from './validate.js';

function sumOf(values) {
  return values.reduce((total, current) => total + current, 0);
}

function checkSum(label, values, tolerance, errors) {
  if (Math.abs(sumOf(values) - 1) > tolerance) errors.push(`${label}: proportions must sum to 1`);
}

// Full payload validation: JSON Schema first, then the rules a schema cannot express.
export function validatePayload(payload, schema, taxonomy) {
  const errors = validateSchema(schema, payload);
  if (errors.length > 0) return { ok: false, errors };
  const tolerance = taxonomy.sumTolerance;
  checkSum('build', Object.values(payload.build), tolerance, errors);
  checkSum('place', Object.values(payload.place), tolerance, errors);
  checkSum('hours', payload.hours, tolerance, errors);
  checkSum('weekdays', payload.weekdays, tolerance, errors);
  if (errors.length > 0) return { ok: false, errors };

  const topShare = Math.max(...Object.values(payload.build));
  const shareOf = (genreId) => payload.build[genreId] || 0;
  if (topShare - shareOf(payload.summary.topBuildGenre) > tolerance) {
    errors.push('summary.topBuildGenre: must be the genre with the largest build share');
  }
  if (payload.summary.secondBuildGenre !== undefined) {
    if (payload.summary.secondBuildGenre === payload.summary.topBuildGenre) {
      errors.push('summary.secondBuildGenre: must differ from topBuildGenre');
    }
  }
  const topPlaceShare = Math.max(...Object.values(payload.place));
  if (topPlaceShare - (payload.place[payload.summary.topPlace] || 0) > tolerance) {
    errors.push('summary.topPlace: must be the place with the largest share');
  }
  return { ok: errors.length === 0, errors };
}
