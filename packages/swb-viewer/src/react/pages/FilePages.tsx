import { useMemo, useState, type ReactNode } from "react";

import { markDirectionLetters } from "../../core/text/direction";
import { CodeView } from "../code/CodeView";
import { useViewer } from "../state/context";
import { fileKind, formatSize, languageOf } from "../state/files";
import { sourceFiles } from "../state/generated";
import { CopyButton, IconButton } from "../ui/controls";
import { BreakableName } from "../ui/BreakableName";
import { Icon } from "../ui/icons";
import { buildTree, type Folder } from "./file-tree";
import { saveProjectFile } from "./save-project-file";
import { ScrollBox } from "./ScrollBox";
import { SoundPlayer } from "./SoundPlayer";
import { useCurrentRow } from "./use-current-row";

/** The code of the whole app, as files of an Android project. */
export function SourcePage() {
  const { project, view } = useViewer();
  const files = useMemo(() => sourceFiles(project), [project]);
  const paths = useMemo(() => files.map((file) => file.path), [files]);
  const file = files.find((candidate) => candidate.path === view.file);
  return (
    <FileBrowser page="source" paths={paths} current={file?.path ?? null}>
      {file && (
        <>
          <FileHead path={file.path}>
            <CopyButton text={file.text} what="this file" />
          </FileHead>
          <CodeView
            key={file.path}
            code={file.text}
            language={file.language}
            label={markDirectionLetters(file.path)}
          />
        </>
      )}
    </FileBrowser>
  );
}

/** What the project file holds, decrypted. */
export function FilesPage() {
  const { project, view } = useViewer();
  const paths = useMemo(() => project.files.list().map((entry) => entry.path), [project]);
  const current = view.file !== undefined && project.files.has(view.file) ? view.file : null;
  return (
    <FileBrowser page="files" paths={paths} current={current}>
      {current !== null && <ProjectFile key={current} path={current} />}
    </FileBrowser>
  );
}

interface FileBrowserProps {
  page: "source" | "files";
  paths: readonly string[];
  current: string | null;
  children: ReactNode;
}

function FileBrowser({ page, paths, current, children }: FileBrowserProps) {
  const { size, setView } = useViewer();
  const tree = useMemo(() => buildTree(paths), [paths]);
  if (paths.length === 0) return <p className="swb-empty">There are no files.</p>;

  // A small screen shows the list or the file, and a button in the file goes back to the list.
  const isCompact = size === "compact";
  return (
    <div className="swb-files">
      {(!isCompact || current === null) && (
        <FileList folder={tree} current={current} onOpen={(file) => setView({ page, file })} />
      )}
      {(!isCompact || current !== null) && (
        <div className="swb-file">
          {current === null ? <p className="swb-empty">Select a file to read it.</p> : children}
        </div>
      )}
    </div>
  );
}

/** Folders with more files than this start closed. */
const OPEN_UP_TO = 40;

interface FolderContentProps {
  folder: Folder;
  current: string | null;
  onOpen(path: string): void;
}

function FileList(props: FolderContentProps) {
  const list = useCurrentRow<HTMLDivElement>(props.current);
  return (
    <div className="swb-side swb-file-list" data-place="left" ref={list}>
      <FolderContent {...props} />
    </div>
  );
}

function FolderContent({ folder, current, onOpen }: FolderContentProps) {
  return (
    <ul>
      {folder.folders.map((child) => (
        <FolderEntry key={child.path} folder={child} current={current} onOpen={onOpen} />
      ))}
      {folder.files.map((file) => (
        <FileEntry
          key={file.path}
          name={file.name}
          isCurrent={file.path === current}
          onOpen={() => onOpen(file.path)}
        />
      ))}
    </ul>
  );
}

function FileEntry(props: { name: string; isCurrent: boolean; onOpen(): void }) {
  const { name, isCurrent, onOpen } = props;
  return (
    <li>
      <button
        type="button"
        className="swb-row"
        aria-current={isCurrent ? "true" : undefined}
        onClick={onOpen}
      >
        <Icon name="file" size={18} />
        <span className="swb-row-label">{markDirectionLetters(name)}</span>
      </button>
    </li>
  );
}

function FolderEntry({ folder, current, onOpen }: FolderContentProps) {
  const [isOpen, setIsOpen] = useState(
    () =>
      folder.files.length + folder.folders.length <= OPEN_UP_TO ||
      (current?.startsWith(`${folder.path}/`) ?? false),
  );
  return (
    <li>
      <button
        type="button"
        className="swb-row"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Icon name={isOpen ? "chevronDown" : "chevronRight"} size={16} />
        <span className="swb-row-label">{markDirectionLetters(folder.name)}</span>
      </button>
      {isOpen && <FolderContent folder={folder} current={current} onOpen={onOpen} />}
    </li>
  );
}

interface FileHeadProps {
  path: string;
  /** How large the file is. */
  size?: string;
  /** The buttons for the file. */
  children: ReactNode;
}

function FileHead({ path, size: fileSize, children }: FileHeadProps) {
  const { size, view, setView } = useViewer();
  return (
    <div className="swb-panel-head">
      {size === "compact" && (
        <IconButton
          icon="back"
          label="Go back to the list of files"
          onClick={() => setView({ page: view.page })}
        />
      )}
      <div className="swb-file-title">
        <h3 title={markDirectionLetters(path)}>
          <BreakableName name={markDirectionLetters(nameOfFile(path))} />
        </h3>
        {fileSize && <span className="swb-note">{fileSize}</span>}
      </div>
      {children}
    </div>
  );
}

function nameOfFile(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** Text over this size is only offered as a download, because the page would stop answering. */
const LARGEST_TEXT = 8_000_000;

function ProjectFile({ path }: { path: string }) {
  const { project, assets, showNotice } = useViewer();
  const size = project.files.size(path) ?? 0;
  const name = nameOfFile(path);
  const shownName = markDirectionLetters(name);
  const content = useMemo(() => {
    try {
      const kind = fileKind(path, () => project.files.bytes(path));
      if (kind !== "text") return { kind };
      return size > LARGEST_TEXT ? { kind: "large" } : { kind, text: project.files.text(path) };
    } catch (error) {
      return { kind: "damaged", reason: error instanceof Error ? error.message : "" };
    }
  }, [project, path, size]);

  const text = "text" in content ? (content.text as string) : null;
  const url = content.kind === "image" || content.kind === "sound" ? assets.fileUrl(path) : null;
  return (
    <>
      <FileHead path={path} size={formatSize(size)}>
        {text !== null && <CopyButton text={text} what="this file" />}
        {content.kind !== "damaged" && (
          <IconButton
            icon="download"
            label={`Download ${shownName}`}
            onClick={() => saveProjectFile(project, path, name, showNotice)}
          />
        )}
      </FileHead>
      {text !== null ? (
        <CodeView
          code={text}
          language={languageOf(path, text)}
          label={markDirectionLetters(path)}
        />
      ) : content.kind === "image" && url ? (
        <div className="swb-image-box" data-size="page">
          <img src={url} alt={shownName} />
        </div>
      ) : content.kind === "sound" && url ? (
        <ScrollBox className="swb-page" label={shownName}>
          <SoundPlayer url={url} name={name} />
        </ScrollBox>
      ) : (
        <p className="swb-empty">
          {"reason" in content ? content.reason : messageFor(content.kind)}
        </p>
      )}
    </>
  );
}

function messageFor(kind: string): string {
  return kind === "large"
    ? "This file is too large to be shown here. You can download it."
    : "There is no preview for this kind of file. You can download it.";
}
