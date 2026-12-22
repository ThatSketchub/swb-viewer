import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  activityEvent,
  block,
  moreBlock,
  onCreate,
  otherBlock,
  within,
  type BlockDescription,
  type BlockValue,
  type SwbDescription,
} from "../../../../test/support/build-swb";
import { collectAppFacts } from "../facts";
import type { CodeCommand } from "../command-comments";
import { readCommands } from "./commands";

/** The block for a change in an XML file. */
function command(values: BlockValue[], inside: BlockDescription[] = []): BlockDescription {
  const spec =
    "XML Command Block: reference %s distance %d frontend %d backend %d command %m.Command xml name %s.inputOnly";
  return within(otherBlock({ opCode: "CommandBlockXML", type: "c", spec }, ...values), inside);
}

function commandsOf(description: SwbDescription): CodeCommand[] {
  const project = buildProject(description);
  return readCommands(project, collectAppFacts(project));
}

const code = (text: string) => block("addSourceDirectly", text);

describe("commands in blocks", () => {
  it("are read with the text of the blocks inside", () => {
    const blocks = [
      command(["android:id", 2, "", 1, "add", "main.xml"], [code("a"), code(""), code("b")]),
    ];
    expect(commandsOf({ logic: { "MainActivity.java": { scripts: [onCreate(blocks)] } } })).toEqual(
      [
        {
          fileName: "main.xml",
          action: "add",
          reference: "android:id",
          distance: 2,
          after: 0,
          before: 1,
          text: "a\nb",
        },
      ],
    );
  });

  it("are read in the order of the generated class", () => {
    const named = (name: string) => command([name, "", "", "", "insert", "main.xml"], [code("")]);
    const commands = commandsOf({
      screens: [{ name: "main" }, { name: "other" }],
      logic: {
        "OtherActivity.java": { scripts: [onCreate([named("last")])] },
        "MainActivity.java": {
          moreBlocks: [moreBlock("change", [named("more block")])],
          scripts: [
            activityEvent("onBackPressed", [named("event")]),
            onCreate([
              within(block("ifElse", block("true")), [named("then")], [named("else")]),
              named("next"),
            ]),
          ],
        },
      },
    });
    expect(commands.map(({ reference }) => reference)).toEqual([
      "then",
      "else",
      "next",
      "event",
      "more block",
      "last",
    ]);
  });

  it("can have a line break and a tab in their reference", () => {
    const [found] = commandsOf({
      logic: {
        "MainActivity.java": {
          scripts: [onCreate([command(["a\\n\\tb\\c", "", "", "", "add", "main.xml"])])],
        },
      },
    });
    expect(found).toMatchObject({ reference: "a\n\tb\\c", text: " " });
  });

  it("keep the line ends of a reference that was copied from generated XML", () => {
    const blocks = [command(["<View\r\n\tid", "", "", "", "add", "main.xml"], [code("a\r\nb")])];
    const [found] = commandsOf({ logic: { "MainActivity.java": { scripts: [onCreate(blocks)] } } });
    expect(found).toMatchObject({ reference: "<View\r\n\tid", text: "a\r\nb" });
  });

  it("can come from a block that the author made", () => {
    const template = [
      "/*-JX4UA2y_f1OckjjvxWI.bQwRei-sLEsBmds7ArsRfi0xSFEP3Php97kjdMCs5ed",
      '>["import java.util.*;"]',
      ">0",
      ">0",
      ">0",
      ">add",
      "import java.io.File;",
      "BpWI8U4flOpx8Ke66QTlZYBA_NEusQ7BN-D0wvZs7ArsRfi0.EP3Php97kjdMCs*/",
      "/*AXAVajPNTpbJjsz-NGVTp08YDzfI-04kA7ZsuCl4GHqTQQiuWL45sV6Vf4gwK",
      '>["</application>"]',
      ">0",
      ">0",
      ">0",
      ">insert",
      ">AndroidManifest.xml",
      "<service",
      "\tandroid:name=%1$s />",
      "Ui5_PNTJb21WO6OuGwQ3psk3su1LIvyXo_OAol-kVQBC5jtN_DcPLaRCJ0yXp*/",
    ];
    const spec = "add the service %s";
    const addService = otherBlock({ opCode: "addService", type: " ", spec }, ".Rain");
    const commands = commandsOf({
      customBlocks: [{ name: "addService", type: " ", spec, code: template.join("\n") }],
      logic: { "MainActivity.java": { scripts: [onCreate([addService])] } },
    });
    expect(commands).toEqual([
      {
        fileName: "AndroidManifest.xml",
        action: "insert",
        reference: "</application>",
        distance: 0,
        before: 0,
        after: 0,
        text: '<service\n\tandroid:name=".Rain" />',
      },
    ]);
  });

  it("can have a value block as their reference", () => {
    const referenceFor = (typed: string) => {
      const value = otherBlock({ opCode: "asdString", type: "s", spec: "%s.inputOnly" }, typed);
      const scripts = [onCreate([command([value, "", "", "", "add", "main.xml"])])];
      return commandsOf({ logic: { "MainActivity.java": { scripts } } })[0]?.reference;
    };
    expect(referenceFor('"<View\\tid=\\"1\\""')).toBe('<View\tid="1"');
    expect(referenceFor("<View")).toBe("<View");
    expect(referenceFor("android:id")).toBeUndefined();
  });

  it("are all switched off when one in the class is damaged", () => {
    const good = command(["a", "", "", "", "add", "main.xml"]);
    const damaged = [
      command(["a", "1.5", "", "", "add", "main.xml"]),
      command([block("trim", "a"), "", "", "", "add", "main.xml"]),
    ];
    for (const bad of damaged) {
      const scripts = [onCreate([good, bad])];
      expect(commandsOf({ logic: { "MainActivity.java": { scripts } } })).toEqual([]);
    }
  });

  it("do not count when the author wrote the class", () => {
    const scripts = [onCreate([command(["a", "", "", "", "add", "main.xml"])])];
    const files = { "data/files/java/MainActivity.java": "class MainActivity {}" };
    expect(commandsOf({ logic: { "MainActivity.java": { scripts } }, files })).toEqual([]);
  });
});

describe("the list of commands", () => {
  const list = [
    {
      command: "replace",
      reference: "android:theme",
      distance: 1,
      before: 0,
      after: 2,
      input: '>AndroidManifest.xml\n\nandroid:theme="@style/Leaf"\n',
    },
    { command: "add", reference: 7, input: ">main.xml\na" },
    { command: "add", reference: "a" },
    "add",
  ];
  const files = { "data/command": JSON.stringify(list) };
  const scripts = [onCreate([command(["a", "", "", "", "add", "main.xml"])])];
  const logic = { "MainActivity.java": { scripts } };

  it("takes the place of the blocks when the project uses it", () => {
    expect(commandsOf({ settings: { xml_command: "true" }, files, logic })).toEqual([
      {
        fileName: "AndroidManifest.xml",
        action: "replace",
        reference: "android:theme",
        distance: 1,
        before: 0,
        after: 2,
        text: 'android:theme="@style/Leaf"',
      },
    ]);
  });

  it("does not count when the project does not use it", () => {
    expect(commandsOf({ files, logic }).map(({ fileName }) => fileName)).toEqual(["main.xml"]);
  });

  it("is empty when the file is damaged", () => {
    const settings = { xml_command: "true" };
    expect(commandsOf({ settings, files: { "data/command": "[{" }, logic })).toEqual([]);
    expect(commandsOf({ settings, files: { "data/command": "{}" }, logic })).toEqual([]);
  });
});
