import { useEffect, useRef, useState } from "react";
import { loadSwb, SwbError, type SwbProject } from "swb-viewer";

/**
 * Reads a file that is dropped on an open project, before anything is replaced. So the project
 * stays open when the file is not a project. Returns why the last file was refused.
 */
export function useDroppedFile(
  opened: unknown,
  onProject: (file: File, project: SwbProject) => void,
) {
  const [refusal, setRefusal] = useState<{ opened: unknown; message: string } | null>(null);
  const latestOpened = useRef(opened);
  useEffect(() => {
    latestOpened.current = opened;
  });
  const latestFile = useRef<File | null>(null);

  const readFile = async (file: File) => {
    latestFile.current = file;
    setRefusal(null);
    // Another file was dropped, or the project was closed while this file was read.
    const isLate = () => latestFile.current !== file || latestOpened.current !== opened;
    try {
      const project = await loadSwb(file);
      if (!isLate()) onProject(file, project);
    } catch (error) {
      if (!isLate()) setRefusal({ opened, message: messageOf(error) });
    }
  };

  return {
    readFile,
    refusal: refusal && refusal.opened === opened ? refusal.message : null,
    dismissRefusal: () => setRefusal(null),
  };
}

function messageOf(error: unknown): string {
  return error instanceof SwbError
    ? error.message
    : "The browser could not read this file. Choose it again.";
}
