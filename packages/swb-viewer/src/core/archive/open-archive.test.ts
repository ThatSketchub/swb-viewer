import { describe, expect, it } from "vitest";
import { buildSh, packSh } from "../../../test/support/build-sh";
import { buildSwb, encrypt, packArchive, packSwb } from "../../../test/support/build-swb";
import { buildZip, type ZipFileDescription } from "../../../test/support/build-zip";
import { DEFAULT_LIMITS, openArchive, type OpenLimits } from "./open-archive";

const bytes = (text: string) => new TextEncoder().encode(text);
const LOGIC = "@MainActivity.java_var\n1:count\n";
const encryptedLogic = encrypt(bytes(LOGIC));

/** An archive with these files. A path stands for an encrypted `data/logic`. */
function archive(paths: (string | ZipFileDescription)[]): Uint8Array {
  return buildZip(
    paths.map((file) =>
      typeof file === "string" ? { name: file, content: encryptedLogic } : file,
    ),
  );
}

function pathsOf(data: Uint8Array): string[] {
  return openArchive(data)
    .list()
    .map((file) => file.path);
}

describe("a current .swb", () => {
  const swb = buildSwb({
    info: { appName: "Diary" },
    logic: { "MainActivity.java": { variables: { count: "number" } } },
    resources: { images: { "leaf.png": Uint8Array.of(1, 2, 3) } },
  });

  it("opens with all of its files", () => {
    expect(pathsOf(swb)).toEqual([
      "data/file",
      "data/library",
      "data/logic",
      "data/resource",
      "data/view",
      "project",
      "resources/fonts/.nomedia",
      "resources/images/.nomedia",
      "resources/images/leaf.png",
      "resources/sounds/.nomedia",
    ]);
  });

  it("gives the decrypted text of the files that Sketchware encrypts", () => {
    const files = openArchive(swb);
    expect(files.text("data/logic")).toBe(`${LOGIC}\n`);
    expect(files.text("project")).toContain('"my_app_name":"Diary"');
  });

  it("gives all other files as they are", () => {
    const files = openArchive(swb);
    expect(files.bytes("resources/images/leaf.png")).toEqual(Uint8Array.of(1, 2, 3));
    expect(files.size("resources/images/leaf.png")).toBe(3);
  });

  it("knows which files there are", () => {
    const files = openArchive(swb);
    expect(files.has("data/logic")).toBe(true);
    expect(files.has("data/strings")).toBe(false);
    expect(files.size("data/strings")).toBeUndefined();
    expect(() => files.bytes("data/strings")).toThrow(
      expect.objectContaining({
        code: "missing-file",
        message: "This project has no file called data/strings.",
      }),
    );
  });

  it("does not need the encryption", () => {
    const files = openArchive(
      packArchive({ project: bytes(' {"sc_id":"601"}'), "data/logic": bytes(LOGIC) }),
    );
    expect(files.text("project")).toBe(' {"sc_id":"601"}');
    expect(files.text("data/logic")).toBe(LOGIC);
  });

  it("reads an empty file", () => {
    expect(openArchive(packArchive({ "data/view": new Uint8Array() })).text("data/view")).toBe("");
  });

  it("does not need the encryption when a letter has several bytes", () => {
    // Every place where a letter can start or end.
    for (let length = 40; length < 80; length++) {
      const project = `{"my_app_name":"${"a".repeat(length)}é植🌱"}`;
      const files = openArchive(packArchive({ project: bytes(project), "data/view": bytes("") }));
      expect(files.text("project")).toBe(project);
    }
    for (const start of ["@1screen.xml\n", "@экран.xml\n", "\n@main.xml\n"]) {
      expect(openArchive(packArchive({ "data/view": bytes(start) })).text("data/view")).toBe(start);
    }
  });

  it("compares the checksums", () => {
    const wrongBit = (name: string, content: string) => {
      const archive = buildZip([
        { name: "data/logic", content: LOGIC },
        { name, content },
      ]);
      const at = new TextDecoder("latin1").decode(archive).indexOf(content);
      archive[at] = archive[at]! ^ 1;
      return openArchive(archive);
    };
    const picture = wrongBit("resources/images/a.png", "PICTURE");
    expect(() => picture.bytes("resources/images/a.png")).toThrow(
      expect.objectContaining({
        code: "damaged",
        message: "The file resources/images/a.png is damaged and cannot be read.",
      }),
    );
    const blocks = wrongBit("data/custom_blocks", "[1]");
    expect(blocks.text("data/custom_blocks")).toBe("Z1]");
    expect(blocks.text("data/logic")).toBe(LOGIC);
    expect(blocks.isDamaged("data/custom_blocks")).toBe(true);
    expect(blocks.isDamaged("data/logic")).toBe(false);
  });

  it("says which file is damaged", () => {
    const files = openArchive(
      packArchive({ "data/logic": encryptedLogic, "data/view": encryptedLogic.slice(3) }),
    );
    expect(files.text("data/logic")).toBe(LOGIC);
    expect(() => files.text("data/view")).toThrow(
      expect.objectContaining({
        code: "damaged",
        message: "The file data/view is damaged and cannot be read.",
      }),
    );
  });

  it("lists the files in the order that a person would", () => {
    const names = ["screen10.png", "screen9.png", "Screen1.png"];
    const files = names.map((name) => `resources/images/${name}`);
    expect(pathsOf(archive(["data/logic", ...files]))).toEqual([
      "data/logic",
      "resources/images/Screen1.png",
      "resources/images/screen9.png",
      "resources/images/screen10.png",
    ]);
  });
});

