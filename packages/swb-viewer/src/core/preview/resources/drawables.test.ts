import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import { drawablePadding, drawableSize, drawDrawable } from "./drawable-shapes";
import { readResources } from "./resources";

const NAMESPACE = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const AREA = { x: 0, y: 0, width: 100, height: 50 };

/** Reads `@drawable/first` from drawables that are given as XML. */
function read(files: Record<string, string>, value = "@drawable/first") {
  const project = buildProject({
    info: { colors: { accent: 0x112233 } },
    files: Object.fromEntries(
      Object.entries(files).map(([name, xml]) => [
        `data/files/resource/drawable/${name}.xml`,
        xml.replace(/^<([\w-]+)/, `<$1 ${NAMESPACE}`),
      ]),
    ),
  });
  return readResources(project).drawable(value);
}

/** The shapes that a drawable gives in a view of 100 by 50. */
const draw = (first: string, others: Record<string, string> = {}) =>
  drawDrawable(read({ first, ...others })!, AREA);

const solid = (color: string) => `<shape><solid android:color="${color}"/></shape>`;

describe("drawables of the author", () => {
  it("draws a shape with corners, a line and a color", () => {
    const shapes = draw(`<shape>
      <solid android:color="@color/colorAccent"/>
      <corners android:radius="8dp"/>
      <stroke android:width="2dp" android:color="#ff0000"/>
    </shape>`);

    // The whole line is inside the view.
    expect(shapes).toEqual([
      {
        kind: "rect",
        x: 1,
        y: 1,
        width: 98,
        height: 48,
        radius: 8,
        fill: "#112233",
        stroke: "#ff0000",
        strokeWidth: 2,
      },
    ]);
  });

  it("keeps the room of a line that nobody can see", () => {
    const [shape] = draw(`<shape><solid android:color="#ffffff"/>
      <stroke android:width="4dp" android:color="#00000000"/></shape>`);

    expect(shape).toEqual({
      kind: "rect",
      x: 2,
      y: 2,
      width: 96,
      height: 46,
      fill: "#ffffff",
    });
  });

  it("knows different corners", () => {
    const [shape] = draw(`<shape><solid android:color="#ffffff"/>
      <corners android:radius="2dp" android:topLeftRadius="10dp" android:bottomRightRadius="0dp"/></shape>`);

    expect(shape).toMatchObject({ radius: [10, 2, 0, 2] });
  });

  it.each([
    [undefined, { fromX: 0, fromY: 25, toX: 100, toY: 25 }],
    ["90", { fromX: 50, fromY: 50, toX: 50, toY: 0 }],
    ["270", { fromX: 50, fromY: 0, toX: 50, toY: 50 }],
    ["45", { fromX: 0, fromY: 50, toX: 100, toY: 0 }],
  ])("draws a gradient with the angle %s", (angle, line) => {
    const [shape] = draw(`<shape><gradient ${angle ? `android:angle="${angle}"` : ""}
      android:startColor="#000000" android:endColor="#ffffff"/></shape>`);

    expect(shape).toMatchObject({
      fill: "#808080",
      gradient: {
        kind: "linear",
        ...line,
        stops: [
          { offset: 0, color: "#000000" },
          { offset: 1, color: "#ffffff" },
        ],
      },
    });
  });

  it("draws a radial gradient", () => {
    const [shape] = draw(`<shape><gradient android:type="radial" android:centerX="25%"
      android:gradientRadius="30dp" android:startColor="#000000" android:centerColor="#ff0000"
      android:endColor="#ffffff"/></shape>`);

    expect(shape).toMatchObject({
      fill: "#ff0000",
      gradient: { kind: "radial", centerX: 25, centerY: 25, radius: 30 },
    });
  });

  it("draws ovals, lines and rings", () => {
    const outline = (name: string, more = "") =>
      draw(`<shape android:shape="${name}" ${more}><solid android:color="#ff0000"/>
        <stroke android:width="2dp" android:color="#0000ff"/></shape>`)[0];

    expect(outline("oval")).toMatchObject({ kind: "path", fill: "#ff0000", stroke: "#0000ff" });
    expect(outline("line")).toMatchObject({ kind: "path", d: "M0 25H100", stroke: "#0000ff" });
    expect(outline("ring", 'android:thickness="4dp"')).toMatchObject({
      kind: "path",
      stroke: "#ff0000",
      strokeWidth: 4,
    });
  });

  it("takes the look of a view that nobody touches", () => {
    const shapes = draw(
      `<selector>
        <item android:state_pressed="true" android:drawable="@drawable/pressed"/>
        <item android:state_enabled="true">${solid("#00ff00")}</item>
        <item android:drawable="@drawable/pressed"/>
      </selector>`,
      { pressed: solid("#ff0000") },
    );

    expect(shapes).toMatchObject([{ fill: "#00ff00" }]);
  });

  it("lays layers on each other", () => {
    const list = `<layer-list>
      <item android:drawable="#ff0000"/>
      <item android:left="10dp" android:bottom="5dp">${solid("#00ff00")}</item>
      <item android:width="20dp" android:height="10dp" android:gravity="center">${solid("#0000ff")}</item>
    </layer-list>`;

    expect(draw(list)).toMatchObject([
      { fill: "#ff0000", ...AREA },
      { fill: "#00ff00", x: 10, y: 0, width: 90, height: 45 },
      { fill: "#0000ff", x: 40, y: 20, width: 20, height: 10 },
    ]);
  });

  it("keeps the size of the picture in a layer that has a gravity", () => {
    const shape = `<shape><size android:width="30dp" android:height="20dp"/>
      <solid android:color="#ff0000"/></shape>`;
    const line = `<shape><size android:height="1dp"/><solid android:color="#00ff00"/></shape>`;
    const list = `<layer-list>
      <item android:gravity="center">${shape}</item>
      <item>${shape}</item>
      <item android:gravity="end">${shape}</item>
      <item android:gravity="bottom">${line}</item>
      <item android:gravity="center">${solid("#0000ff")}</item>
      <item android:gravity="fill" android:width="5dp" android:height="5dp">${shape}</item>
    </layer-list>`;

    expect(draw(list)).toMatchObject([
      { x: 35, y: 15, width: 30, height: 20 },
      AREA,
      { x: 70, y: 0, width: 30, height: 50 },
      { x: 0, y: 49, width: 100, height: 1 },
      AREA,
      AREA,
    ]);
  });

  it("only stretches a picture that has no gravity, or one that fills the view", () => {
    const icon = `<vector android:width="20dp" android:height="10dp"/>`;
    const drawWith = (more: string) =>
      draw(`<bitmap android:src="@drawable/icon" ${more}/>`, { icon })[0];

    expect(drawWith("")).toEqual({ kind: "image", name: "icon", ...AREA });
    expect(drawWith('android:gravity="fill"')).toMatchObject(AREA);
    expect(drawWith('android:gravity="center"')).toMatchObject({
      x: 40,
      y: 20,
      width: 20,
      height: 10,
    });
    expect(drawWith('android:gravity="top"')).toMatchObject({ x: 40, y: 0, width: 20, height: 10 });
    expect(drawWith('android:gravity="fill_horizontal"')).toMatchObject({
      x: 0,
      y: 20,
      width: 100,
      height: 10,
    });
  });

  it("shows a ripple without its mask", () => {
    const ripple = `<ripple android:color="#20000000">
      <item android:id="@android:id/mask">${solid("#ffffff")}</item><item>${solid("#00ff00")}</item></ripple>`;

    expect(draw(ripple)).toMatchObject([{ fill: "#00ff00" }]);
  });

  it("tells how much room a drawable needs", () => {
    const shape = `<shape><size android:width="30dp" android:height="20dp"/>
      <padding android:left="3dp" android:top="4dp"/></shape>`;
    const inset = `<inset android:insetLeft="5dp" android:drawable="@drawable/first"/>`;

    expect(drawableSize(read({ first: shape })!)).toEqual({ width: 30, height: 20 });
    expect(drawablePadding(read({ first: shape })!)).toEqual({
      left: 3,
      top: 4,
      right: 0,
      bottom: 0,
    });
    const outer = read({ first: shape, outer: inset }, "@drawable/outer")!;
    expect(drawableSize(outer)).toEqual({ width: 35, height: 20 });
    expect(drawablePadding(outer)).toEqual({ left: 8, top: 4, right: 0, bottom: 0 });
  });

  it("gives a view the padding of its layers, but not their place", () => {
    const padding = (size: number) => `<shape><padding android:left="${size}dp"/></shape>`;
    const list = (place: string) =>
      `<layer-list><item ${place}>${padding(3)}</item><item>${padding(4)}</item></layer-list>`;
    const paddingWith = (place: string) => drawablePadding(read({ first: list(place) })!);

    expect(paddingWith("")).toEqual({ left: 7, top: 0, right: 0, bottom: 0 });
    expect(paddingWith('android:left="20dp"')).toEqual(paddingWith(""));
    expect(
      drawablePadding(
        read({ first: `<layer-list><item>${solid("#ff0000")}</item></layer-list>` })!,
      ),
    ).toBeNull();
  });

  it("draws the part of a bar only where something says how full it is", () => {
    const list = `<layer-list>
      <item android:id="@android:id/background">${solid("#ff0000")}</item>
      <item android:id="@android:id/progress"><clip>${solid("#00ff00")}</clip></item>
    </layer-list>`;
    const drawable = read({ first: list })!;
    const levelOf = (id: string) => (id === "progress" ? 0.25 : 1);

    expect(drawDrawable(drawable, AREA)).toMatchObject([{ fill: "#ff0000" }]);
    expect(drawDrawable(drawable, AREA, levelOf)).toMatchObject([
      { fill: "#ff0000", width: 100 },
      { fill: "#00ff00", width: 25 },
    ]);
  });

  it("reads colors, and nothing from names that the project does not have", () => {
    expect(read({}, "#80ff0000")).toEqual({ kind: "color", color: "#ff000080" });
    expect(read({}, "@drawable/missing")).toBeNull();
    expect(read({}, "@android:drawable/btn_default")).toBeNull();
    expect(drawDrawable(read({}, "@android:color/transparent")!, AREA)).toEqual([]);
    expect(drawDrawable(read({}, "?attr/selectableItemBackground")!, AREA)).toEqual([]);
  });

  it("ends when drawables name each other, or when one has far too many parts", () => {
    const circle = { first: `<inset android:drawable="@drawable/second"/>` };
    const second = `<selector><item android:drawable="@drawable/first"/></selector>`;
    expect(drawDrawable(read({ ...circle, second })!, AREA)).toEqual([]);

    const again = `<item android:drawable="@drawable/first"/>`.repeat(100);
    const bomb = `<layer-list>${again}<item android:drawable="#ff0000"/></layer-list>`;
    expect(draw(bomb).length).toBeLessThan(200);
  });
});
