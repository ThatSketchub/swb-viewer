import { useEffect, useRef, useState } from "react";

/** Takes a file that is dropped anywhere on the page. Returns whether one is being dragged. */
export function useFileDrop(onFile: (file: File) => void, isActive: boolean): boolean {
  const [isDragging, setIsDragging] = useState(false);
  const latestOnFile = useRef(onFile);
  useEffect(() => {
    latestOnFile.current = onFile;
  });

  useEffect(() => {
    if (!isActive) return;
    // Moving between two elements ends in one and starts in the other, so the two are counted.
    let depth = 0;
    const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    const enter = (event: DragEvent) => {
      if (!hasFile(event)) return;
      // A drop only counts where the last "dragenter" or "dragover" was accepted.
      event.preventDefault();
      depth++;
      setIsDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!hasFile(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setIsDragging(false);
    };
    const over = (event: DragEvent) => {
      if (hasFile(event)) event.preventDefault();
    };
    const drop = (event: DragEvent) => {
      if (!hasFile(event)) return;
      event.preventDefault();
      depth = 0;
      setIsDragging(false);
      const file = pickProject([...(event.dataTransfer?.files ?? [])]);
      if (file) latestOnFile.current(file);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [isActive]);

  return isDragging;
}

/** The project among several files, or else the first of them. A .sh can also be a shell script. */
function pickProject(files: readonly File[]): File | undefined {
  const withEnding = (ending: RegExp) => files.find((file) => ending.test(file.name));
  return withEnding(/\.swb$/i) ?? withEnding(/\.sh(?:-zip)?$/i) ?? files[0];
}
