import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import { component, view, type SwbDescription } from "../../../../test/support/build-swb";
import { manifestToXml } from "./manifest";

const PLAIN = { compat: { enabled: false } } as const;

function manifestOf(description: SwbDescription): string {
  return manifestToXml(buildProject({ libraries: PLAIN, ...description })).text;
}

/** The lines without their indentation. */
function linesOf(description: SwbDescription): string[] {
  return manifestOf(description)
    .split("\n")
    .map((line) => line.trim());
}

/** The attributes of the component with this name, and whether its tag ends there. */
function componentOf(description: SwbDescription, name: string): string[] {
  const lines = linesOf(description);
  const at = lines.findIndex((line) => line.startsWith(`android:name="${name}"`));
  const start = lines.findLastIndex((line, index) => index <= at && line.startsWith("<"));
  const end = lines.findIndex((line, index) => index >= at && line.endsWith(">"));
  return at < 0 ? [] : lines.slice(start, end + 1);
}

describe("the manifest", () => {
  it("has the screens of a small app", () => {
    const { path, language, text, spans } = manifestToXml(
      buildProject({
        info: { packageName: "com.example.diary" },
        libraries: PLAIN,
        screens: [
          { name: "main", toolbar: true },
          { name: "plant_details", orientation: "portrait" },
        ],
      }),
    );
    expect({ path, language, spans }).toEqual({
      path: "app/src/main/AndroidManifest.xml",
      language: "xml",
      spans: [],
    });
    expect(text).toBe(`
<manifest
	xmlns:android="http://schemas.android.com/apk/res/android"
	package="com.example.diary">
	<application
		android:allowBackup="true"
		android:icon="@mipmap/ic_launcher"
		android:label="@string/app_name"
		android:name=".SketchApplication"
		android:requestLegacyExternalStorage="true"
		android:usesCleartextTraffic="true"
		android:theme="@style/AppTheme">
		<activity
			android:name=".MainActivity"
			android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
			android:hardwareAccelerated="true"
			android:supportsPictureInPicture="true"
			android:windowSoftInputMode="adjustResize"
			android:exported="true">
			<intent-filter>
				<action android:name="android.intent.action.MAIN" />
				<category android:name="android.intent.category.LAUNCHER" />
			</intent-filter>
		</activity>
		<activity
			android:name=".PlantDetailsActivity"
			android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"
			android:hardwareAccelerated="true"
			android:supportsPictureInPicture="true"
			android:theme="@style/NoActionBar"
			android:screenOrientation="portrait"
			android:windowSoftInputMode="adjustResize" />
		<activity
			android:name=".DebugActivity"
			android:screenOrientation="portrait"
			android:theme="@style/AppTheme.DebugActivity" />
		<uses-library
			android:name="org.apache.http.legacy"
			android:required="false" />
	</application>
</manifest>`);
  });

  it("has the permissions, first the ones that the app needs", () => {
    const permissions = linesOf({
      permissions: ["com.example.READ_PLANTS", "android.permission.INTERNET"],
      layouts: {
        "main.xml": [view("LinearLayout", "page", { convert: "android.webkit.WebView" })],
      },
    }).filter((line) => line.startsWith("<uses-permission"));
    expect(permissions).toEqual([
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="com.example.READ_PLANTS" />',
    ]);
  });
});

