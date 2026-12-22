import { describe, expect, it } from "vitest";
import { buildProject } from "../../../test/support/build-project";
import { onCreate, otherBlock, view, within } from "../../../test/support/build-swb";
import type { SwbProject } from "../types";
import { generateCode } from "./files";

const INFO = { packageName: "com.example.diary" };

/** Makes a part of a project fail, as a mistake in a generator would. */
function breakProperty<Part extends object>(part: Part, name: keyof Part): void {
  Object.defineProperty(part, name, {
    get() {
      throw new Error("damaged");
    },
  });
}

function textOf(project: SwbProject, name: string): string | undefined {
  return generateCode(project).find(({ path }) => path.endsWith(`/${name}`))?.text;
}

describe("generateCode", () => {
  it("lists the generated files and then the ones of the author", () => {
    const project = buildProject({
      info: INFO,
      screens: [{ name: "main", drawer: true }, { name: "plant_details" }],
      customViews: ["row"],
      layouts: {
        "main.xml": [],
        "plant_details.xml": [],
        "_drawer_main.xml": [view("Button", "exit")],
        "row.xml": [],
      },
      files: {
        "data/files/assets/web/index.html": "<p>Moss</p>",
        "data/files/broadcast/RainReceiver.java": "class RainReceiver {}",
        "data/files/java/Water.kt": "class Water",
        "data/files/java/tools/Dates.java": "class Dates {}",
        "data/files/resource/values/arrays.xml": "<resources />",
        "data/files/service/WaterService.java": "class WaterService {}",
      },
    });
    expect(generateCode(project).map(({ path, language }) => `${language} ${path}`)).toEqual([
      "java app/src/main/java/com/example/diary/MainActivity.java",
      "java app/src/main/java/com/example/diary/PlantDetailsActivity.java",
      "xml app/src/main/res/layout/main.xml",
      "xml app/src/main/res/layout/plant_details.xml",
      "xml app/src/main/res/layout/row.xml",
      "xml app/src/main/res/layout/_drawer_main.xml",
      "xml app/src/main/AndroidManifest.xml",
      "xml app/src/main/res/values/styles.xml",
      "xml app/src/main/res/values/colors.xml",
      "xml app/src/main/res/values/strings.xml",
      "java app/src/main/java/com/example/diary/tools/Dates.java",
      "kotlin app/src/main/java/com/example/diary/Water.kt",
      "xml app/src/main/res/values/arrays.xml",
      "java app/src/main/java/com/example/diary/WaterService.java",
      "java app/src/main/java/com/example/diary/RainReceiver.java",
      "text app/src/main/assets/web/index.html",
    ]);
  });

  it("has a file of the author instead of the generated one", () => {
    const project = buildProject({
      info: { ...INFO, appName: "Diary" },
      layouts: { "main.xml": [view("Button", "save")] },
      files: {
        "data/files/java/MainActivity.java": "class MainActivity {}",
        "data/files/resource/layout/main.xml": "<FrameLayout />",
        "data/files/resource/values/strings.xml": "<resources>\r\n</resources>",
      },
    });
    const files = generateCode(project);
    expect(files.map(({ path }) => path).toSorted()).toEqual([
      "app/src/main/AndroidManifest.xml",
      "app/src/main/java/com/example/diary/MainActivity.java",
      "app/src/main/res/layout/main.xml",
      "app/src/main/res/values/colors.xml",
      "app/src/main/res/values/strings.xml",
      "app/src/main/res/values/styles.xml",
    ]);
    expect(textOf(project, "MainActivity.java")).toBe("class MainActivity {}");
    expect(textOf(project, "main.xml")).toBe("<FrameLayout />");
    expect(textOf(project, "strings.xml")).toBe("<resources>\n</resources>");
  });

  it("leaves out files that nobody can read as text", () => {
    const project = buildProject({
      info: INFO,
      files: {
        "data/files/resource/drawable/fern.png": "not really a picture",
        "data/files/assets/data.bin": new Uint8Array([1, 2, 0, 3]),
        "data/files/assets/large.txt": "a".repeat(1024 * 1024 + 1),
        "data/files/assets/small.txt": "a",
        "data/files/native_libs/arm64-v8a/libfern.so": "a",
      },
    });
    const added = generateCode(project).filter(({ path }) => path.includes("/assets/"));
    expect(added.map(({ path }) => path)).toEqual(["app/src/main/assets/small.txt"]);
    expect(textOf(project, "fern.png")).toBeUndefined();
    expect(textOf(project, "libfern.so")).toBeUndefined();
  });

  it("applies the commands of the author to the values too", () => {
    const spec =
      "XML Command Block: reference %s distance %d frontend %d backend %d command %m.Command xml name %s.inputOnly";
    const command = otherBlock(
      { opCode: "CommandBlockXML", type: "c", spec },
      "Diary",
      0,
      0,
      0,
      "find-replace",
      "strings.xml",
    );
    const text = otherBlock(
      { opCode: "addSourceDirectly", type: " ", spec: "add source directly %s.inputOnly" },
      "Journal",
    );
    const scripts = [onCreate([within(command, [text])])];
    const project = buildProject({
      info: { ...INFO, appName: "Diary" },
      logic: { "MainActivity.java": { scripts } },
    });
    expect(textOf(project, "strings.xml")).toContain(">Journal</string>");
  });

  it("goes on when one of the files cannot be generated", () => {
    const project = buildProject({
      info: INFO,
      screens: [{ name: "main" }, { name: "plant_details" }],
      layouts: { "main.xml": [view("Button", "save")], "plant_details.xml": [] },
    });
    breakProperty(project.layouts["main.xml"]!.views[0]!, "layout");
    const paths = generateCode(project).map(({ path }) => path);
    expect(paths).not.toContain("app/src/main/res/layout/main.xml");
    expect(paths).toContain("app/src/main/res/layout/plant_details.xml");
    expect(paths).toContain("app/src/main/AndroidManifest.xml");
  });

  it("still lists the author's files when nothing can be generated", () => {
    const files = { "data/files/assets/small.txt": "a" };
    const project = buildProject({ info: INFO, layouts: { "main.xml": [] }, files });
    breakProperty(project, "activities");
    expect(generateCode(project).map(({ path }) => path)).toEqual([
      "app/src/main/assets/small.txt",
    ]);
  });

  it("never leaves the folder of the app", () => {
    const project = buildProject({
      info: { packageName: "../../../com.example" },
      screens: [{ name: "main" }, { name: "../../../../evil" }],
      layouts: { "main.xml": [], "../../../../evil.xml": [] },
    });
    const paths = generateCode(project).map(({ path }) => path);
    expect(paths.filter((path) => path.split("/").includes(".."))).toEqual([]);
    expect(paths).toContain("app/src/main/res/layout/main.xml");
  });
});
