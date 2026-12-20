import { Image } from "expo-image";
import { useEffect, useMemo, useRef } from "react";
import { Animated, PanResponder, View } from "react-native";
import Reanimated, {
  Easing as ReanimatedEasing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import { catalog, clamp01, type DecorItem, isDecorKind } from "@/lib/decor";

const BOY_SPRITE = require("../../assets/characters/boy_guitar_chair.png");
const GIRL_SPRITE = require("../../assets/characters/girl_knitting_sofa.png");
const HUG_SPRITES = [
  { source: require("../../assets/characters/couple_hugging.png"), aspect: 366 / 868 },
  { source: require("../../assets/characters/couple_hugging_2.png"), aspect: 465 / 1098 },
  { source: require("../../assets/characters/couple_hugging_3.png"), aspect: 489 / 1152 },
] as const;

type Props = {
  width: number;
  height: number;
  decor: DecorItem[];
  editing: boolean;
  onMove: (id: string, x: number, y: number) => void;
  meName?: string;
  partnerName?: string;
  partnerOnline?: boolean;
  hugging?: boolean;
  hugVariant?: number;
};

/** The living room: the painted room with each piece of furniture and both people in it. */
export function Room({ width, height, decor, editing, onMove, meName, partnerName, partnerOnline, hugging = false, hugVariant = 0 }: Props) {
  // Pieces lower in the room stand in front of those behind them.
  const ordered = useMemo(() => [...decor].sort((a, b) => a.y - b.y), [decor]);
  const back = ordered.filter((item) => item.y <= 0.84);
  const front = ordered.filter((item) => item.y > 0.84);

  const seatedOpacity = useSharedValue(1);
  const hugOpacity = useSharedValue(0);
  const hugScale = useSharedValue(0.92);
  const hugSway = useSharedValue(0);
  const heartRise = useSharedValue(0);

  useEffect(() => {
    seatedOpacity.value = withTiming(hugging ? 0 : 1, {
      duration: 360,
      easing: ReanimatedEasing.inOut(ReanimatedEasing.quad),
    });
    hugOpacity.value = withTiming(hugging ? 1 : 0, {
      duration: 400,
      easing: ReanimatedEasing.out(ReanimatedEasing.cubic),
    });

    if (!hugging) {
      hugScale.value = withTiming(0.92, { duration: 250 });
      hugSway.value = 0;
      heartRise.value = 0;
      return;
    }

    hugScale.value = withSpring(1, { damping: 14, stiffness: 120 });
    heartRise.value = 0;
    heartRise.value = withTiming(1, {
      duration: 3800,
      easing: ReanimatedEasing.out(ReanimatedEasing.quad),
    });

    if (hugVariant === 1) {
      hugSway.value = withRepeat(
        withSequence(
          withTiming(2, { duration: 900, easing: ReanimatedEasing.inOut(ReanimatedEasing.sin) }),
          withTiming(-2, { duration: 1800, easing: ReanimatedEasing.inOut(ReanimatedEasing.sin) }),
          withTiming(0, { duration: 900, easing: ReanimatedEasing.inOut(ReanimatedEasing.sin) }),
        ),
        -1,
        false,
      );
    } else if (hugVariant === 2) {
      hugScale.value = withRepeat(
        withSequence(
          withTiming(1.04, { duration: 750, easing: ReanimatedEasing.inOut(ReanimatedEasing.sin) }),
          withTiming(1, { duration: 750, easing: ReanimatedEasing.inOut(ReanimatedEasing.sin) }),
        ),
        -1,
        false,
      );
    }
  }, [heartRise, hugOpacity, hugScale, hugSway, hugVariant, hugging, seatedOpacity]);

  const seatedStyle = useAnimatedStyle(() => ({
    opacity: seatedOpacity.value,
  }));

  const hugStyle = useAnimatedStyle(() => ({
    opacity: hugOpacity.value,
    transform: [{ scale: hugScale.value }, { rotate: `${hugSway.value}deg` }],
  }));

  const heartStyle = useAnimatedStyle(() => {
    const p = heartRise.value;
    const opacity = p < 0.2 ? p * 5 : p > 0.8 ? (1 - p) * 5 : 1;
    return {
      opacity,
      transform: [{ translateY: 12 - p * 64 }],
    };
  });

  const activeHug = HUG_SPRITES[((hugVariant % HUG_SPRITES.length) + HUG_SPRITES.length) % HUG_SPRITES.length];
  const hugHeight = width * 0.62;
  const hugWidth = hugHeight * activeHug.aspect;

  return (
    <View style={{ width, height }}>
      <Image
        source={require("../../assets/room_empty.jpg")}
        style={{ width, height }}
        contentFit="cover"
        accessibilityLabel="Your living room at night, lit by a violet neon strip, with a window onto the city"
      />
      {back.map((item) => (isDecorKind(item.kind) ? <Piece key={item.id} item={item} width={width} height={height} editing={editing} onMove={onMove} /> : null))}

      <Reanimated.View pointerEvents="none" style={[{ position: "absolute", left: 0, top: 0, width, height }, seatedStyle]}>
        <RoomPerson
          source={BOY_SPRITE}
          label={meName || "You"}
          x={0.25}
          y={0.89}
          scale={0.43}
          aspect={739 / 823}
          width={width}
          height={height}
          present
        />
        <RoomPerson
          source={GIRL_SPRITE}
          label={partnerName || "Partner"}
          x={0.74}
          y={0.88}
          scale={0.5}
          aspect={873 / 680}
          width={width}
          height={height}
          present={Boolean(partnerOnline)}
        />
      </Reanimated.View>

      <Reanimated.View
        pointerEvents="none"
        accessible={hugging}
        accessibilityLabel="Both of you hugging"
        style={[
          {
            position: "absolute",
            left: 0.5 * width - hugWidth / 2,
            top: 0.91 * height - hugHeight,
            width: hugWidth,
            height: hugHeight,
            alignItems: "center",
          },
          hugStyle,
        ]}
      >
        <Image source={activeHug.source} style={{ width: hugWidth, height: hugHeight }} contentFit="contain" />
        <Reanimated.View
          style={[
            {
              position: "absolute",
              top: -16,
              flexDirection: "row",
              gap: 18,
            },
            heartStyle,
          ]}
        >
          <Text style={{ fontSize: 18, color: "#f9a8d4" }}>{hugVariant === 2 ? "✦" : "♡"}</Text>
          <Text style={{ fontSize: 22, color: "#c4b5fd" }}>♡</Text>
          <Text style={{ fontSize: 16, color: "#fde68a" }}>{hugVariant === 2 ? "✦" : "♡"}</Text>
        </Reanimated.View>
      </Reanimated.View>

      {front.map((item) => (isDecorKind(item.kind) ? <Piece key={item.id} item={item} width={width} height={height} editing={editing} onMove={onMove} /> : null))}
    </View>
  );
}

function RoomPerson({
  source,
  label,
  x,
  y,
  scale,
  aspect,
  width,
  height,
  present,
}: {
  source: number;
  label: string;
  x: number;
  y: number;
  scale: number;
  aspect: number;
  width: number;
  height: number;
  present: boolean;
}) {
  const charWidth = width * scale;
  const charHeight = charWidth / aspect;

  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityLabel={label}
      style={{
        position: "absolute",
        left: x * width - charWidth / 2,
        top: y * height - charHeight,
        width: charWidth,
        height: charHeight,
        alignItems: "center",
      }}
    >
      <Image source={source} style={{ width: charWidth, height: charHeight }} contentFit="contain" />
      <View
        style={{
          position: "absolute",
          bottom: -22,
          flexDirection: "row",
          alignItems: "center",
          gap: 5,
          paddingHorizontal: 8,
          paddingVertical: 2,
          borderRadius: 999,
          backgroundColor: "rgba(11, 13, 36, 0.78)",
          borderWidth: 1,
          borderColor: present ? "rgba(52, 211, 153, 0.55)" : "rgba(148, 163, 184, 0.3)",
        }}
      >
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 999,
            backgroundColor: present ? "#34d399" : "#94a3b8",
          }}
        />
        <Text className="text-[11px] font-medium text-foreground" numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}

