import { describe, expect, it } from "vitest";
import { expectQuick } from "../../../test/support/time";
import type { GeneratedFile } from "./types";
import { runCommands } from "./apply-commands";
import type { CodeCommand } from "./command-comments";

function file(text: string, spans: GeneratedFile["spans"] = []): GeneratedFile {
  return { path: "app/src/main/res/layout/main.xml", language: "xml", text, spans };
}

function command(action: string, reference: string, text: string, more = {}): CodeCommand {
  const numbers = { distance: 0, before: 0, after: 0 };
  return { fileName: "main.xml", action, reference, text, ...numbers, ...more };
}

const FIVE_LINES = "one\ntwo\nthree\nfour\nfive\n";

function changed(...commands: CodeCommand[]): string {
  return runCommands(file(FIVE_LINES), commands).text;
}

describe("commands that look for a text", () => {
  it("replace it everywhere", () => {
    expect(changed(command("find-replace", "e\r\n", "E\r\n"))).toBe(
      "onE\ntwo\nthreE\nfour\nfivE\n",
    );
    expect(changed(command("find-replace", "t", ""))).toBe("one\nwo\nhree\nfour\nfive\n");
    expect(changed(command("find-replace", "", "x"))).toBe(FIVE_LINES);
  });

  it("find several lines only when they end like generated ones", () => {
    expect(changed(command("find-replace", "two\r\nthree", "2\r\n3"))).toBe(
      "one\n2\n3\nfour\nfive\n",
    );
    expect(changed(command("find-replace", "two\nthree", "2"))).toBe(FIVE_LINES);
  });

  it("take a pattern when it is a harmless one", () => {
    expect(changed(command("find-replace-first", "o.", "0\\$"))).toBe(
      "0$e\ntwo\nthree\nfour\nfive\n",
    );
    expect(changed(command("find-replace-all", "f...", "-"))).toBe("one\ntwo\nthree\n-\n-\n");
    expect(changed(command("find-replace-all", "\\t|(e+)+$", "-"))).toBe(FIVE_LINES);
    expect(changed(command("find-replace-all", "one", "$1"))).toBe(FIVE_LINES);
  });
});

describe("commands that work with lines", () => {
  it("insert a line before the one with the text", () => {
    expect(changed(command("insert", "three", "new"))).toBe("one\ntwo\nnew\nthree\nfour\nfive");
    expect(changed(command("insert", "three", "new", { distance: 1, before: 2 }))).toBe(
      "one\nnew\ntwo\nthree\nfour\nfive",
    );
    expect(changed(command("insert", "three", "new", { before: 9 }))).toBe(
      "new\none\ntwo\nthree\nfour\nfive",
    );
  });

  it("take a carriage return on its own as the end of a line", () => {
    expect(changed(command("replace", "three", "3\r3b\r\n3c\r"))).toBe(
      "one\ntwo\n3\n3b\n3c\nfour\nfive",
    );
  });

  it("add a line after the one with the text", () => {
    expect(changed(command("add", "three", "new"))).toBe("one\ntwo\nthree\nnew\nfour\nfive");
    expect(changed(command("add", "five", "new"))).toBe("one\ntwo\nthree\nfour\nfive\nnew");
    expect(changed(command("add", "one", "new", { distance: 9 }))).toBe(
      "one\ntwo\nthree\nfour\nfive\nnew",
    );
  });

  it("replace a line", () => {
    expect(changed(command("replace", "three", "new"))).toBe("one\ntwo\nnew\nfour\nfive");
    expect(changed(command("replace", "three", "new", { distance: -9 }))).toBe(
      "new\ntwo\nthree\nfour\nfive",
    );
    expect(changed(command("replace", "one", ""))).toBe("two\nthree\nfour\nfive");
  });

  it("replace a line together with the ones around it", () => {
    const replaced = (reference: string, before: number, after: number) =>
      changed(command("replace", reference, "new", { before, after }));
    expect(replaced("one", 0, 2)).toBe("new\nfour\nfive");
    expect(replaced("one", 0, 9)).toBe("new\nfive");
    expect(replaced("five", 2, 0)).toBe("one\ntwo\nnew");
    // The last of the lines below stays, as in Sketchware Pro.
    expect(replaced("two", 1, 2)).toBe("new\nfour\nfive");
    expect(replaced("three", 9, 9)).toBe("new\nfive");
  });

  it("leave out the empty lines at the start, but only when they change something", () => {
    const manifest = (text: string) =>
      runCommands(file("\n<manifest />"), [command("add", text, "new")]).text;
    expect(manifest("manifest")).toBe("<manifest />\nnew");
    expect(manifest("other")).toBe("\n<manifest />");
  });

  it("do nothing without the text", () => {
    expect(changed(command("add", "six", "new"))).toBe(FIVE_LINES);
    expect(changed(command("dance", "one", "new"))).toBe(FIVE_LINES);
  });
});

