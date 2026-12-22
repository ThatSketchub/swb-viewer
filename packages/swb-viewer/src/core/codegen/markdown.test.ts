import { describe, expect, it } from "vitest";

import { buildProject } from "../../../test/support/build-project";
import type { SwbDescription } from "../../../test/support/build-swb";
import { expectQuick } from "../../../test/support/time";
import { projectToMarkdown } from "./markdown";

describe("projectToMarkdown", () => {
  const project = buildProject({
    info: { appName: "My *first* app", packageName: "com.example.first" },
    screens: [{ name: "main" }, { name: "list_items" }],
    files: { "data/files/java/Notes.java": "// ```\n// a comment with a fence\n// ````\n" },
  });
  const text = projectToMarkdown(project);

  it("starts with what the app is", () => {
    expect(text).toMatch(/^# My \\\*first\\\* app\n/);
    expect(text).toContain("- Package: `com.example.first`");
    expect(text).toContain(
      "- Screens: `main` (`MainActivity`), `list_items` (`ListItemsActivity`)",
    );
  });

  it("holds every file between fences that the file cannot close", () => {
    const at = text.indexOf("// a comment with a fence");

    expect(at).toBeGreaterThan(0);
    expect(text.lastIndexOf("`````java", at)).toBeGreaterThan(0);
    expect(text.indexOf("\n`````\n", at)).toBeGreaterThan(at);
  });

  it("leaves out what the project does not have", () => {
    expect(text).not.toContain("- Images");
  });

  it("writes paths as they are", () => {
    expect(text).toContain("\n## `app/src/main/res/layout/list_items.xml`\n");

    const names = ["two  spaces.txt", "a`b.txt", "line\nbreak.txt"];
    const files = Object.fromEntries(names.map((name) => [`data/files/assets/${name}`, "x"]));
    const own = projectToMarkdown(buildProject({ files }));
    expect(own).toContain("\n## `app/src/main/assets/two  spaces.txt`\n");
    expect(own).toContain("\n## `` app/src/main/assets/a`b.txt ``\n");
    expect(own).toContain("\n## `app/src/main/assets/line break.txt`\n");
  });

  it("names a long asset without its text", () => {
    const own = projectToMarkdown(
      buildProject({
        files: {
          "data/files/assets/words.txt": "é".repeat(25_001),
          "data/files/assets/short.txt": "x".repeat(50_000),
          "data/files/java/Words.java": `// ${"x".repeat(60_000)}`,
        },
      }),
    );

    expect(own).toContain(
      "## `app/src/main/assets/words.txt`\n\n" +
        "This file has 50 kB, so its text is not here. The ZIP file with the code has it.\n",
    );
    expect(own).not.toContain("é");
    expect(own).toContain("x".repeat(50_000));
    expect(own).toContain(`// ${"x".repeat(60_000)}`);
  });

  it("lists the libraries that are switched on", () => {
    const librariesOf = (libraries: SwbDescription["libraries"]) =>
      /^- Libraries: .*$/m.exec(projectToMarkdown(buildProject({ libraries })))?.[0];

    expect(librariesOf({ compat: { enabled: false } })).toBeUndefined();
    expect(
      librariesOf({
        firebase: { enabled: true },
        admob: { enabled: true },
        googleMap: { enabled: true },
      }),
    ).toBe("- Libraries: AppCompat and Design, Firebase, AdMob, Google Maps");
  });

  it("is quick for long rows of line breaks and of fences", () => {
    const files = {
      "data/files/java/Empty.java": `a${"\n".repeat(400_000)}b\n\n`,
      "data/files/java/Fences.java": "```\n".repeat(200_000),
    };
    const project = buildProject({ files });
    expectQuick(() => {
      const own = projectToMarkdown(project);
      expect(own).toContain("\nb\n```\n");
      expect(own).toContain("\n````java\n```\n");
    });
  });
});
