import { useMemo, useState, type ReactNode } from "react";

import { markDirectionLetters } from "../../core/text/direction";
import type { ResourceEntry } from "../../core/types";
import { useViewer } from "../state/context";
import { fileKind, formatSize } from "../state/files";
import { IconButton, Sheet } from "../ui/controls";
import { useIsNear } from "../ui/hooks";
import { saveProjectFile } from "./save-project-file";
import { ScrollBox } from "./ScrollBox";
import { SoundPlayer } from "./SoundPlayer";

/** The pictures of a project. */
export function ImagesPage() {
  const { project } = useViewer();
  const { images } = project.resources;
  const [open, setOpen] = useState<ResourceEntry | null>(null);
  if (images.length === 0) return <Empty>This project has no images.</Empty>;

  return (
    <ScrollBox className="swb-page" label="Images">
      <ul className="swb-images">
        {images.map((image, index) => (
          <li key={index}>
            <button type="button" className="swb-image" onClick={() => setOpen(image)}>
              <Picture image={image} />
              <span>{markDirectionLetters(image.name)}</span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <Sheet title={markDirectionLetters(open.name)} onClose={() => setOpen(null)}>
          <LargeImage image={open} />
        </Sheet>
      )}
    </ScrollBox>
  );
}

/** A small picture. It is only unpacked when it comes close to the visible area. */
function Picture({ image }: { image: ResourceEntry }) {
  const { assets } = useViewer();
  const [box, isNear] = useIsNear<HTMLSpanElement>("400px");
  const url = isNear ? assets.imageUrl(image.name) : null;
  return (
    <span className="swb-image-box" ref={box}>
      {url && <img src={url} alt="" />}
      {isNear && !url && <span className="swb-note">{missingText(image)}</span>}
    </span>
  );
}

function LargeImage({ image }: { image: ResourceEntry }) {
  const { project, assets } = useViewer();
  const [size, setSize] = useState<string | null>(null);
  const url = assets.imageUrl(image.name);
  const bytes = image.path === null ? undefined : project.files.size(image.path);

  return (
    <div className="swb-large-image">
      <div className="swb-image-box">
        {url ? (
          <img
            src={url}
            alt={markDirectionLetters(image.name)}
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
              setSize(`${naturalWidth} by ${naturalHeight} pixels`)
            }
          />
        ) : (
          <span className="swb-note">{missingText(image)}</span>
        )}
      </div>
      <p className="swb-note">
        {[markDirectionLetters(image.fileName), size, bytes !== undefined && formatSize(bytes)]
          .filter(Boolean)
          .join(", ")}
      </p>
    </div>
  );
}

function missingText(image: ResourceEntry): string {
  return image.path === null
    ? "The file is not in the project."
    : "The browser cannot show this picture.";
}

/** The sounds of a project, each with a player. */
export function SoundsPage() {
  const { project } = useViewer();
  const { sounds } = project.resources;
  if (sounds.length === 0) return <Empty>This project has no sounds.</Empty>;
  return (
    <ScrollBox className="swb-page" label="Sounds">
      <ul className="swb-entries">
        {sounds.map((sound, index) => (
          <Entry key={index} entry={sound}>
            <Sound sound={sound} />
          </Entry>
        ))}
      </ul>
    </ScrollBox>
  );
}

function Sound({ sound: { name, path } }: { sound: ResourceEntry }) {
  const { project, assets } = useViewer();
  const url = path === null ? null : assets.fileUrl(path);
  const isPicture = useMemo(
    () =>
      path !== null && url !== null && fileKind(path, () => project.files.bytes(path)) === "image",
    [project, path, url],
  );
  if (path === null) return <p className="swb-note">The file is not in the project.</p>;
  if (url === null) return <p className="swb-note">This file is damaged and cannot be read.</p>;
  if (!isPicture) return <SoundPlayer url={url} name={name} />;
  return (
    <>
      <p className="swb-note">This file is a GIF picture and not a sound.</p>
      <div className="swb-image-box">
        <img src={url} alt={markDirectionLetters(name)} />
      </div>
    </>
  );
}

/** The fonts of a project, each with its letters. */
export function FontsPage() {
  const { project, assets } = useViewer();
  const { fonts } = project.resources;
  if (fonts.length === 0) return <Empty>This project has no fonts.</Empty>;
  return (
    <ScrollBox className="swb-page" label="Fonts">
      <ul className="swb-entries">
        {fonts.map((font, index) => {
          const state = assets.fontState(font.name);
          const fontFamily = assets.fontFamily(font.name) ?? undefined;
          return (
            <Entry key={index} entry={font}>
              {state !== "failed" ? (
                <p className="swb-font-sample" style={{ fontFamily }} data-state={state}>
                  ABCDEFGHIJKLMNOPQRSTUVWXYZ
                  <br />
                  abcdefghijklmnopqrstuvwxyz
                  <br />
                  0123456789 !?&amp;@#%
                </p>
              ) : (
                <p className="swb-note">
                  {font.path === null
                    ? "The file is not in the project."
                    : "The browser cannot show this font."}
                </p>
              )}
            </Entry>
          );
        })}
      </ul>
    </ScrollBox>
  );
}

function Entry({ entry, children }: { entry: ResourceEntry; children: ReactNode }) {
  const { project, showNotice } = useViewer();
  const { name, fileName, path } = entry;
  const size = path === null ? undefined : project.files.size(path);
  return (
    <li>
      <div className="swb-entry-head">
        <h3>{markDirectionLetters(name)}</h3>
        <span className="swb-note">
          {[markDirectionLetters(fileName), size !== undefined && formatSize(size)]
            .filter(Boolean)
            .join(", ")}
        </span>
        {path !== null && (
          <IconButton
            icon="download"
            label={`Download ${markDirectionLetters(fileName)}`}
            onClick={() => saveProjectFile(project, path, fileName, showNotice)}
          />
        )}
      </div>
      {children}
    </li>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="swb-empty">{children}</p>;
}