describe("the names inside an archive", () => {
  it("can have doubled slashes, backslashes and a slash in front", () => {
    const names = ["data//logic", "resources\\images\\a.png", "/project", "./data/file"];
    expect(pathsOf(archive(names))).toEqual([
      "data/file",
      "data/logic",
      "project",
      "resources/images/a.png",
    ]);
  });

  it("cannot leave the project", () => {
    const names = ["data/logic", "../project", "data/../../project", "resources\\..\\..\\x", ".."];
    expect(pathsOf(archive(names))).toEqual(["data/logic"]);
  });

  // Sketchware would build the project with only one of the two, and nobody can tell with which.
  it("can stand there only once", () => {
    for (const name of [
      "data/logic",
      "data//logic",
      "data\\logic",
      "./data/logic",
      "data/files/../logic",
      "data/LOGIC",
    ]) {
      expect(() => openArchive(archive(["data/logic", name])), name).toThrow(
        expect.objectContaining({
          code: "damaged",
          message: expect.stringContaining("two files with the same name"),
        }),
      );
    }
  });

  it("can be the ones that every object has", () => {
    const files = openArchive(archive(["data/logic", "__proto__", "constructor"]));
    expect(files.has("__proto__")).toBe(true);
    expect(files.has("toString")).toBe(false);
  });
});

describe("a project inside a folder", () => {
  it("opens as if the folder were not there", () => {
    expect(
      pathsOf(
        archive(["My project/data/logic", "My project/resources/icons/icon.png", "notes.txt"]),
      ),
    ).toEqual(["data/logic", "resources/icons/icon.png"]);
  });

  it("is the outer one when there is another one inside", () => {
    expect(pathsOf(archive(["a/backup/data/logic", "a/data/view", "a/data/logic"]))).toEqual([
      "backup/data/logic",
      "data/logic",
      "data/view",
    ]);
  });

  it("is not looked for when there is a project outside of it", () => {
    expect(pathsOf(archive(["project", "old/data/logic"]))).toEqual(["old/data/logic", "project"]);
  });

  it("can have its resources next to the data", () => {
    expect(
      pathsOf(archive(["data/logic", "images/a.png", "sounds/b.mp3", "fonts/c.ttf", "icon.png"])),
    ).toEqual([
      "data/logic",
      "resources/fonts/c.ttf",
      "resources/icons/icon.png",
      "resources/images/a.png",
      "resources/sounds/b.mp3",
    ]);
  });
});

