/** Animations. The viewer does not play them, it only keeps their room. */
import type { ProjectFiles } from "../../types";
import type { Size, Widget, WidgetInput } from "../widget";
import { attribute } from "./attributes";
import { drawChosenBackground } from "./background";
import { areaInside, NO_SIZE, paddingOf, sizeAround } from "./box";
import { drawPlaceholder } from "./placeholder";

/** Animations from "Lottie". Only the first letters of a file are read, to find its size. */
export const lottieView: Widget = {
  measure: (input, width, height) =>
    sizeAround(input, animationSize(input), paddingOf(input), width, height),
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    return [
      ...drawChosenBackground(input, width, height),
      ...drawPlaceholder(input.context, area, "motion", animationName(input) ?? ""),
    ];
  },
};

function animationName(input: WidgetInput): string | null {
  const name = attribute(input, "app:lottie_fileName", "app:lottie_rawRes");
  return name && name.slice(name.lastIndexOf("/") + 1);
}

function animationSize(input: WidgetInput): Size {
  const name = animationName(input);
  if (!name) return NO_SIZE;
  const { files } = input.context.project;
  const paths = [`data/files/assets/${name}`, `data/files/resource/raw/${name}.json`];
  const path = paths.find((candidate) => files.has(candidate));
  return path ? readAnimationSize(files, path) : NO_SIZE;
}

const HEAD_LENGTH = 2_000;

function readAnimationSize(files: ProjectFiles, path: string): Size {
  let head: string;
  try {
    head = new TextDecoder().decode(files.bytes(path).subarray(0, HEAD_LENGTH));
  } catch {
    return NO_SIZE;
  }
  const side = (key: string) => {
    const number = new RegExp(`"${key}"\\s{0,4}:\\s{0,4}(\\d{1,5})`).exec(head)?.[1];
    return Number(number ?? 0);
  };
  return { width: side("w"), height: side("h") };
}
