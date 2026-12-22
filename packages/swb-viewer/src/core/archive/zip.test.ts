import { describe, expect, it } from "vitest";
import { buildZip, join, type ZipFileDescription } from "../../../test/support/build-zip";
import { crc32, looksLikeZip, readZip, type ZipLimits } from "./zip";

const LIMITS: ZipLimits = { maxEntries: 100 };

function read(archive: Uint8Array, limits: Partial<ZipLimits> = {}): Record<string, string> {
  const entries = readZip(archive, { ...LIMITS, ...limits });
  return Object.fromEntries(
    entries.map((entry) => [entry.name, new TextDecoder().decode(entry.read())]),
  );
}

const encoder = new TextEncoder();

/** The bytes of a DOS name, which are not valid UTF-8. */
const LATIN_NAME = Uint8Array.of(0x66, 0xfc, 0x72, 0x2e, 0x74, 0x78, 0x74);

const TWO_FILES: ZipFileDescription[] = [
  { name: "stored.txt", content: "one" },
  { name: "folder/deflated.txt", content: "two ".repeat(1000), method: "deflated" },
];

describe("readZip", () => {
  it("reads stored and deflated files", () => {
    expect(read(buildZip(TWO_FILES))).toEqual({
      "stored.txt": "one",
      "folder/deflated.txt": "two ".repeat(1000),
    });
  });

  it("tells the sizes without unpacking", () => {
    const [stored, deflated] = readZip(buildZip(TWO_FILES), LIMITS);
    expect(stored).toMatchObject({ size: 3, compressedSize: 3 });
    expect(deflated!.size).toBe(4000);
    expect(deflated!.compressedSize).toBeLessThan(100);
  });

  it("reads an empty file and an empty archive", () => {
    expect(read(buildZip([{ name: "empty", method: "deflated" }, { name: "none" }]))).toEqual({
      empty: "",
      none: "",
    });
    expect(read(buildZip([]))).toEqual({});
  });

  it("reads the files of a Java program, which has the sizes behind the content", () => {
    const files = TWO_FILES.map((file) => ({ ...file, sizesBehindContent: true }));
    expect(read(buildZip(files))).toEqual(read(buildZip(TWO_FILES)));
  });

  it("leaves out the folders", () => {
    const archive = buildZip([{ name: "data/" }, { name: "data\\old\\" }, { name: "data/logic" }]);
    expect(Object.keys(read(archive))).toEqual(["data/logic"]);
  });

  it("gives every name as it is written", () => {
    const names = ["a//b.txt", "a\\b.txt", "../b.txt", "/b.txt", "b.txt", "b.txt", "pflänze.png"];
    const entries = readZip(buildZip(names.map((name) => ({ name }))), LIMITS);
    expect(entries.map((entry) => entry.name)).toEqual(names);
  });

  it("reads a name that is not UTF-8", () => {
    expect(read(buildZip([{ name: LATIN_NAME, content: "x" }]))).toEqual({ "für.txt": "x" });
  });

  it("ignores bytes in front of the archive and a comment at the end", () => {
    const archive = buildZip(TWO_FILES, { prefix: "#!/bin/sh\n", comment: "Made by hand" });
    expect(read(archive)).toEqual(read(buildZip(TWO_FILES)));
  });

  it("reads an archive that lies in the middle of a larger buffer", () => {
    const archive = buildZip(TWO_FILES);
    const buffer = new Uint8Array(archive.length + 50);
    buffer.set(archive, 25);
    expect(read(buffer.subarray(25, 25 + archive.length))).toEqual(read(archive));
  });

  // The end of the archive is searched from the back, and a comment that holds the same four bytes
  // is taken for it. The length of the comment shows which one is real.
  it("reads an archive with a comment that looks like the end of an archive", () => {
    const archive = buildZip(TWO_FILES, { comment: `PK\u0005\u0006${"-".repeat(40)}` });
    expect(read(archive)).toEqual(read(buildZip(TWO_FILES)));
  });
});

