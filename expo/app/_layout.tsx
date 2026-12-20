// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ApiGate } from "../components/api-gate";
import { PreviewErrorReporter } from "../components/preview-error-reporter";
import { isEmbeddedWeb, PreviewSafeArea } from "../components/preview-safe-area";
import { PreviewTextSelection } from "../components/preview-text-selection";
import { SimulatorGuard } from "../components/simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { BunkerProvider } from "../lib/bunker";
import { JamSessionProvider } from "../lib/jam-session";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { MusicProvider } from "../lib/music";
import { navigationThemes, palette, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const [fontsLoaded, fontsFailed] = useFonts({ BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold });

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    colorScheme.set(userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  if (!entranceReady || (!fontsLoaded && !fontsFailed)) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PreviewErrorReporter>
          <PreviewSafeArea>
            <SimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <PreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="light" />
                <BunkerProvider>
                  <MusicProvider>
                    <JamSessionProvider>
                      <ExpandHost>
                        <ApiGate>
                          <Stack
                            screenOptions={{
                              headerShown: false,
                              ...platformStackOptions,
                              contentStyle: { backgroundColor: palette.dark.background },
                              headerTintColor: palette.dark.foreground,
                              headerTitleStyle: { color: palette.dark.foreground },
                              headerStyle: Platform.OS === "ios" ? undefined : { backgroundColor: palette.dark.background },
                              headerShadowVisible: false,
                            }}
                          />
                        </ApiGate>
                      </ExpandHost>
                    </JamSessionProvider>
                  </MusicProvider>
                </BunkerProvider>
                <ToastHost />
              </ThemeProvider>
            </SimulatorGuard>
          </PreviewSafeArea>
        </PreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
