/** The files that the author of the app added to the project. */
import { COLORS } from "./colors.ts";

const STRINGS = {
  app_name: "Plant Notes",
  water_now: "Water now",
  tips_intro: "Short tips for healthy plants",
  error_name: "Enter a name for the plant.",
};

const resourceFile = (lines: string[]) =>
  ['<?xml version="1.0" encoding="utf-8"?>', "<resources>", ...lines, "</resources>", ""].join(
    "\n",
  );

const wateringPlan = `package com.example.plantnotes;

import java.util.HashMap;

/** Works out when a plant needs water again. */
public class WateringPlan {

    private static final long DAY = 24 * 60 * 60 * 1000L;

    /** The days until the plant needs water. Zero or less means today. */
    public int daysLeft(HashMap<String, Object> plant) {
        long passed = (System.currentTimeMillis() - numberIn(plant, "watered")) / DAY;
        return (int) (numberIn(plant, "days") - passed);
    }

    /** How much of the water is left, from 0 to 100. */
    public int level(HashMap<String, Object> plant) {
        long days = Math.max(1, numberIn(plant, "days"));
        return (int) Math.max(0, Math.min(100, daysLeft(plant) * 100 / days));
    }

    private static long numberIn(HashMap<String, Object> plant, String key) {
        Object value = plant.get(key);
        return value == null ? 0 : (long) Double.parseDouble(value.toString());
    }
}
`;

const manifestAttributes = [
  { name: "_application_attrs", value: 'android:allowBackup="true"' },
  { name: "EditActivity", value: 'android:windowSoftInputMode="adjustResize"' },
];

export const authorFiles = {
  "data/files/java/WateringPlan.java": wateringPlan,
  "data/files/resource/values/colors.xml": resourceFile(
    Object.entries(COLORS).map(([name, color]) => `    <color name="${name}">${color}</color>`),
  ),
  "data/files/resource/values/strings.xml": resourceFile(
    Object.entries(STRINGS).map(([name, text]) => `    <string name="${name}">${text}</string>`),
  ),
  "data/Injection/androidmanifest/attributes.json": JSON.stringify(manifestAttributes),
  "data/proguard": JSON.stringify({ debug: "false", r8: "false", enabled: "false" }),
  "data/proguard-rules.pro": "-keep class com.example.plantnotes.** { *; }\n",
  "data/stringfog": JSON.stringify({ enabled: "false" }),
};