describe("a damaged archive", () => {
  const damaged = expect.objectContaining({ code: "damaged" });

  it("is recognized wherever the file is cut off", () => {
    const archive = buildZip(TWO_FILES);
    for (let length = 0; length < archive.length; length++) {
      expect(() => read(archive.subarray(0, length)), `cut off at ${length}`).toThrow(damaged);
    }
  });

  it("is recognized when a part in the middle is missing", () => {
    const archive = buildZip(TWO_FILES);
    const shorter = new Uint8Array([...archive.subarray(0, 10), ...archive.subarray(20)]);
    expect(() => read(shorter)).toThrow(damaged);
  });

  it("is recognized when the list has more or fewer files than the archive says", () => {
    for (const count of [1, 3]) {
      const archive = buildZip(TWO_FILES);
      archive[archive.length - 12] = count;
      expect(() => read(archive)).toThrow(damaged);
    }
  });

  it("never fails in another way, whichever byte is wrong", () => {
    const archive = buildZip(TWO_FILES);
    for (let at = 0; at < archive.length; at++) {
      const changed = archive.slice();
      changed[at] = changed[at]! ^ 0xff;
      try {
        read(changed);
      } catch (error) {
        expect(error, `byte ${at}`).toMatchObject({ name: "SwbError" });
      }
    }
  });

  it("is recognized when a deflated file has another size than the list says", () => {
    for (const listedSize of [3999, 4001, 0]) {
      const files = [{ ...TWO_FILES[1]!, listedSize }];
      expect(() => read(buildZip(files))).toThrow(damaged);
    }
  });

  it("is recognized when a stored file has another size than the list says", () => {
    expect(() => read(buildZip([{ name: "a", content: "one", listedSize: 5 }]))).toThrow(damaged);
  });
});

describe("the limits", () => {
  const tooLarge = expect.objectContaining({ code: "too-large" });

  it("stop an archive with too many files", () => {
    const archive = buildZip(Array.from({ length: 11 }, (_, index) => ({ name: `${index}` })));
    expect(() => read(archive, { maxEntries: 10 })).toThrow(
      "This archive has too many files inside to be opened. The limit is 10 files.",
    );
    expect(() => read(archive, { maxEntries: 10 })).toThrow(tooLarge);
    expect(Object.keys(read(archive, { maxEntries: 11 }))).toHaveLength(11);
  });

  it("stop an archive with a very long list of files", () => {
    const names = Array.from({ length: 300 }, (_, index) => `${index}`.padEnd(60_000, "a"));
    const archive = buildZip(names.map((name) => ({ name })));
    expect(() => read(archive, { maxEntries: 300 })).toThrow(tooLarge);
  });

  it("stop a file that unpacks to more than it says", () => {
    const bomb = { name: "bomb", content: new Uint8Array(20_000_000), method: "deflated" } as const;
    expect(() => read(buildZip([{ ...bomb, listedSize: 100 }]))).toThrow(
      expect.objectContaining({
        code: "damaged",
        message: "The file bomb is damaged and cannot be read.",
      }),
    );
  });
});

describe("an archive with bytes behind its end", () => {
  it("opens when everything else is in its place", () => {
    const archive = buildZip(TWO_FILES, { prefix: "MZ", comment: "note" });
    expect(read(join([archive, encoder.encode("more")]))).toEqual(read(buildZip(TWO_FILES)));
  });

  // Java skips such an end record. A viewer that takes it shows another project than the phone.
  it("is read from the end record that points to an archive", () => {
    const fake = buildZip([{ name: "fake.txt" }]).slice();
    fake[0] = 0;
    const archive = join([buildZip(TWO_FILES), fake, encoder.encode("more")]);
    expect(Object.keys(read(archive))).toEqual(["stored.txt", "folder/deflated.txt"]);
  });
});

describe("crc32", () => {
  it("gives the checksum that the archive has", () => {
    expect(crc32(encoder.encode("123456789"))).toBe(0xcbf43926);
    const [entry] = readZip(buildZip(TWO_FILES), LIMITS);
    expect(crc32(entry!.read())).toBe(entry!.checksum);
  });
});

describe("archives that cannot be read", () => {
  it("say that a file has a password", () => {
    const archive = buildZip([{ name: "data/logic", content: "x", hasPassword: true }]);
    expect(() => read(archive)).toThrow("The file data/logic is protected with a password.");
  });

  it("say that they are in the Zip64 format", () => {
    expect(() => read(buildZip(TWO_FILES, { zip64: true }))).toThrow(/Zip64/);
  });
});

describe("looksLikeZip", () => {
  it("knows an archive by its first bytes", () => {
    expect(looksLikeZip(buildZip(TWO_FILES))).toBe(true);
    expect(looksLikeZip(buildZip([]))).toBe(true);
  });

  it("does not take other files for an archive", () => {
    expect(looksLikeZip(new Uint8Array())).toBe(false);
    expect(looksLikeZip(new TextEncoder().encode("PK"))).toBe(false);
    expect(looksLikeZip(new TextEncoder().encode("PKZIP is a program from 1989."))).toBe(false);
    expect(looksLikeZip(new TextEncoder().encode('{ "name": "not an archive" }'))).toBe(false);
  });
});
