# swb-viewer

swb-viewer opens a project file of
[Sketchware Pro](https://github.com/Sketchware-Pro/Sketchware-Pro) in the browser. Sketchware Pro is
an Android app for making apps out of blocks, and it saves a project as a `.swb` file. The `.sh` files
that Sketchub exports open as well.

The website is at <https://thatsketchub.github.io/swb-viewer/>.

![The blocks of a script, with the Java code beside them](docs/blocks.png)

![A screen of an app, with the list of its views and the settings of one of them](docs/design.png)

You see:

- **Screens**, drawn as on a phone, with every view and its settings.
- **Blocks**, with the shapes, colors and texts that they have in Sketchware Pro.
- **Code**: the Java and XML that Sketchware Pro makes from the blocks and the layouts. A click on a
  block shows its lines, and a click on a line shows its block.
- Images, sounds, fonts, custom blocks, app details and every file in the project.

Everything happens in the browser. A file that you choose stays on your device.

This repository has two parts: a [website](apps/web), and the [package](packages/swb-viewer) that the
website is made with. You can use the package in a page of your own.

## Files that it opens

| File      | Where it comes from                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------- |
| `.swb`    | The backup of a project in Sketchware Pro.                                                                           |
| `.sh`     | The export of a project in the Sketchub app. It is a ZIP file and not a shell script, and it can also end in `.zip`. |
| `.sh-zip` | A project from SH Recovery.                                                                                          |

What is inside the file counts, and not its name. A ZIP file with one of these files in it opens too.

An export from Sketchub holds less than a backup. The libraries that the author added are never in it,
and the code of custom blocks is often missing.

## Open a project with a link

Add the link of a project to the address of the website. This opens the sample project, for example:
<https://thatsketchub.github.io/swb-viewer/?url=samples/notes.swb>

| In the address                             | What it does                                                                                                                                             |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `?url=https%3A%2F%2Fexample.com%2Fapp.swb` | Opens the project behind the link. The server of the website gets to see the link.                                                                       |
| `#url=https%3A%2F%2Fexample.com%2Fapp.swb` | Does the same, and the server of the website never gets to see the link.                                                                                 |
| `#screen/main/blocks`                      | Opens a part of the project. Use it after `?url=`.                                                                                                       |
| `&view=screen/main/blocks`                 | Opens a part of the project. Use it after `#url=`.                                                                                                       |
| `?embed=1`                                 | Shows only the viewer, without the buttons of the website.                                                                                               |
| `?theme=dark`                              | Uses the dark colors, and `light` uses the light ones. Without it, the website uses the colors that the visitor chose before, or the ones of the device. |

Encode the link as in the examples. In JavaScript, `encodeURIComponent` does that. Put `embed` and
`theme` before the `#`, and write `&` between two entries: `?embed=1&theme=dark#url=…`.

The address changes while you look around. When the project comes from a link, you can copy the address
and send it to somebody else.

The browser downloads the project itself. The server of the file has to allow that with the header
`Access-Control-Allow-Origin`. Files in a public GitHub repository have it. Files that are attached to
a GitHub release do not. When a server does not allow it, download the file and open it from your
device.

To show a project inside another page, use an `iframe`:

```html
<iframe
  src="https://example.com/viewer/?embed=1&url=https%3A%2F%2Fexample.com%2Fapp.swb"
  title="Project"
  allow="clipboard-write"
  style="width: 100%; height: 80vh; border: 0"
></iframe>
```

Browsers only let the viewer copy code with `allow="clipboard-write"`. If you add a `sandbox`, it needs
`allow-scripts`, `allow-same-origin` and `allow-downloads`.

## Use the package in your own page

The package is a React component. It also has a function for pages without React.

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

[The README of the package](packages/swb-viewer/README.md) says how to install it, which settings it
has, and how to read a project without showing it.

## How exact it is

The blocks, the code and the screens of real projects were compared with the app and with Android 14.

**Files.** All of 4,556 real `.sh` files open. The names and the content of 123,948 files in them were
compared with the rules by which the Sketchub app imports a project, and all are the same. The viewer
leaves out 353 more copies of app icons, because another icon already has their name.

**Blocks.** The places, heights and colors of 137,024 blocks are the same as in the app, and so are all
widths but 66. In a browser, the width of a block also depends on how the browser measures letters. In
Chrome, 99 of 100 blocks with Latin letters are exactly as wide as in the app, and nearly all the others
differ by one pixel of a phone. For letters that Roboto does not have, such as Arabic ones, the browser
uses a font of your device, so a block with them can be wider or narrower.

The colors are the ones of the theme of the app itself. On Android 12 and later, Sketchware Pro takes them
from the wallpaper, so they can look different on your phone.

**Code.** The XML of 1,896 of 1,902 layouts is the same as in the app. For five of the others, the viewer
shows the file that the author put in place of the layout. Of 1,326 Java files, 1,174 are the same apart
from spaces and empty lines. Most of the others differ where something is missing in the project, such as the
code of a custom block. The viewer writes a comment there. These files are not made: binding classes,
`provider_paths.xml`, `secrets.xml` and the helper classes that Sketchware Pro adds to every app.

**Screens.** A screen is drawn as it is before the code of the app runs. Of 32,453 views, 94.6 % have the
place and the size that Android 14 gives them, or differ by at most 1 dp. In 92 of 100 layouts, all views
do.

These views are only shown as a box with a name: maps, web pages, videos, Lottie pictures and views of
unknown libraries.

## Browsers

The website and the package need Chrome or Edge 111, Firefox 115, Safari 16.2, or a newer version of
them.

It was tested in current versions of Chrome and Firefox, and in WebKit, the engine of Safari. It was not
tested on an iPhone or a Mac.

## Work on it

You need Node.js 22.22.2, 24.15 or 26, or a newer version of them.

```sh
npm install
npm run dev
```

| Command                 | What it does                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`           | Starts the website with the source of the package.                                   |
| `npm run build`         | Builds the package, then the website.                                                |
| `npm run preview`       | Shows the website that was built.                                                    |
| `npm run check:package` | Checks that other projects can use the types of the package that was built.          |
| `npm test`              | Runs all tests.                                                                      |
| `npm run typecheck`     | Checks the types.                                                                    |
| `npm run lint`          | Finds mistakes in the code.                                                          |
| `npm run format`        | Formats all files.                                                                   |
| `npm run samples`       | Makes the sample project of the website again, after a change in `apps/web/samples`. |

| Folder                          | What is in it                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------- |
| `packages/swb-viewer/src/core`  | Everything that does not draw to a page: opening files, blocks, code, layout. |
| `packages/swb-viewer/src/react` | The viewer.                                                                   |
| `packages/swb-viewer/test`      | Helpers for the tests, such as builders for `.swb` and `.sh` files.           |
| `apps/web`                      | The website.                                                                  |
| `apps/web/samples`              | The source of the sample project.                                             |
| `scripts`                       | Programs for the build and for the sample project.                            |

`npm run build` writes the website to `apps/web/dist`. These are plain files that work on any web server
and in any folder. The workflow [`website.yml`](.github/workflows/website.yml) puts them on GitHub Pages
after every change of the branch `main`.

## Report a mistake or send a change

Open an issue in this repository. Say what you did, what you saw and what Sketchware Pro shows instead.
Name your browser. A small project file that shows the mistake helps most. Issues are public, so only
attach a project that is yours, and take passwords and keys out of it first.

To send a change, open a pull request. Run `npm run format`, `npm run lint`, `npm run typecheck`,
`npm test` and `npm run build` before it. Add a test for what you change. Never add somebody else's
project to the repository. Tests build small projects of their own.

## License

swb-viewer has the [MIT License](LICENSE). The fonts and libraries that come with it are listed in
[THIRD_PARTY_NOTICES.md](packages/swb-viewer/THIRD_PARTY_NOTICES.md).

This is an independent project. It is not part of Sketchware or Sketchware Pro, and it contains no
program code and no artwork of the app.

To show the same blocks and to write the same code as the app, it contains the texts of the blocks and
the pieces of Java and XML that the app writes into the projects it makes. These texts and pieces come
from Sketchware Pro, and the MIT License of swb-viewer does not cover them. Sketchware Pro has
[a license of its own](https://github.com/Sketchware-Pro/Sketchware-Pro/blob/main/LICENSE.md). It asks
people not to use parts of its code in serious projects that are not only for personal use.
