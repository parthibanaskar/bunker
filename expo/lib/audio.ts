import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

type AudioModule = typeof import("expo-audio");

// expo-audio is a native module: a phone build made before it was added does not have it, and importing it there
// closes the app at launch. Sound then stays off, and the music room says so.
let loaded: AudioModule | null = null;
if (Platform.OS === "web" || requireOptionalNativeModule("ExpoAudio")) {
  try {
    loaded = require("expo-audio") as AudioModule;
  } catch {
    loaded = null;
  }
}

export const audio = loaded;
export const audioAvailable = loaded !== null;