describe("an activity in the manifest", () => {
  it("has a theme that fits its toolbar and its status bar", () => {
    const themeOf = (screen: { toolbar?: boolean; fullscreen?: boolean }, isPlain: boolean) =>
      componentOf(
        {
          libraries: { compat: { enabled: !isPlain } },
          screens: [{ name: "main" }, { name: "other", ...screen }],
        },
        ".OtherActivity",
      ).find((line) => line.startsWith("android:theme="));

    expect(themeOf({}, true)).toBe('android:theme="@style/NoActionBar"');
    expect(themeOf({ toolbar: true }, true)).toBeUndefined();
    expect(themeOf({ fullscreen: true }, true)).toBe('android:theme="@style/FullScreen"');
    expect(themeOf({ fullscreen: true, toolbar: true }, true)).toBe(
      'android:theme="@style/NoStatusBar"',
    );
    expect(themeOf({}, false)).toBeUndefined();
    expect(themeOf({ fullscreen: true }, false)).toBe('android:theme="@style/AppTheme.FullScreen"');
  });

  it("says what happens to the keyboard", () => {
    const modeOf = (keyboard: "visible" | "hidden" | "unspecified", target_sdk: string) =>
      componentOf(
        { settings: { target_sdk }, screens: [{ name: "main" }, { name: "other", keyboard }] },
        ".OtherActivity",
      ).find((line) => line.startsWith("android:windowSoftInputMode="));

    expect(modeOf("visible", "34")).toContain('="stateVisible"');
    expect(modeOf("hidden", "35")).toContain('="stateHidden|adjustResize"');
    expect(modeOf("unspecified", "34")).toBeUndefined();
  });

  it("is missing for a fragment", () => {
    const lines = linesOf({ screens: [{ name: "main" }, { name: "list_fragment" }] });
    expect(lines.filter((line) => line.includes("Fragment"))).toEqual([]);
  });

  it("only gets the screen for errors when there is none of that name", () => {
    const lines = linesOf({ screens: [{ name: "main" }, { name: "debug" }] });
    expect(lines.filter((line) => line.includes(".DebugActivity"))).toEqual([
      'android:name=".DebugActivity"',
    ]);
  });
});

describe("a manifest that the author changed", () => {
  const folder = "data/Injection/androidmanifest";
  const attributes = (...entries: [name: string, value: string][]) => ({
    [`${folder}/attributes.json`]: JSON.stringify(
      entries.map(([name, value]) => ({ name, value })),
    ),
  });

  it("has the attributes that the author typed instead of the generated ones", () => {
    const description: SwbDescription = {
      files: attributes(
        ["MainActivity", 'android:screenOrientation="sensor"'],
        ["_apply_for_all_activities", 'android:hardwareAccelerated="false"'],
        ["_application_attrs", 'android:theme="@style/Leaf"'],
        ["_application_permissions", 'android:name="com.example.WATER" android:maxSdkVersion="28"'],
      ),
      screens: [{ name: "main", toolbar: true, orientation: "portrait" }],
    };
    expect(componentOf(description, ".MainActivity").slice(1, 5)).toEqual([
      'android:name=".MainActivity"',
      'android:screenOrientation="sensor"',
      'android:hardwareAccelerated="false"',
      'android:configChanges="orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout"',
    ]);
    const text = manifestOf(description);
    expect(text).toContain('\n\t\tandroid:theme="@style/Leaf">\n');
    expect(text).not.toContain('"@style/AppTheme"');
    expect(text).toContain(
      '\n\t<uses-permission android:name="com.example.WATER" android:maxSdkVersion="28" />\n',
    );
  });

  it("starts with the screen that the author chose", () => {
    const launcherOf = (launcher: string) =>
      linesOf({
        screens: [{ name: "main" }, { name: "welcome" }],
        files: { [`${folder}/activity_launcher.txt`]: launcher },
      })
        .slice(0, -1)
        .reduce<string[]>((found, line, at, lines) => {
          const isLauncher = line === '<action android:name="android.intent.action.MAIN" />';
          const name = lines.slice(0, at).findLast((text) => text.startsWith('android:name="'));
          return isLauncher && name ? [...found, name] : found;
        }, []);

    expect(launcherOf("welcome")).toEqual(['android:name=".WelcomeActivity"']);
    expect(launcherOf("Main.java")).toEqual(['android:name=".MainActivity"']);
  });

  it("has the components that the author wrote", () => {
    const text = manifestOf({
      info: { packageName: "com.example.diary" },
      files: {
        [`${folder}/activities_components.json`]: JSON.stringify([
          { name: "MainActivity", value: '<meta-data android:name="a" />' },
          { name: "OtherActivity", value: '<meta-data android:name="b" />' },
          { name: "MainActivity", value: " " },
          { name: 7 },
        ]),
        [`${folder}/app_components.txt`]: '<service android:name="${applicationId}.Water" />',
      },
      screens: [{ name: "main" }, { name: "other" }],
    });
    expect(text).toContain(
      '\t\t\t</intent-filter>\n<meta-data android:name="a" />\n\t\t</activity>\n',
    );
    expect(text).toContain('>\n<meta-data android:name="b" />\n</activity>\n');
    expect(text).toContain(
      '\t\t\tandroid:required="false" />\n<service android:name="com.example.diary.Water" />\n' +
        "\t</application>\n</manifest>",
    );
  });

  it("has the classes that the author wrote in Java", () => {
    const lines = linesOf({
      files: {
        "data/java": '["com.example.CameraActivity", 7]',
        "data/service": '["com.example.WaterService"]',
        "data/broadcast": '["com.example.RainReceiver"]',
        ...attributes(["com.example.CameraActivity", 'android:theme="@style/Leaf"']),
      },
    });
    const start = lines.indexOf('android:theme="@style/Leaf"') - 1;
    expect(lines.slice(start, start + 4)).toEqual([
      "<activity",
      'android:theme="@style/Leaf"',
      'android:name="com.example.CameraActivity"',
      'android:configChanges="orientation|screenSize" />',
    ]);
    const service = lines.indexOf('android:name="com.example.WaterService"');
    expect(lines.slice(service - 1, service + 9)).toEqual([
      "<service",
      'android:name="com.example.WaterService"',
      'android:enabled="true" />',
      "<receiver",
      'android:name="com.example.RainReceiver"',
      'android:exported="true">',
      "<intent-filter>",
      '<action android:name="com.example.RainReceiver" />',
      "</intent-filter>",
      "</receiver>",
    ]);
  });

  it("ignores files that are damaged", () => {
    const damaged = manifestOf({
      files: {
        [`${folder}/attributes.json`]: '[{"name":',
        [`${folder}/activities_components.json`]: "{}",
        "data/java": "null",
        "data/service": '{"a": 1}',
      },
    });
    expect(damaged).toBe(manifestOf({}));
  });
});

