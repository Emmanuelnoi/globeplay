export type SceneryPreference = "auto" | "off";
export type SceneryCommand = {
  preference: SceneryPreference;
  visible: boolean;
};
export type SceneryStatus = "ready" | "unavailable";
