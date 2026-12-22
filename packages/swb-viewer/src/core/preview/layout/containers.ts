/** The classes that hold other views, and which layout does what they do. */
import { constraintLayout } from "./constraint";
import { coordinatorLayout } from "./coordinator";
import { chipGroup, flexboxLayout } from "./flow";
import { fillingLayout, frameLayout, horizontalScrollView, scrollView } from "./frame";
import { gridLayout } from "./grid";
import { linearLayout, verticalLayout } from "./linear";
import type { Container, LayoutNode } from "./node";
import { relativeLayout } from "./relative";

/** How a class places the views inside it. */
export interface ContainerKind {
  container: Container;
  scroll: LayoutNode["scroll"];
  /** Whether the preview only does roughly what the class does. */
  isGuess: boolean;
}

const exact = (container: Container, scroll: LayoutNode["scroll"] = "none"): ContainerKind => ({
  container,
  scroll,
  isGuess: false,
});
const guess = (container: Container): ContainerKind => ({
  container,
  scroll: "none",
  isGuess: true,
});

const KINDS: ReadonlyMap<string, ContainerKind> = new Map([
  ["LinearLayout", exact(linearLayout)],
  ["LinearLayoutCompat", exact(linearLayout)],
  ["RelativeLayout", exact(relativeLayout)],
  ["FrameLayout", exact(frameLayout)],
  ["ScrollView", exact(scrollView, "vertical")],
  ["NestedScrollView", exact(scrollView, "vertical")],
  ["HorizontalScrollView", exact(horizontalScrollView, "horizontal")],
  ["RadioGroup", exact(verticalLayout)],
  ["CardView", exact(frameLayout)],
  ["MaterialCardView", exact(frameLayout)],
  ["TextInputLayout", exact(verticalLayout)],
  ["SwipeRefreshLayout", exact(fillingLayout)],
  ["CoordinatorLayout", exact(coordinatorLayout)],
  ["DrawerLayout", exact(frameLayout)],
  ["AppBarLayout", exact(verticalLayout)],
  ["CollapsingToolbarLayout", exact(frameLayout)],
  ["Toolbar", exact(linearLayout)],
  ["MaterialToolbar", exact(linearLayout)],
  ["ShimmerFrameLayout", exact(frameLayout)],
  ["BlurView", exact(frameLayout)],
  ["ChipGroup", exact(chipGroup)],
  ["MaterialButtonToggleGroup", exact(linearLayout)],
  ["ThemedToggleButtonGroup", exact(flexboxLayout)],
  ["FlexboxLayout", guess(flexboxLayout)],
  ["ConstraintLayout", guess(constraintLayout)],
  ["MotionLayout", guess(constraintLayout)],
  ["GridLayout", guess(gridLayout)],
  ["TableLayout", guess(verticalLayout)],
  ["TableRow", guess(linearLayout)],
]);

/** Classes from other libraries often say in their name what they are. The first match counts. */
const KINDS_BY_ENDING: readonly (readonly [ending: string, kind: ContainerKind])[] = [
  ["horizontalscrollview", guess(horizontalScrollView)],
  ["scrollview", { ...guess(scrollView), scroll: "vertical" }],
  ["linearlayout", guess(linearLayout)],
  ["relativelayout", guess(relativeLayout)],
  ["constraintlayout", guess(constraintLayout)],
  ["flexboxlayout", guess(flexboxLayout)],
  ["gridlayout", guess(gridLayout)],
  ["refreshlayout", guess(frameLayout)],
  ["radiogroup", guess(verticalLayout)],
];

/** `null` for a class that says nothing about how it places its views. */
export function findContainer(className: string): ContainerKind | null {
  const known = KINDS.get(className);
  if (known) return known;
  const name = className.toLowerCase();
  return KINDS_BY_ENDING.find(([ending]) => name.endsWith(ending))?.[1] ?? null;
}

/** Android's own way for a class that says nothing: the views lie on each other. */
export const UNKNOWN_CONTAINER = guess(frameLayout);