describe("the parts that a library needs", () => {
  it("are there for AdMob", () => {
    const description: SwbDescription = {
      info: { packageName: "com.example.diary" },
      libraries: {
        ...PLAIN,
        admob: { enabled: true, appId: "ca-app-pub-1~2", reserved1: "", reserved2: "" },
      },
    };
    const text = manifestOf(description);
    expect(text).toContain(
      '<uses-permission android:name="com.google.android.gms.permission.AD_ID" />',
    );
    expect(text).toContain("\t<queries>\n\t\t<intent>\n");
    expect(componentOf(description, "com.google.android.gms.ads.MobileAdsInitProvider")).toEqual([
      "<provider",
      'android:name="com.google.android.gms.ads.MobileAdsInitProvider"',
      'android:authorities="com.example.diary.mobileadsinitprovider"',
      'android:exported="false"',
      'android:initOrder="100" />',
    ]);
    expect(text).toContain("androidx.work.WorkManagerInitializer");
    expect(text).toContain("androidx.room.MultiInstanceInvalidationService");
  });

  it("are there for AppCompat, unless the author took the library out", () => {
    const appCompat = { compat: { enabled: true } };
    const text = manifestOf({ libraries: appCompat });
    expect(text).toContain("androidx.startup.InitializationProvider");
    expect(text).toContain("androidx.emoji2.text.EmojiCompatInitializer");
    expect(text).toContain("androidx.lifecycle.ProcessLifecycleInitializer");

    const excluded = (isInUse: boolean) =>
      manifestOf({
        libraries: appCompat,
        files: {
          "data/excluded_library": JSON.stringify({ first: isInUse, second: ["emoji2-1.3.0"] }),
        },
      });
    expect(excluded(true)).not.toContain("EmojiCompatInitializer");
    expect(excluded(true)).toContain("ProcessLifecycleInitializer");
    expect(excluded(false)).toBe(text);
  });

  it("are there for the parts of Firebase that the app uses", () => {
    const types = { auth: 12, database: 6, storage: 14, iid: 30 };
    const registrars = (...used: number[]) => {
      const project = buildProject({
        libraries: { ...PLAIN, firebase: { enabled: true } },
        logic: {
          "MainActivity.java": { components: used.map((type) => component("Intent", `c${type}`)) },
        },
      });
      used.forEach((type, index) => {
        project.logic["MainActivity.java"]!.components[index]!.type = type;
      });
      const names = manifestToXml(project).text.matchAll(
        /components:com\.google\.firebase\.(\w+)\./g,
      );
      return Array.from(names, ([, name]) => name);
    };

    expect(registrars()).toEqual([]);
    for (const [name, type] of Object.entries(types)) expect(registrars(type)).toEqual([name]);
    expect(registrars(...Object.values(types))).toEqual(Object.keys(types));
  });
});