describe("a copy of the .sketchware folder", () => {
  it("opens with the files of the project in their usual places", () => {
    expect(
      pathsOf(
        archive([
          ".sketchware/data/601/logic",
          ".sketchware/data/601/files/java/Dates.java",
          ".sketchware/mysc/list/601/project",
          ".sketchware/resources/images/601/leaf.png",
          ".sketchware/resources/icons/601/icon.png",
          ".sketchware/libs/local_libs/charts/classes.jar",
          ".sketchware/data/602/logic",
          ".sketchware/resources/images/602/other.png",
          "readme.txt",
        ]),
      ),
    ).toEqual([
      "data/files/java/Dates.java",
      "data/logic",
      "local_libs/charts/classes.jar",
      "project",
      "resources/icons/icon.png",
      "resources/images/leaf.png",
    ]);
  });

  it("does not need a folder around it", () => {
    expect(pathsOf(archive(["data/601/view", "mysc/list/601/project"]))).toEqual([
      "data/view",
      "project",
    ]);
  });

  it("is not confused with a project that has such a copy among its own files", () => {
    const paths = pathsOf(archive(["data/logic", "data/files/assets/old/data/601/logic"]));
    expect(paths).toEqual(["data/files/assets/old/data/601/logic", "data/logic"]);
  });
});

