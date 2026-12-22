import { useMemo } from "react";

import { markDirectionLetters } from "../../core/text/direction";
import type { ViewNode } from "../../core/types";
import { useViewer } from "../state/context";
import { xmlOfLayout } from "../state/generated";
import { BreakableName } from "../ui/BreakableName";
import { colorOf, readAttributes, type XmlAttribute } from "./attributes";
import { nameOfView, shortClassName } from "./ViewTree";

/** What is set for a view, as the attributes that the app gets. */
export function ViewProperties({ layoutName, view }: { layoutName: string; view: ViewNode }) {
  const { project } = useViewer();
  /** `null` when the file does not have the view, for example in a file that the author wrote. */
  const attributes = useMemo(() => {
    const { text, spans } = xmlOfLayout(project, layoutName);
    const span = spans.find((candidate) => candidate.kind === "view" && candidate.id === view.id);
    return span ? readAttributes(text, span.start) : null;
  }, [project, layoutName, view]);

  return (
    <div className="swb-properties">
      <h3>
        <BreakableName name={nameOfView(view)} />
      </h3>
      <p className="swb-note">
        <BreakableName name={markDirectionLetters(view.convert) || shortClassName(view)} />
      </p>
      {attributes ? (
        <dl>
          {attributes
            .filter(({ name }) => name !== "android:id" && !name.startsWith("xmlns:"))
            .map((attribute) => (
              <Property key={attribute.name} attribute={attribute} />
            ))}
        </dl>
      ) : (
        <p>This view was not found in the XML file that the app gets for this layout.</p>
      )}
    </div>
  );
}

function Property({ attribute: { name, value } }: { attribute: XmlAttribute }) {
  const { assets } = useViewer();
  const shownValue = markDirectionLetters(value);
  // Such as `@drawable/ic_search` or `center|top`, and not a text for people.
  const isName = !/\s/.test(value);
  const color = colorOf(value);
  const image = /^@drawable\/(\w+)$/.exec(value)?.[1];
  const imageUrl = image ? assets.imageUrl(image) : null;
  return (
    <div>
      <dt>
        <BreakableName name={markDirectionLetters(name.replace(/^(?:android|app):/, ""))} />
      </dt>
      <dd>
        {color && <span className="swb-swatch" style={{ ["--swb-color" as string]: color }} />}
        {imageUrl && <img className="swb-thumb" src={imageUrl} alt="" />}
        <span>{isName ? <BreakableName name={shownValue} /> : shownValue}</span>
      </dd>
    </div>
  );
}
