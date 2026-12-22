import { describe, expect, it } from "vitest";

import { buildTree } from "./file-tree";

describe("buildTree", () => {
  it("sorts by name and counts numbers as numbers", () => {
    const tree = buildTree(["b.txt", "a10.txt", "a2.txt", "z/1", "y/1"]);

    expect(tree.files.map((file) => file.name)).toEqual(["a2.txt", "a10.txt", "b.txt"]);
    expect(tree.folders.map((folder) => folder.name)).toEqual(["y", "z"]);
  });

  it("joins folders that hold only one folder", () => {
    const tree = buildTree(["app/src/main/java/A.java", "app/src/main/res/layout/main.xml"]);

    expect(tree.folders).toMatchObject([
      {
        name: "app/src/main",
        path: "app/src/main",
        folders: [
          { name: "java", files: [{ name: "A.java", path: "app/src/main/java/A.java" }] },
          { name: "res/layout", path: "app/src/main/res/layout" },
        ],
      },
    ]);
  });
});
