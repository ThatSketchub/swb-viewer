/** The XML files that every app gets, as they are after the commands of the author have changed them. */
import { runCommands } from "../../codegen/apply-commands";
import type { CodeCommand } from "../../codegen/command-comments";
import { collectAppFacts } from "../../codegen/facts";
import { readCommands } from "../../codegen/xml/commands";
import { generateManifest } from "../../codegen/xml/manifest";
import { colorsToXml, stringsToXml, stylesToXml } from "../../codegen/xml/values";
import type { SwbProject } from "../../types";
import { parseXml, type XmlElement } from "./xml";

/** The finished files that say how an app looks. */
export interface GeneratedFiles {
  /** `colors.xml`, `strings.xml` and `styles.xml`, without the files that are damaged. */
  values: XmlElement[];
  manifest: XmlElement | null;
}

/** Makes the files again each time, so ask for them only once for a project. */
export function readGeneratedFiles(project: SwbProject): GeneratedFiles {
  const facts = collectAppFacts(project);
  const commands: CodeCommand[] = attempt(() => readCommands(project, facts)) ?? [];
  const read = (path: string, generate: () => string) =>
    attempt(() => {
      const text = generate();
      return parseXml(runCommands({ path, language: "xml", text, spans: [] }, commands).text);
    });
  return {
    values: [
      read("colors.xml", () => colorsToXml(project)),
      read("strings.xml", () => stringsToXml(project)),
      read("styles.xml", () => stylesToXml(project, facts)),
    ].filter((file) => file !== null),
    manifest: read("AndroidManifest.xml", () => generateManifest(project, facts).text),
  };
}

/** One damaged part of a project should not hide the others. */
function attempt<Result>(action: () => Result): Result | null {
  try {
    return action();
  } catch {
    return null;
  }
}