describe("runCommands", () => {
  it("runs the commands one after the other, only the ones for the file", () => {
    const other = { ...command("find-replace", "2", "3"), fileName: "other.xml" };
    expect(
      changed(command("find-replace", "two", "2"), other, command("find-replace", "2", "II")),
    ).toBe("one\nII\nthree\nfour\nfive\n");
  });

  it("leaves the file as it was when a command cannot work", () => {
    const impossible = command("replace", "three", "new", { before: 1, after: 0 });
    expect(changed(command("find-replace", "two", "2"), impossible)).toBe(FIVE_LINES);
  });

  it("moves the spans with the text", () => {
    const text = '<A\n\tid="a">\n\t<B\n\t\tid="b" />\n</A>\n';
    const span = (id: string, part: string) => {
      const start = text.indexOf(part);
      return { kind: "view" as const, id, start, end: start + part.length };
    };
    const spans = [span("a", text.trimEnd()), span("b", '<B\n\t\tid="b" />')];
    const coveredAfter = (...commands: CodeCommand[]) => {
      const result = runCommands(file(text, spans), commands);
      return Object.fromEntries(
        result.spans.map(({ id, start, end }) => [id, result.text.slice(start, end)]),
      );
    };

    expect(coveredAfter(command("add", "<B", '\t\tsize="1"')).b).toBe(
      '<B\n\t\tsize="1"\n\t\tid="b" />',
    );
    expect(coveredAfter(command("insert", "<A", "<!-- -->")).a).toBe(text.trimEnd());
    expect(coveredAfter(command("replace", "<B", "\t<C")).b).toBe('\t<C\n\t\tid="b" />');
    expect(coveredAfter(command("find-replace", 'id="b"', "")).b).toBe("<B\n\t\t />");
    expect(coveredAfter(command("find-replace", '\t<B\r\n\t\tid="b" />\r\n', ""))).toEqual({
      a: '<A\n\tid="a">\n</A>',
    });
  });

  it("stops before a file gets too large", () => {
    const doubled = Array.from({ length: 60 }, () => command("find-replace", "o", "oo"));
    expect(changed(...doubled)).toBe(FIVE_LINES);
  });

  describe("in a very long file", () => {
    const long = file(`${"a".repeat(1_000_000)}\n`);
    const textAfter = (...commands: CodeCommand[]) => runCommands(long, commands).text;

    it("does not search for long when a text is almost there", () => {
      const nearMiss = `${"a".repeat(200_000)}b`;
      expectQuick(() => {
        expect(textAfter(command("find-replace", nearMiss, ""))).toBe(long.text);
        expect(textAfter(command("find-replace-all", nearMiss, ""))).toBe(long.text);
        expect(textAfter(command("add", nearMiss, ""))).toBe(long.text);
        expect(textAfter(command("find-replace", "a", ""))).toBe(long.text);
      });
    });

    it.each([
      ["slow", 1_000, command("find-replace-all", `${"a".repeat(400)}b`, "")],
      ["short", 100_000, command("add", "b", "")],
    ])("stops when many %s commands take too long together", (_, length, one) => {
      const many = Array.from({ length }, () => one);
      expectQuick(() => expect(textAfter(...many)).toBe(long.text));
    });
  });
});