describe("an export from Sketchub", () => {
  const project = {
    logic: { "MainActivity.java": { variables: { count: "number" } } },
    resources: {
      images: { "leaf.png": Uint8Array.of(1, 2, 3) },
      sounds: { "rain.mp3": Uint8Array.of(4) },
      icon: Uint8Array.of(5),
    },
    files: { "data/files/java/Dates.java": "class Dates {}", "data/files/assets/a.txt": "a" },
  } as const;

  it.each([
    ["now", { isOld: false }],
    ["in older versions", { isOld: true }],
  ])("has the same files as a .swb, as it is written %s", (_, options) => {
    const swb = openArchive(buildSwb(project));
    const sh = openArchive(buildSh(project, options));
    expect(sh.list()).toEqual(swb.list());
    for (const { path } of swb.list()) expect(sh.bytes(path), path).toEqual(swb.bytes(path));
  });

  // An author can have a file such as `data/files/assets/data/view`.
  it("is not confused with a project among the files of the author", () => {
    const own = ["data/files/assets/data/view", "data/files/assets/project"];
    const files = Object.fromEntries(own.map((path) => [path, bytes("own")]));
    const sh = packSh({ project: bytes("{}"), "data/logic": bytes(LOGIC), ...files });
    expect(pathsOf(sh)).toEqual([...own, "data/logic", "project"]);
  });

  const INDEX = [
    { id: 1, name: "logic", type: "data" },
    { id: 2, name: "project", type: "project" },
    { id: 3, name: "leaf.png", type: "images" },
    { id: 4, name: "files", type: "dir" },
    { id: 5, name: "../../project", type: "data" },
    { id: 6, name: "missing.png", type: "images" },
    null,
    { id: 7 },
  ];
  const FILES = ["temp/1", "temp/2", "temp/3", "temp/4/java/Dates.java", "temp/5", "temp/8"];
  const EXPECTED = [
    "data/files/java/Dates.java",
    "data/logic",
    "project",
    "resources/images/leaf.png",
  ];

  it("get their names back", () => {
    const index = JSON.stringify({ data: INDEX });
    expect(pathsOf(archive([{ name: "temp/index.json", content: index }, ...FILES]))).toEqual(
      EXPECTED,
    );
  });

  it("get their names back from a list that is saved as text", () => {
    const index = JSON.stringify({ data: JSON.stringify(INDEX) });
    expect(pathsOf(archive([{ name: "temp/index.json", content: index }, ...FILES]))).toEqual(
      EXPECTED,
    );
  });

  it("are ignored when the archive also has the usual files", () => {
    const index = { name: "temp/index.json", content: JSON.stringify({ data: INDEX }) };
    const files = openArchive(
      archive([index, ...FILES, { name: "data/logic", content: "@Real.java_var\n" }]),
    );
    expect(files.text("data/logic")).toBe("@Real.java_var\n");
  });

  // The app icon can be in several folders, one for each size. The export has no folders for it.
  it("gives a name to the first of several pictures, as Sketchub does", () => {
    const sh = packSh({
      project: bytes("{}"),
      "resources/icons/icon.png": bytes("main"),
      "resources/icons/mipmaps/mipmap-hdpi/ic_launcher.png": bytes("large"),
      "resources/icons/mipmaps/mipmap-mdpi/ic_launcher.png": bytes("small"),
      "resources/images/leaf.png": bytes("leaf"),
      "resources/images/old/Leaf.png": bytes("old leaf"),
    });
    const files = openArchive(sh);
    expect(pathsOf(sh)).toEqual([
      "project",
      "resources/icons/ic_launcher.png",
      "resources/icons/icon.png",
      "resources/images/leaf.png",
    ]);
    expect(files.text("resources/icons/ic_launcher.png")).toBe("large");
    expect(files.text("resources/images/leaf.png")).toBe("leaf");
  });

  it("cannot have two files with the name of one that Sketchware reads", () => {
    const twice = [1, 2].map((id) => ({ id, name: "logic", type: "data" }));
    const index = { name: "temp/index.json", content: JSON.stringify({ data: twice }) };
    expect(() => openArchive(archive([index, "temp/1", "temp/2"]))).toThrow(
      expect.objectContaining({ code: "damaged" }),
    );
  });

  // Sketchub packs what is in its folder, also when an earlier export did not come to its end.
  it("does not show what an earlier export has left behind", () => {
    const data = [
      { id: "0", name: "file", type: "data" },
      { id: "1", name: "logic", type: "data" },
      { id: "2", name: "files", type: "dir" },
      { id: "3", name: "leaf.png", type: "images" },
      { id: "4", name: "leaf.png", type: "images" },
    ];
    const index = { name: "/temp/index.json", content: JSON.stringify({ data }) };
    const old = ["/temp/0/manifest/app.txt", "/temp/2", "/temp/3/a.png", "/temp/5"];
    expect(pathsOf(archive([index, "/temp/1", "/temp/4", ...old]))).toEqual([
      "data/logic",
      "resources/images/leaf.png",
    ]);
  });

  it("calls a file that cannot be read by its name in the project", () => {
    const data = [{ id: "1", name: "logic", type: "data" }];
    const index = { name: "temp/index.json", content: JSON.stringify({ data }) };
    const messageFor = (file: Partial<ZipFileDescription>) => () =>
      openArchive(archive([index, { name: "temp/1", content: LOGIC, ...file }])).bytes(
        "data/logic",
      );
    expect(messageFor({ listedSize: 1 })).toThrow("The file data/logic is damaged");
    expect(messageFor({ hasPassword: true })).toThrow("The file data/logic is protected with a");
  });

  it("can have a list with entries that make no sense", () => {
    const index = `{"data":[{"id":{"toString":1},"name":"logic","type":"data"},
      {"id":${"[".repeat(5000)}${"]".repeat(5000)},"name":"view","type":"data"}]}`;
    expect(() => openArchive(archive([{ name: "temp/index.json", content: index }]))).toThrow(
      expect.objectContaining({ code: "not-a-project" }),
    );
  });

  it("cannot be read without the list", () => {
    const index = '{"data":"[{\\"id\\"';
    expect(() => openArchive(archive([{ name: "temp/index.json", content: index }]))).toThrow(
      expect.objectContaining({ code: "damaged" }),
    );
  });

  // An archive of less than a megabyte can hold such a list.
  it("open quickly when a very long list names the same folder again and again", () => {
    const folder = { id: 1, name: "files", type: "dir" };
    const data = [...Array.from({ length: 200_000 }, () => folder), { ...INDEX[0], id: 2 }];
    const files = Array.from({ length: 2000 }, (_, number) => `temp/1/${number}.txt`);
    const index = { name: "temp/index.json", content: JSON.stringify({ data }) };
    expect(pathsOf(archive([index, ...files, "temp/2"]))).toHaveLength(2001);
  }, 2000);
});

