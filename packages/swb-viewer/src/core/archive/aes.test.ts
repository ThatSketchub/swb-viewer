import { createCipheriv } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptAesCbc } from "./aes";

const KEY = new TextEncoder().encode("sketchwaresecure");
const IV = Uint8Array.from({ length: 16 }, (_, index) => index * 7);

function encrypt(
  content: Uint8Array,
  key: Uint8Array = KEY,
  iv: Uint8Array = IV,
  hasPadding = true,
): Uint8Array {
  const cipher = createCipheriv("aes-128-cbc", key, iv).setAutoPadding(hasPadding);
  return new Uint8Array(Buffer.concat([cipher.update(content), cipher.final()]));
}

/** Bytes that look random and are the same in every run. */
function bytes(length: number, seed = 1): Uint8Array {
  let state = seed;
  return Uint8Array.from({ length }, () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return state >> 16;
  });
}

/** A last block that ends with these bytes, encrypted without the padding that belongs there. */
function withEnding(...ending: number[]): Uint8Array {
  const block = new Uint8Array(16);
  block.set(ending, 16 - ending.length);
  return encrypt(block, KEY, IV, false);
}

describe("decryptAesCbc", () => {
  it("reads what Node.js encrypts, whatever the length", () => {
    for (let length = 0; length <= 64; length++) {
      const content = bytes(length, length + 1);
      expect(decryptAesCbc(encrypt(content), KEY, IV)).toEqual(content);
    }
  });

  it("works with any key and initialization vector", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const key = bytes(16, seed);
      const iv = bytes(16, seed + 1000);
      const content = bytes(100, seed + 2000);
      expect(decryptAesCbc(encrypt(content, key, iv), key, iv)).toEqual(content);
    }
  });

  it("reads a large file", () => {
    const content = bytes(1_000_000);
    const decrypted = decryptAesCbc(encrypt(content), KEY, IV)!;
    expect(Buffer.compare(decrypted, content)).toBe(0);
  });

  it("reads data that lies in the middle of a larger buffer, and leaves it as it was", () => {
    const encrypted = encrypt(bytes(40));
    const buffer = new Uint8Array(100);
    buffer.set(encrypted, 13);
    const data = buffer.subarray(13, 13 + encrypted.length);
    expect(decryptAesCbc(data, KEY, IV)).toEqual(bytes(40));
    expect(data).toEqual(encrypted);
  });

  it("refuses data that is not made of whole blocks", () => {
    const encrypted = encrypt(bytes(40));
    expect(decryptAesCbc(new Uint8Array(), KEY, IV)).toBeNull();
    expect(decryptAesCbc(encrypted.subarray(0, 15), KEY, IV)).toBeNull();
    expect(decryptAesCbc(encrypted.subarray(0, 17), KEY, IV)).toBeNull();
    expect(decryptAesCbc(encrypted.subarray(1), KEY, IV)).toBeNull();
  });

  it("refuses a wrong padding", () => {
    expect(decryptAesCbc(withEnding(0), KEY, IV)).toBeNull();
    expect(decryptAesCbc(withEnding(17), KEY, IV)).toBeNull();
    expect(decryptAesCbc(withEnding(255), KEY, IV)).toBeNull();
    expect(decryptAesCbc(withEnding(3, 2), KEY, IV)).toBeNull();
    expect(decryptAesCbc(withEnding(4, 3, 4, 4), KEY, IV)).toBeNull();
  });

  it("accepts the right padding", () => {
    expect(decryptAesCbc(withEnding(1), KEY, IV)).toHaveLength(15);
    expect(decryptAesCbc(withEnding(2, 2), KEY, IV)).toHaveLength(14);
  });

  it("refuses data that was encrypted with another key", () => {
    const otherKey = new TextEncoder().encode("sixteen letters!");
    expect(decryptAesCbc(encrypt(bytes(40), otherKey), KEY, IV)).toBeNull();
  });
});
