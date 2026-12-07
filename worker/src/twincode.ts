import { animals, taxonomy } from './contract.ts';
import { TWIN_CODE_DIGITS } from './config.ts';
import type { Rng } from './random.ts';

const DIGIT_SPACE = 10 ** TWIN_CODE_DIGITS;

export function codeWordFor(genreId: string): string {
  const genre = taxonomy.genres.find((candidate) => candidate.id === genreId);
  if (!genre) throw new Error('Unknown genre');
  return genre.codeWord;
}

// {CODEWORD}-{ANIMAL}-{NNNN}. Animal first, then digits: tests rely on this draw order.
export function generateTwinCode(topBuildGenre: string, rng: Rng): string {
  const animal = animals[Math.floor(rng() * animals.length)]!;
  const digits = String(Math.floor(rng() * DIGIT_SPACE)).padStart(TWIN_CODE_DIGITS, '0');
  return `${codeWordFor(topBuildGenre)}-${animal}-${digits}`;
}