function Piece({ item, width, height, editing, onMove }: { item: DecorItem; width: number; height: number; editing: boolean; onMove: Props["onMove"] }) {
  const def = catalog[item.kind as keyof typeof catalog];
  const w = def.width * width;
  const h = w / def.aspect;
  const pan = useRef(new Animated.ValueXY()).current;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => editing,
        onMoveShouldSetPanResponder: () => editing,
        onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
        onPanResponderRelease: (_, g) => {
          pan.setValue({ x: 0, y: 0 });
          onMove(item.id, Math.min(0.95, Math.max(0.05, clamp01(item.x + g.dx / width))), Math.min(1, Math.max(0.25, item.y + g.dy / height)));
        },
        onPanResponderTerminate: () => pan.setValue({ x: 0, y: 0 }),
      }),
    [editing, item.id, item.x, item.y, width, height, onMove, pan],
  );
  return (
    <Animated.View
      {...responder.panHandlers}
      accessible
      accessibilityLabel={def.title}
      accessibilityHint={editing ? "Drag to move" : undefined}
      style={{ position: "absolute", left: item.x * width - w / 2, top: item.y * height - h, width: w, height: h, transform: pan.getTranslateTransform() }}
    >
      <Image source={def.image} style={{ width: w, height: h }} contentFit="contain" />
    </Animated.View>
  );
}
