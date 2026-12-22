import { projectToMarkdown } from "../../core/codegen";
import type { SwbProject } from "../../core/types";
import { safeFileName, saveFile } from "../state/files";
import { sourceFiles } from "../state/generated";
import { zipText } from "../state/zip";
import { MenuButton } from "../ui/controls";
import { copyText } from "../ui/copy";

interface CodeMenuProps {
  project: SwbProject;
  showNotice(text: string): void;
}

/** What to do when the code of the whole app cannot be made. A single screen often still works. */
const OTHER_WAY = "You can copy the code of each screen in its tab Code.";

/** The menu that saves or copies the code of the whole app. */
export function CodeMenu({ project, showNotice }: CodeMenuProps) {
  const { appName, projectName } = project.info;
  const fileName = safeFileName(appName || projectName);

  const saveZip = () => {
    try {
      const { bytes, leftOut } = zipText(sourceFiles(project));
      saveFile(`${fileName}.zip`, bytes, "application/zip");
      if (leftOut > 0) showNotice("Files with a name that is too long are not in the ZIP file.");
    } catch {
      showNotice(`The ZIP file could not be made. ${OTHER_WAY}`);
    }
  };
  const saveMarkdown = () => {
    try {
      saveFile(`${fileName}.md`, projectToMarkdown(project), "text/markdown");
    } catch {
      showNotice(`The Markdown file could not be made. ${OTHER_WAY}`);
    }
  };
  const copyAll = async () => {
    let code: string;
    try {
      code = projectToMarkdown(project);
    } catch {
      showNotice(`The code could not be made. ${OTHER_WAY}`);
      return;
    }
    const isCopied = await copyText(code);
    showNotice(
      isCopied ? "The code was copied." : "The code could not be copied. Download it as a file.",
    );
  };

  return (
    <MenuButton
      label="Get the code"
      icon="download"
      items={[
        {
          label: "Download as a ZIP file",
          hint: "The ZIP file has the Java and XML files in the folders of an Android project.",
          icon: "folder",
          onSelect: saveZip,
        },
        {
          label: "Download as one Markdown file",
          hint: "The file has all the code as one text that AI tools can read.",
          icon: "file",
          onSelect: saveMarkdown,
        },
        {
          label: "Copy all code",
          hint: "Copies the same text.",
          icon: "copy",
          onSelect: () => void copyAll(),
        },
      ]}
    />
  );
}