describe("a project file inside a zip", () => {
  const swb = packSwb({ "data/logic": bytes(LOGIC) });
  const sh = packSh({ "data/logic": bytes(LOGIC) });
  const script = { name: "tools/build.sh", content: "#!/bin/sh\necho Hello\n" };

  it("opens", () => {
    expect(pathsOf(archive([{ name: "Diary.swb", content: swb }]))).toEqual(["data/logic"]);
    expect(pathsOf(archive([{ name: "notes.txt" }, { name: "a/b.ZIP", content: swb }]))).toEqual([
      "data/logic",
    ]);
  });

  it("opens when it comes from Sketchub", () => {
    expect(pathsOf(archive([{ name: "Diary.sh", content: sh }]))).toEqual(["data/logic"]);
    expect(pathsOf(archive([{ name: "a/B.SH", content: sh }, script]))).toEqual(["data/logic"]);
    expect(pathsOf(archive([{ name: "Diary.sh-zip", content: swb }]))).toEqual(["data/logic"]);
  });

  it("opens when there are other archives and shell scripts next to it", () => {
    const pictures = { name: "pictures.zip", content: archive(["a.png"]) };
    for (const [name, content] of [
      ["Diary.swb", swb],
      ["Diary.sh", sh],
    ] as const) {
      const files = [pictures, { name, content }, script];
      expect(pathsOf(archive(files)), name).toEqual(["data/logic"]);
    }
    const locked = { ...script, hasPassword: true };
    expect(pathsOf(archive([locked, { name: "Diary.swb", content: swb }]))).toEqual(["data/logic"]);
  });

  // A backup holds more than an export.
  it("opens the .swb when there is also a .sh", () => {
    const backup = packSwb({ "data/logic": bytes(LOGIC), "local_libs/a/classes.jar": bytes("a") });
    const both = [
      { name: "Diary.sh", content: sh },
      { name: "Diary.swb", content: backup },
    ];
    expect(pathsOf(archive(both))).toEqual(["data/logic", "local_libs/a/classes.jar"]);
  });

  it("says when a password is in the way", () => {
    for (const name of ["Diary.swb", "Diary.sh", "Diary.zip"]) {
      const locked = archive([{ name, content: sh, hasPassword: true }]);
      expect(() => openArchive(locked)).toThrow(`The file ${name} is protected with a password.`);
    }
  });

  it("does not open when there are several, or when it is deeper inside", () => {
    const nothing = expect.objectContaining({ code: "not-a-project" });
    const two = [
      { name: "a.swb", content: swb },
      { name: "b.swb", content: swb },
    ];
    const twoExports = [
      { name: "a.sh", content: sh },
      { name: "b.sh", content: sh },
    ];
    expect(() => openArchive(archive(two))).toThrow(nothing);
    for (const files of [two, twoExports]) {
      expect(() => openArchive(archive(files))).toThrow(
        "This archive holds more than one project. Unpack it and open one of them.",
      );
    }
    const deeper = archive([{ name: "a.zip", content: archive([two[0]!]) }]);
    expect(() => openArchive(deeper)).toThrow(nothing);
  });
});

