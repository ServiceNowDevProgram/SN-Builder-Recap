import { TOKEN_BYTES } from './config.ts';

export type Rng = () => number; // uniform float in [0, 1)

const UINT32_RANGE = 4294967296;

export const cryptoRng: Rng = () => {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0]! / UINT32_RANGE;
};

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
}

const NODE_ID_BYTES = 8;

export function randomNodeId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(NODE_ID_BYTES));
  return 'n' + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function shuffle<T>(items: T[]): T[] {
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(cryptoRng() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}
