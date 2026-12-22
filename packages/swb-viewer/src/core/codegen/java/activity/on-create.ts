/** `onCreate` of an activity and `onCreateView` of a fragment, which show the layout. */
import { bindingClassName } from "../../names";
import { ComponentType } from "./components";
import { askForPermissions, PERMISSION_ANSWER_METHOD, permissionsToAskFor } from "./permissions";
import type { ActivityScope } from "./scope";

/** The method that shows the layout, and the one that gets the answer about permissions. */
export function createMethods(scope: ActivityScope): string[] {
  return scope.isFragment ? onCreateView(scope) : onCreate(scope);
}

function onCreate(scope: ActivityScope): string[] {
  const { screen, facts } = scope;
  const permissions = permissionsToAskFor(scope);
  const showLayout = facts.usesViewBinding
    ? [
        `binding = ${bindingClassName(screen.name)}.inflate(getLayoutInflater());`,
        "setContentView(binding.getRoot());",
      ]
    : [`setContentView(R.layout.${screen.name});`];
  return [
    "@Override",
    "protected void onCreate(Bundle _savedInstanceState) {",
    "super.onCreate(_savedInstanceState);",
    ...showLayout,
    "initialize(_savedInstanceState);",
    ...(facts.usesFirebase ? ["FirebaseApp.initializeApp(this);"] : []),
    ...startAds(scope),
    ...askForPermissions(permissions, facts.usesAppCompat),
    "}",
    ...(permissions.length > 0 ? ["", ...PERMISSION_ANSWER_METHOD] : []),
  ];
}

function startAds({ facts, logic }: ActivityScope): string[] {
  if (!facts.usesAdMob) return [];
  const uses = (adType: number) => logic.components.some(({ type }) => type === adType);
  const interstitial = `_ad_unit_id = "${facts.interstitialAdUnitId}";`;
  const rewarded = `_reward_ad_unit_id = "${facts.rewardedAdUnitId}";`;
  return [
    ...(facts.usesFirebase ? [] : [""]),
    "MobileAds.initialize(this);",
    (uses(ComponentType.InterstitialAd) ? interstitial : "") +
      (uses(ComponentType.RewardedVideoAd) ? rewarded : ""),
  ];
}

function onCreateView({ screen, facts }: ActivityScope): string[] {
  const root = facts.usesViewBinding ? "binding.getRoot()" : "_view";
  const header = facts.usesAppCompat
    ? [
        "@NonNull",
        "@Override",
        "public View onCreateView(@NonNull LayoutInflater _inflater, @Nullable ViewGroup _container, @Nullable Bundle _savedInstanceState) {",
      ]
    : [
        "@Override",
        "public View onCreateView(LayoutInflater _inflater, ViewGroup _container, Bundle _savedInstanceState) {",
      ];
  return [
    ...header,
    facts.usesViewBinding
      ? `binding = ${bindingClassName(screen.name)}.inflate(_inflater, _container, false);`
      : `View _view = _inflater.inflate(R.layout.${screen.name}, _container, false);`,
    `initialize(_savedInstanceState, ${root});`,
    ...(facts.usesFirebase ? ["FirebaseApp.initializeApp(getContext());"] : []),
    `initializeLogic(_savedInstanceState, ${root});`,
    `return ${root};`,
    "}",
  ];
}
