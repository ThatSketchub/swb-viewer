import { useMemo } from "react";

import { createAppearance } from "../../core/blocks/appearance";
import { layoutScript } from "../../core/blocks/layout";
import { menuLabel } from "../../core/tables/blocks";
import { markDirectionLetters } from "../../core/text/direction";
import type { Block, CustomBlock, SwbProject } from "../../core/types";
import { CodeView } from "../code/CodeView";
import { BlockScript } from "../drawing/BlockScript";
import { useViewer } from "../state/context";
import { CopyButton } from "../ui/controls";
import { ScrollBox } from "./ScrollBox";

/** The blocks that the author made, with the Java code behind each of them. */
export function CustomBlocksPage() {
  const { project, theme, measurer } = useViewer();
  const entries = useMemo(() => {
    if (!measurer) return [];
    const uses = findUses(project);
    const context = { measurer, menuLabel, appearanceOf: createAppearance(project, theme) };
    return project.customBlocks.map((block) => {
      const use = uses.get(block.name);
      const layout = layoutScript([sampleOf(block, use?.block)], null, context);
      return { block, layout, count: use?.count ?? 0 };
    });
  }, [project, theme, measurer]);

  if (project.customBlocks.length === 0) {
    return <p className="swb-empty">This project has no custom blocks.</p>;
  }
  return (
    <ScrollBox className="swb-page" label="Custom blocks">
      <ul className="swb-entries">
        {entries.map(({ block, layout, count }, index) => (
          <li key={index}>
            <div className="swb-entry-head">
              <h3>{markDirectionLetters(block.name)}</h3>
              <span className="swb-note">
                {count === 0 ? "Not used" : count === 1 ? "Used once" : `Used ${count} times`}
              </span>
              {block.code.trim() !== "" && (
                <CopyButton
                  text={block.code}
                  what={`the code of ${markDirectionLetters(block.name)}`}
                />
              )}
            </div>
            <ScrollBox className="swb-custom-block" label={markDirectionLetters(block.name)}>
              <BlockScript layout={layout} scale={1.15} label={markDirectionLetters(block.spec)} />
            </ScrollBox>
            {block.code.trim() === "" ? (
              <p className="swb-note">This block has no code.</p>
            ) : (
              <div className="swb-code-sample">
                <CodeView
                  code={block.code}
                  language="java"
                  label={`Code of ${markDirectionLetters(block.name)}`}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </ScrollBox>
  );
}

/** How often each block is used, and one of the places. */
function findUses(project: SwbProject): Map<string, { block: Block; count: number }> {
  const uses = new Map<string, { block: Block; count: number }>();
  for (const logic of Object.values(project.logic)) {
    for (const script of Object.values(logic.scripts)) {
      for (const block of script) {
        const use = uses.get(block.opCode);
        if (use) use.count++;
        else uses.set(block.opCode, { block, count: 1 });
      }
    }
  }
  return uses;
}

/** The block without any values. Only a use of the block tells its shape. */
function sampleOf(custom: CustomBlock, use: Block | undefined): Block {
  return {
    id: "1",
    opCode: custom.name,
    spec: custom.spec,
    type: use?.type ?? (custom.spec2 === "" ? " " : "e"),
    typeName: use?.typeName ?? "",
    color: custom.color,
    parameters: [],
    subStack1: -1,
    subStack2: -1,
    nextBlock: -1,
  };
}
