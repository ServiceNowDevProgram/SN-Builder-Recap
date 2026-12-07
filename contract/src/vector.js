// Feature vector and cosine similarity (CONTRACT.md section 5).

function block(proportionsById, orderedIds, weight) {
  const raw = orderedIds.map((id) => Math.max(0, proportionsById[id] || 0));
  return normalizeAndWeight(raw, weight);
}

function normalizeAndWeight(raw, weight) {
  const total = raw.reduce((sum, value) => sum + value, 0);
  const scale = total > 0 ? Math.sqrt(weight) / total : 0;
  return raw.map((value) => value * scale);
}

export function buildVector(payload, taxonomy) {
  const weights = taxonomy.vectorWeights;
  return [
    ...block(payload.build, taxonomy.genres.map((genre) => genre.id), weights.build),
    ...block(payload.place, taxonomy.places.map((place) => place.id), weights.place),
    ...normalizeAndWeight(payload.hours, weights.hours),
    ...normalizeAndWeight(payload.weekdays, weights.weekdays)
  ];
}

export function cosine(left, right) {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / Math.sqrt(leftNorm * rightNorm);
}

export function similarityPercent(cosineValue) {
  return Math.round(cosineValue * 100);
}
