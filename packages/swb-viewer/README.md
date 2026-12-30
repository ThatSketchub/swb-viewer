# swb-viewer

Shows project files of [Sketchware Pro](https://github.com/Sketchware-Pro/Sketchware-Pro) (`.swb`) and
of Sketchub (`.sh`) in the browser: the screens, the blocks, and the Java and XML code that they make.
It needs no server of its own.

## Install

The package is not on npm yet. Build it in a copy of the repository:

```sh
npm install
npm pack --workspace swb-viewer
```

This makes the file `swb-viewer-0.1.0.tgz`. Install it in your project:

```sh
npm install path/to/swb-viewer-0.1.0.tgz
```

The viewer also needs `react` and `react-dom`, version 18 or newer. Install them if your project does
not have them yet. `swb-viewer/core` and `swb-viewer/standalone` work without them.

## React

```tsx
import { SwbViewer } from "swb-viewer";
import "swb-viewer/style.css";

export function Project() {
  return (
    <div style={{ height: "80vh" }}>
      <SwbViewer source="https://example.com/app.swb" />
    </div>
  );
}
```

The viewer fills the element around it, so that element needs a height. Give it at least 360 pixels,
because the viewer is never lower than that. The viewer adapts to its own width, not to the width of the
window.

| Property               | What it does                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `source`               | A link, a `File` or `Blob`, bytes, or a project that `openSwb` returned.                             |
| `theme`                | `"light"`, `"dark"` or `"system"`. `"system"` is used when you leave it out.                         |
| `defaultView`          | What is open at the start, for example `{ page: "screen", screen: "main", tab: "blocks" }`.          |
| `view`, `onViewChange` | Use both to keep the open page yourself, for example in the address.                                 |
| `onLoad`               | Called with the project when it is open.                                                             |
| `onError`              | Called with a `SwbError` when it cannot be opened. The viewer also shows the message.                |
| `actions`              | Your own buttons for the end of the header. They also show while a project loads and after an error. |
| `className`, `style`   | For the outermost element.                                                                           |

`formatView` and `parseView` turn a view into a short text and back, such as `screen/main/blocks`.
`fitView(project, view)` tells what the viewer opens when the project does not have that screen or tab.

### The source

- It can be a `.swb` file from Sketchware Pro, a `.sh` file from Sketchub, a `.sh-zip` file from SH
  Recovery, or a ZIP file with one of them in it. The viewer looks at what is inside, so the file can
  have any name, and a link needs no ending. A shell script gets a message that says what it is.
- The browser downloads a link itself. A link to another website only works when the server of the file
  sends the header `Access-Control-Allow-Origin`.
- Links are loaded without cookies. For a file behind a sign-in, load it yourself and pass the `Blob`.
- The viewer opens the project again when `source` changes. Keep the same `Blob` or the same bytes from
  one render to the next, for example with `useState`. If every render makes a new one, the viewer
  starts again each time.
- A project cannot be sent from a web worker to the page, because it holds functions. Send the bytes.

### Colors

Change the colors with CSS. The dark theme has colors of its own:

```css
.swb-viewer {
  --swb-accent: #7a3cff;
  --swb-on-accent: #fff;
}

.swb-viewer[data-theme="dark"] {
  --swb-accent: #c9b0ff;
  --swb-on-accent: #2a0a6b;
}
```

| Color                                                                        | Where it is used                                       |
| ---------------------------------------------------------------------------- | ------------------------------------------------------ |
| `--swb-paper`, `--swb-well`                                                  | The background, and the background behind the drawings |
| `--swb-ink`, `--swb-soft`                                                    | Text, and text that matters less                       |
| `--swb-line`                                                                 | Lines                                                  |
| `--swb-accent`, `--swb-on-accent`                                            | The main color, and text on it                         |
| `--swb-tint`, `--swb-on-tint`                                                | The background of what is selected, and text on it     |
| `--swb-code-keyword`, `-type`, `-function`, `-string`, `-number`, `-comment` | The colors of the code                                 |

The viewer uses the font of the page around it.

## Any other page

`swb-viewer/standalone` is one file that contains React, for pages without a build step. Copy the folder
`node_modules/swb-viewer/dist` to your website, with everything in it, and name it `swb-viewer`:

```html
<link rel="stylesheet" href="./swb-viewer/style.css" />
<div id="viewer" style="height: 80vh"></div>
<script type="module">
  import { mountSwbViewer } from "./swb-viewer/standalone.js";

  const viewer = mountSwbViewer(document.getElementById("viewer"), {
    source: "https://example.com/app.swb",
  });
  // viewer.update({ theme: "dark" });
  // viewer.unmount();
</script>
```

Open the page through a web server. Browsers do not load such a script from a file on the disk.

In a shadow root, put the style sheet into the shadow root and also into the page. Browsers only load the
fonts of the drawings from the page.

With a build step and React in your project, import `mountSwbViewer` from `swb-viewer` instead.

## Only the data

`swb-viewer/core` has no React in it. It also works in Node.js, in a web worker and in a server component
of React. Save this as `read.mjs` and run it with `node read.mjs`:

```js
import { readFile } from "node:fs/promises";
import { generateCode, openSwb, projectToMarkdown } from "swb-viewer/core";

const project = openSwb(await readFile("app.swb"));
console.log(project.info.appName, project.activities.length);

for (const file of generateCode(project)) console.log(file.path);

// One text with all the code, for example for an AI tool.
const markdown = projectToMarkdown(project);
```

| Function                                          | What it does                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `openSwb(bytes)`                                  | Opens a `.swb` or `.sh` file. Throws a `SwbError` with a `code` and a message for people.                     |
| `loadSwb(source)`                                 | Does the same with a link, a `File`, a `Blob` or bytes.                                                       |
| `generateCode(project)`                           | The Java and XML files that the app makes from the project, and the text files of the author up to 1 MB each. |
| `activityToJava(project, "MainActivity.java")`    | The code of one activity.                                                                                     |
| `scriptToJava(project, "MainActivity.java", key)` | The code of one script. `listScripts` gives the key.                                                          |
| `layoutToXml(project, "main.xml")`                | The XML of one layout, or the file that the author put in its place.                                          |
| `manifestToXml(project)`                          | The manifest of the app.                                                                                      |
| `projectToMarkdown(project)`                      | The code and a short description of the project as one text. Asset files over 50 kB are only named.           |
| `listScripts(logic)`                              | The scripts of an activity in the order of the app.                                                           |
| `layoutScript(blocks, header, context)`           | Where every block of a script goes, as SVG paths and texts.                                                   |
| `previewScreen(project, "main.xml", options)`     | Where every view of a screen goes, as boxes and shapes.                                                       |

A function that gets the name of an activity, a script or a layout throws a `SwbError` with the code
`missing-file` when the project has nothing with that name.

`generateCode` leaves out binding classes, `provider_paths.xml`, `secrets.xml` and the helper classes that
Sketchware Pro adds to every app.

The generated code also says where each block and each view ended up in it (`spans`).

### Draw it yourself

`layoutScript` and `previewScreen` have to know how wide a text is, so they need a `measurer`. In a page
or in a web worker, `createCanvasMeasurer()` makes one. In Node.js you have to write your own: an object
with the functions `advance(text, style)` and `ink(text, style)`, which return a width in pixels.

```ts
import {
  createAppearance,
  createCanvasMeasurer,
  layoutScript,
  listScripts,
  menuLabel,
  scriptHeader,
  SYSTEM_FONT,
  type ScriptLayout,
  type SwbProject,
} from "swb-viewer/core";
import "swb-viewer/style.css";

/** Where the blocks of the first script of an activity go. */
export async function layoutFirstScript(
  project: SwbProject,
  javaName = "MainActivity.java",
): Promise<ScriptLayout | null> {
  const logic = project.logic[javaName];
  const script = logic && listScripts(logic)[0];
  if (!script) return null;

  // The style sheet brings the font of the blocks. Without it, the widths are wrong.
  await document.fonts.load(`400 10px "${SYSTEM_FONT}"`);
  await document.fonts.load(`700 10px "${SYSTEM_FONT}"`);
  return layoutScript(logic.scripts[script.key] ?? [], scriptHeader(script.spec, "light"), {
    measurer: createCanvasMeasurer(),
    appearanceOf: createAppearance(project, "light"),
    menuLabel,
  });
}
```

Every block in `blocks` has a place, a color and three SVG paths:

1. Fill `outline` with the color.
2. Draw `shadow` as a black line with the width `SHADOW_WIDTH` and an opacity of 0.627.
3. Draw `highlight` as a white line with the width `HIGHLIGHT_WIDTH` and the same opacity.

`labels` and `fields` hold the texts. Draw them with the font `SYSTEM_FONT_STACK`. A browser draws most
texts a little narrower or wider than a phone, and `width` is the width on a phone. In SVG, `textLength`
gives a text that width. Leave it out when `canSpread(text)` is `false`, because it would tear joined
letters apart.

A field has a place in its block, a color and an `outline` to fill. A field with a menu also has an
`arrow`: fill it with black and an opacity of 0.878.

`previewScreen` returns boxes with other boxes inside them, and every box has `shapes`: rectangles, paths,
texts and images. An image only has the name of a picture. `findImage(project, name)` gives the path of its
file and its size, and `project.files.bytes(path)` gives the bytes. When `kind` is `vector`, the file is a
drawing in Android's own format, and `vectorDrawableToSvg` turns its text into SVG.

## Projects from strangers

The viewer only shows a project. It never runs code from it, and it puts no HTML from it into the page.

It refuses files that are too large, with a message. These are the limits:

| Limit            | What it counts                                                      | Usual value |
| ---------------- | ------------------------------------------------------------------- | ----------- |
| `maxArchiveSize` | The bytes of the project file, and of all files inside it together. | 512 MB      |
| `maxFileSize`    | The bytes of one file inside it.                                    | 64 MB       |
| `maxEntries`     | The number of files inside it.                                      | 50,000      |

Change them with the second value of `openSwb` and `loadSwb`:
`openSwb(bytes, { maxArchiveSize: 50_000_000 })`. The files that hold the screens and the blocks can never
have more than 16 MB or 100,000 lines. The viewer itself uses the usual limits. To use others, pass it a
project that you opened.

When only a part of a project cannot be read, the rest opens. `warnings` then says what is missing, and
the viewer shows a line about it.

If your page has a Content-Security-Policy, it needs `img-src blob:` for pictures and `media-src blob:`
for sounds. `connect-src` has to allow the address of the project.

## What it needs

- Chrome or Edge 111, Firefox 115, Safari 16.2, or a newer version of them.
- Node.js 20 or newer, for `swb-viewer/core`.
- TypeScript 5.4 or newer, if you use it, with `moduleResolution` set to `bundler`, `node16` or
  `nodenext`.

## License

MIT. See `LICENSE`.

This is an independent project. It is not part of Sketchware or Sketchware Pro. The texts of the blocks and
the pieces of code that the app writes come from Sketchware Pro, and the MIT License does not cover them.
`THIRD_PARTY_NOTICES.md` says more about them, and about the fonts and libraries in the package.
