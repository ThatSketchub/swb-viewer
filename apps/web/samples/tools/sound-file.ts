/** Writes a sound as a WAV file with one channel of 8 bits. */
export function soundFile(
  seconds: number,
  /** The position of the loudspeaker at a time in seconds, from -1 to 1. */
  wave: (time: number) => number,
): Uint8Array {
  const rate = 11_025;
  const samples = Array.from({ length: Math.round(seconds * rate) }, (_, index) =>
    Math.round(128 + 127 * Math.min(1, Math.max(-1, wave(index / rate)))),
  );
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(36 + samples.length, 4);
  header.write("WAVEfmt ", 8, "latin1");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36, "latin1");
  header.writeUInt32LE(samples.length, 40);
  return new Uint8Array(Buffer.concat([header, Buffer.from(samples)]));
}
