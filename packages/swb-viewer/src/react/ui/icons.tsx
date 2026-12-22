/** The icons of the viewer: lines on a grid of 20 by 20. */

const PATHS = {
  menu: "M3 5h14M3 10h14M3 15h14",
  close: "M5 5l10 10M15 5L5 15",
  check: "M4 10.5l4 4 8-9",
  plus: "M10 4v12M4 10h12",
  minus: "M4 10h12",
  search: "M8.5 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11zM12.5 12.5L17 17",
  copy: "M7 7h9v10H7zM13 7V3H4v10h3",
  download: "M10 3v9M6 8.5l4 4 4-4M4 16.5h12",
  chevronDown: "M5 8l5 5 5-5",
  chevronRight: "M8 5l5 5-5 5",
  back: "M12 5l-5 5 5 5",
  warning: "M10 3l8 14H2zM10 8v4M10 14.4v.2",
  outline: "M3 3h3M8.5 3h3M14 3h3v3M17 8.5v3M17 14v3h-3M11.5 17h-3M6 17H3v-3M3 11.5v-3M3 6V3",
  phone: "M6 2h8v16H6zM9 15.5h2",
  customView: "M3 4h14v12H3zM3 8h14M7 8v8",
  drawer: "M4 2.5h12v15H4zM10 2.5v15M6 6h2M6 9h2M6 12h2",
  image: "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4M13.2 7.6h.1",
  sound: "M3 8v4h3l4 3.5v-11L6 8zM13 7.5a4 4 0 0 1 0 5M15.3 5a7.5 7.5 0 0 1 0 10",
  font: "M4 16L9.2 4h1.6L16 16M6 12h8",
  details: "M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM10 9v5M10 6v.2",
  file: "M5 2h7l3 3v13H5zM12 2v3h3",
  folder: "M2.5 5h5l2 2h8v9h-15z",
  code: "M7 6l-4 4 4 4M13 6l4 4-4 4",
  blocks: "M3 4h3l1.5 2h3L12 4h5v5h-5l-1.5 2h-3L6 9H3zM3 9v7h3l1.5 2h3l1.5-2h2V9",
  layers: "M10 3l7 4-7 4-7-4zM3 11l7 4 7-4",
  layoutVertical: "M3 3h14v14H3zM5.5 6.5h9M5.5 10h9M5.5 13.5h9",
  layoutHorizontal: "M3 3h14v14H3zM6.5 5.5v9M10 5.5v9M13.5 5.5v9",
  layoutFree: "M3 3h14v14H3zM6 6h4v3H6zM10 11h4v3h-4z",
  scroll: "M5 3h10v14H5zM10 6v8M8 8l2-2 2 2M8 12l2 2 2-2",
  text: "M4 6V4h12v2M10 4v12M7.5 16h5",
  button: "M2.5 6h15v8h-15zM7 10h6",
  input: "M2.5 5h15v10h-15zM6 7.5v5",
  toggle: "M7 6h6a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8zM13 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  checkbox: "M4 4h12v12H4zM7 10l2.2 2.2L13.5 8",
  slider: "M2.5 10h6M13 10h4.5M10.7 12.3a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  list: "M3 5h2M3 10h2M3 15h2M8 5h9M8 10h9M8 15h9",
  progress: "M10 3a7 7 0 1 1-7 7",
  web: "M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM2.5 10h15M10 2.5c-5 5-5 10 0 15M10 2.5c5 5 5 10 0 15",
  box: "M3 4h14v12H3z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="swb-icon"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinejoin="bevel"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
