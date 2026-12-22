/** Turns a list of paths into folders, as a file manager shows them. */

export interface Folder {
  /** The name, or several names when there is nothing else on the way: `src/main/java`. */
  name: string;
  path: string;
  folders: Folder[];
  files: { name: string; path: string }[];
}

export function buildTree(paths: readonly string[]): Folder {
  const root: Folder = { name: "", path: "", folders: [], files: [] };
  const known = new Map<string, Folder>([["", root]]);
  const folderAt = (path: string): Folder => {
    const found = known.get(path);
    if (found) return found;
    const slash = path.lastIndexOf("/");
    const folder: Folder = { name: path.slice(slash + 1), path, folders: [], files: [] };
    folderAt(slash < 0 ? "" : path.slice(0, slash)).folders.push(folder);
    known.set(path, folder);
    return folder;
  };
  for (const path of paths) {
    const slash = path.lastIndexOf("/");
    folderAt(slash < 0 ? "" : path.slice(0, slash)).files.push({
      name: path.slice(slash + 1),
      path,
    });
  }
  return tidy(root);
}

/** Sorts by name, and joins a folder with the only thing in it when that is a folder too. */
function tidy(folder: Folder): Folder {
  const folders = folder.folders.map(tidy).map((child) => {
    const [only] = child.folders;
    return only && child.folders.length === 1 && child.files.length === 0
      ? { ...only, name: `${child.name}/${only.name}` }
      : child;
  });
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "en", { numeric: true });
  return { ...folder, folders: folders.sort(byName), files: [...folder.files].sort(byName) };
}