describe("a file that is not a project", () => {
  const messageOf = (data: Uint8Array): string => {
    try {
      openArchive(data);
    } catch (error) {
      return `${(error as { code: string }).code}: ${(error as Error).message}`;
    }
    return "It opened.";
  };

  it("is explained", () => {
    expect(messageOf(bytes("Buy soil and a new pot. ".repeat(10)))).toBe(
      "not-an-archive: This is not a Sketchware project. " +
        "Open a .swb file from Sketchware Pro or a .sh file from Sketchub.",
    );
    expect(messageOf(new Uint8Array())).toBe(
      "not-an-archive: This file is empty. " +
        "Download it again, or make a new backup of the project.",
    );
    expect(messageOf(bytes("\n<!DOCTYPE html><title>Notes</title>"))).toBe(
      "not-an-archive: This is a web page, not a Sketchware project. Open the project file itself.",
    );
    expect(messageOf(bytes("#!/bin/bash\necho Hello\n"))).toBe(
      "not-an-archive: This is a shell script, not a Sketchware project. " +
        "Only .sh files from Sketchub can be opened here.",
    );
    expect(
      messageOf(archive(["AndroidManifest.xml", "classes.dex", "res/a.xml", "res/A.xml"])),
    ).toBe(
      "not-a-project: This is an Android app (APK), not a Sketchware project. " +
        "Open a .swb file from Sketchware Pro or a .sh file from Sketchub.",
    );
    const nothing =
      "not-a-project: There is no Sketchware project inside this file. " +
      "Open a .swb file from Sketchware Pro or a .sh file from Sketchub.";
    expect(messageOf(archive(["holiday/beach.jpg", "data.txt"]))).toBe(nothing);
    expect(messageOf(archive([{ name: "build.sh", content: "#!/bin/sh\n" }]))).toBe(nothing);
    expect(messageOf(archive([]))).toBe(nothing);
    expect(messageOf(buildSwb({}).subarray(0, 500))).toBe(
      "damaged: This file is damaged and cannot be opened. " +
        "Download it again, or make a new backup of the project.",
    );
  });
});

describe("the limits", () => {
  const MB = 1024 * 1024;
  const openWith = (limits: Partial<OpenLimits>, files: ZipFileDescription[]) => () =>
    openArchive(buildZip(files), { ...DEFAULT_LIMITS, ...limits });
  const tooLarge = (message: string) => expect.objectContaining({ code: "too-large", message });

  it("stop a project file before anything in it is read", () => {
    const limits = { ...DEFAULT_LIMITS, maxArchiveSize: 2 * MB };
    expect(() => openArchive(new Uint8Array(2 * MB + 1), limits)).toThrow(
      tooLarge("This file is too large to be opened. The limit is 2 MB."),
    );
  });

  it("stop an archive whose files are too large together", () => {
    const files = ["project", "a", "b"].map((name) => ({ name, listedSize: 0.4 * MB }));
    expect(openWith({ maxArchiveSize: MB }, files)).toThrow(
      tooLarge(
        "The files in this archive are too large to be opened. " +
          "The limit for all of them together is 1 MB.",
      ),
    );
    expect(openWith({ maxArchiveSize: 2 * MB }, files)).not.toThrow();
  });

  it("stop a project with a file that is too large", () => {
    const files = (name: string, size: number) => [{ name: "project" }, { name, listedSize: size }];
    expect(openWith({}, files("resources/sounds/a.mp3", 64 * MB))).not.toThrow();
    expect(openWith({}, files("resources/sounds/a.mp3", 64 * MB + 1))).toThrow(
      tooLarge(
        "This project cannot be opened, because resources/sounds/a.mp3 is too large. " +
          "The limit for this file is 64 MB.",
      ),
    );
    expect(openWith({}, files("data/logic", 16 * MB))).not.toThrow();
    expect(openWith({}, files("data/logic", 100 * MB))).toThrow(
      tooLarge(
        "This project cannot be opened, because data/logic is too large. " +
          "The limit for this file is 16 MB.",
      ),
    );
  });
});
