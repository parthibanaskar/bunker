import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";

import { Display } from "@/components/bunker/Display";
import { PressScale } from "@/components/bunker/PressScale";
import { Text } from "@/components/ui/Text";
import { getArcadeStats, type GetArcadeStatsOutput } from "@/lib/api.gen";
import { useBunker, useDoorbell } from "@/lib/bunker";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH, readable } from "@/lib/layout";
import { useTabPadding } from "@/lib/tab-padding";

const EXTRA_CARDS = [
  {
    route: "/carrom",
    title: "Carrom",
    subtitle: "Warm teak board • Singles & Doubles • Queen cover to 25",
    badge: "POWDERED 120 HZ",
    badgeColor: "#FFC93C",
    gradient: ["#4A2C1A", "#1B1410"],
  },
  {
    route: "/uno",
    title: "UNO",
    subtitle: "Midnight felt • 108-card deck • Action & Last Card rules",
    badge: "2–4 PLAYERS",
    badgeColor: "#3DA5FF",
    gradient: ["#1E2A5A", "#0F1630"],
  },
  {
    route: "/truth-dare",
    title: "Truth & Dare",
    subtitle: "Pass-the-phone party • Normal, Flirty & Dark/Spicy",
    badge: "2–12 PLAYERS • 480+ CARDS",
    badgeColor: "#FF5C8A",
    gradient: ["#401435", "#14123A"],
  },
] as const;

export default function GameRoom() {
  const router = useRouter();
  const pad = useTabPadding();
  const window = useWindowDimensions();
  const { home } = useBunker();
  const [arcade, setArcade] = useState<GetArcadeStatsOutput | null>(null);
  const cardWidth = Math.min(window.width, READABLE_WIDTH) - 40;

  const loadStats = useCallback(async () => {
    if (!home?.bunker) return;
    try {
      setArcade(await getArcadeStats());
    } catch {
      // Ignore transient load error.
    }
  }, [home?.bunker]);

  useFocusEffect(
    useCallback(() => {
      void loadStats();
    }, [loadStats]),
  );

  useDoorbell(["games_changed"], () => {
    void loadStats();
  });

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={[readable, { paddingTop: pad.paddingTop + 16, paddingBottom: pad.paddingBottom + 32 }]}
    >
      <View className="gap-group px-margin">
        <View className="gap-1">
          <Display className="text-[34px] leading-[40px]">Game room</Display>
          <Text className="text-[14px] text-muted-foreground">
            Saved scores for {home?.bunker?.name || "this room"}
          </Text>
        </View>

        {arcade ? (
          <View className="flex-row flex-wrap gap-2">
            {(
              [
                { label: "🎱 Pool", rec: arcade.pool },
                { label: "🪵 Carrom", rec: arcade.carrom },
                { label: "🃏 UNO", rec: arcade.uno },
              ] as const
            ).map((item) => (
              <View
                key={item.label}
                className="flex-1 min-w-[96px] rounded-[16px] px-3 py-2.5"
                style={{
                  backgroundColor: "rgba(21, 24, 58, 0.84)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.1)",
                }}
              >
                <Text className="text-[12px] font-semibold text-foreground">{item.label}</Text>
                <Text className="mt-0.5 text-[11px] text-accent">
                  {item.rec.wins}W • {item.rec.losses}L • Best {item.rec.bestScore}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <View className="gap-item">
          <PressScale
            accessibilityLabel="8-Ball Pool"
            onPress={() => {
              tick();
              router.push("/pool");
            }}
          >
            <View
              style={{
                width: cardWidth,
                height: Math.max(196, Math.round(cardWidth * 0.46)),
                borderRadius: 28,
                overflow: "hidden",
                borderWidth: 1,
                borderColor: "rgba(201, 162, 75, 0.35)",
              }}
              className="bg-card"
            >
              <Image
                source={require("../../assets/games/pool.jpg")}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
              <LinearGradient
                colors={["rgba(14,107,74,0.18)", "rgba(11,15,20,0.92)"]}
                style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: 0 }}
              />
              <View className="absolute top-3.5 left-4 rounded-full px-2.5 py-1" style={{ backgroundColor: "rgba(26, 34, 44, 0.85)", borderWidth: 1, borderColor: "rgba(201, 162, 75, 0.5)" }}>
                <Text className="text-[10px] font-bold tracking-wider" style={{ color: "#C9A24B" }}>
                  8-BALL • 120 HZ PHYSICS
                </Text>
              </View>
              <View className="absolute bottom-0 left-0 right-0 flex-row items-end gap-item p-inset">
                <View className="flex-1 min-w-0 gap-inline">
                  <Display className="text-[24px] leading-[30px]">8-Ball Pool</Display>
                  <Text className="text-[13px] text-muted-foreground">
                    Solids vs Stripes • Spin, draw &amp; called-pocket 8-ball
                  </Text>
                </View>
                <View className="min-h-[42px] shrink-0 items-center justify-center rounded-full bg-primary px-inset">
                  <Text className="text-[14px] font-semibold text-primary-foreground">Play</Text>
                </View>
              </View>
            </View>
          </PressScale>

          {EXTRA_CARDS.map((card) => (
            <PressScale
              key={card.route}
              accessibilityLabel={card.title}
              onPress={() => {
                tick();
                router.push(card.route);
              }}
            >
              <View
                style={{
                  width: cardWidth,
                  height: Math.max(160, Math.round(cardWidth * 0.38)),
                  borderRadius: 28,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.12)",
                }}
                className="bg-card"
              >
                <LinearGradient
                  colors={card.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
                />
                <View className="absolute top-3.5 left-4 rounded-full px-2.5 py-0.5" style={{ backgroundColor: "rgba(11, 13, 36, 0.72)", borderWidth: 1, borderColor: `${card.badgeColor}66` }}>
                  <Text className="text-[10px] font-bold tracking-wider" style={{ color: card.badgeColor }}>
                    {card.badge}
                  </Text>
                </View>
                <View className="absolute bottom-0 left-0 right-0 flex-row items-end gap-item p-inset">
                  <View className="flex-1 min-w-0 gap-inline">
                    <Display className="text-[22px] leading-[28px]">{card.title}</Display>
                    <Text className="text-[13px] text-muted-foreground">{card.subtitle}</Text>
                  </View>
                  <View className="min-h-[42px] shrink-0 items-center justify-center rounded-full bg-primary px-inset">
                    <Text className="text-[14px] font-semibold text-primary-foreground">Play</Text>
                  </View>
                </View>
              </View>
            </PressScale>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
