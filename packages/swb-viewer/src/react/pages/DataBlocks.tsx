import { useMemo } from "react";

import { createAppearance } from "../../core/blocks/appearance";
import { layoutScript } from "../../core/blocks/layout";
import { menuLabel } from "../../core/tables/blocks";
import { componentType } from "../../core/tables/components";
import { markDirectionLetters } from "../../core/text/direction";
import type { ActivityLogic, Block, VariableEntry } from "../../core/types";
import { BlockScript } from "../drawing/BlockScript";
import { useViewer } from "../state/context";
import { ScrollBox } from "./ScrollBox";

/** The variables, lists and components of an activity, drawn as the blocks that stand for them. */
export function DataBlocks({ logic }: { logic: ActivityLogic }) {
  const groups = useMemo(
    () => [
      { title: "Variables", blocks: logic.variables.map(variableBlock) },
      { title: "Lists", blocks: logic.lists.map(listBlock) },
      {
        title: "Added components",
        blocks: logic.components.map(({ id, type }) =>
          valueBlock(id, "p", componentType(type)?.name ?? "Component"),
        ),
      },
    ],
    [logic],
  );
  return groups.map((group) => <BlockGroup key={group.title} {...group} />);
}

function BlockGroup({ title, blocks }: { title: string; blocks: readonly Block[] }) {
  const { project, theme, measurer } = useViewer();
  const layouts = useMemo(() => {
    if (!measurer) return [];
    const context = { measurer, menuLabel, appearanceOf: createAppearance(project, theme) };
    return blocks.map((block) => layoutScript([block], null, context));
  }, [project, theme, measurer, blocks]);

  if (blocks.length === 0) return null;
  return (
    <section className="swb-nav-section">
      <h3>{title}</h3>
      <ScrollBox className="swb-data-blocks" label={title}>
        <ul>
          {layouts.map((layout, index) => {
            const { spec, typeName } = blocks[index]!;
            return (
              <li key={index}>
                <BlockScript
                  layout={layout}
                  scale={1.15}
                  label={markDirectionLetters(typeName === "" ? spec : `${typeName} ${spec}`)}
                />
              </li>
            );
          })}
        </ul>
      </ScrollBox>
    </section>
  );
}

function valueBlock(name: string, type: string, typeName: string): Block {
  return {
    id: name,
    opCode: "getVar",
    spec: name,
    type,
    typeName,
    color: 0,
    parameters: [],
    subStack1: -1,
    subStack2: -1,
    nextBlock: -1,
  };
}

function variableBlock({ type, name }: VariableEntry): Block {
  switch (type) {
    case 0:
      return valueBlock(name, "b", "");
    case 1:
      return valueBlock(name, "d", "");
    case 2:
      return valueBlock(name, "s", "");
    case 3:
      return valueBlock(name, "a", "Map");
    default:
      // The author wrote the type and the name themselves, for example `File picture`.
      return valueBlock(name, "v", "");
  }
}

function listBlock({ type, name }: VariableEntry): Block {
  const typeName = { 1: "List Number", 2: "List String", 3: "List Map" }[type] ?? "";
  return valueBlock(name, "l", typeName);
}
