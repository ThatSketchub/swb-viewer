/**
 * AES-128-CBC decryption with PKCS#7 padding.
 *
 * The browser has this built in as `crypto.subtle`, but only on https pages and on localhost. The
 * viewer must also work on a plain http page, so it brings its own. It only ever decrypts with the
 * fixed key that every Sketchware project shares, so there is no secret to protect here.
 */

const ROUNDS = 10;

const SBOX = new Uint8Array(256);
const INVERSE_SBOX = new Uint8Array(256);
/** Multiplication by 9, 11, 13 and 14 in the field that AES works in. */
const MUL_9 = new Uint8Array(256);
const MUL_11 = new Uint8Array(256);
const MUL_13 = new Uint8Array(256);
const MUL_14 = new Uint8Array(256);

function double(value: number): number {
  return ((value << 1) ^ (value & 0x80 ? 0x1b : 0)) & 0xff;
}

function rotateLeft8(value: number, by: number): number {
  return ((value << by) | (value >> (8 - by))) & 0xff;
}

(function buildTables() {
  // Walk through all 255 non-zero elements: p runs through the powers of 3, q through their inverses.
  let p = 1;
  let q = 1;
  do {
    p = p ^ double(p);
    q ^= q << 1;
    q ^= q << 2;
    q ^= q << 4;
    q &= 0xff;
    if (q & 0x80) q ^= 0x09;
    const s =
      q ^ rotateLeft8(q, 1) ^ rotateLeft8(q, 2) ^ rotateLeft8(q, 3) ^ rotateLeft8(q, 4) ^ 0x63;
    SBOX[p] = s;
    INVERSE_SBOX[s] = p;
  } while (p !== 1);
  SBOX[0] = 0x63;
  INVERSE_SBOX[0x63] = 0;

  for (let i = 0; i < 256; i++) {
    const by2 = double(i);
    const by4 = double(by2);
    const by8 = double(by4);
    MUL_9[i] = by8 ^ i;
    MUL_11[i] = by8 ^ by2 ^ i;
    MUL_13[i] = by8 ^ by4 ^ i;
    MUL_14[i] = by8 ^ by4 ^ by2;
  }
})();

function expandKey(key: Uint8Array): Uint8Array {
  const expanded = new Uint8Array(16 * (ROUNDS + 1));
  expanded.set(key);
  let roundConstant = 1;
  for (let i = 16; i < expanded.length; i += 4) {
    let a = expanded[i - 4]!;
    let b = expanded[i - 3]!;
    let c = expanded[i - 2]!;
    let d = expanded[i - 1]!;
    if (i % 16 === 0) {
      [a, b, c, d] = [SBOX[b]! ^ roundConstant, SBOX[c]!, SBOX[d]!, SBOX[a]!];
      roundConstant = double(roundConstant);
    }
    expanded[i] = expanded[i - 16]! ^ a;
    expanded[i + 1] = expanded[i - 15]! ^ b;
    expanded[i + 2] = expanded[i - 14]! ^ c;
    expanded[i + 3] = expanded[i - 13]! ^ d;
  }
  return expanded;
}

/** Returns `null` when the data was not encrypted with this key. */
export function decryptAesCbc(
  data: Uint8Array,
  key: Uint8Array,
  iv: Uint8Array,
): Uint8Array | null {
  if (data.length === 0 || data.length % 16 !== 0) return null;

  const roundKeys = expandKey(key);
  const out = new Uint8Array(data.length);
  const state = new Uint8Array(16);
  const shifted = new Uint8Array(16);

  for (let offset = 0; offset < data.length; offset += 16) {
    for (let i = 0; i < 16; i++) state[i] = data[offset + i]! ^ roundKeys[ROUNDS * 16 + i]!;

    for (let round = ROUNDS - 1; round >= 0; round--) {
      for (let column = 0; column < 4; column++) {
        for (let row = 0; row < 4; row++) {
          const from = (((column - row + 4) & 3) << 2) | row;
          shifted[(column << 2) | row] =
            INVERSE_SBOX[state[from]!]! ^ roundKeys[round * 16 + ((column << 2) | row)]!;
        }
      }
      if (round === 0) {
        state.set(shifted);
        break;
      }
      for (let c = 0; c < 16; c += 4) {
        const s0 = shifted[c]!;
        const s1 = shifted[c + 1]!;
        const s2 = shifted[c + 2]!;
        const s3 = shifted[c + 3]!;
        state[c] = MUL_14[s0]! ^ MUL_11[s1]! ^ MUL_13[s2]! ^ MUL_9[s3]!;
        state[c + 1] = MUL_9[s0]! ^ MUL_14[s1]! ^ MUL_11[s2]! ^ MUL_13[s3]!;
        state[c + 2] = MUL_13[s0]! ^ MUL_9[s1]! ^ MUL_14[s2]! ^ MUL_11[s3]!;
        state[c + 3] = MUL_11[s0]! ^ MUL_13[s1]! ^ MUL_9[s2]! ^ MUL_14[s3]!;
      }
    }

    for (let i = 0; i < 16; i++) {
      out[offset + i] = state[i]! ^ (offset === 0 ? iv[i]! : data[offset - 16 + i]!);
    }
  }

  const padding = out[out.length - 1]!;
  if (padding < 1 || padding > 16) return null;
  for (let i = out.length - padding; i < out.length; i++) {
    if (out[i] !== padding) return null;
  }
  return out.subarray(0, out.length - padding);
}
