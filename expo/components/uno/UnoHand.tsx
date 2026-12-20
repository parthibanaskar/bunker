import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import type { UnoCard } from "@/lib/uno";

import { UnoCardFace } from "./UnoIcons";

interface FanSlot {
  x: number;
  y: number;
  angle: number;
  z: number;
}

interface CardSlotProps {
  card: UnoCard;
  slot: FanSlot;
  cardW: number;
  cardH: number;
  playable: boolean;
  isMyTurn: boolean;
  dealDelayMs: number;
  dealKey: number;
  onPlay: (card: UnoCard) => void;
}

function computeSlots(count: number, areaWidth: number): { cardW: number; cardH: number; slots: FanSlot[] } {
  const safeW = Math.max(280, areaWidth);
  const cardW = count > 11 ? 62 : 70;
  const cardH = count > 11 ? 90 : 100;
  if (count === 0) {
    return { cardW, cardH, slots: [] };
  }
  const maxSpan = safeW - 24;
  const idealStep = count > 1 ? Math.min(36, (maxSpan - cardW) / (count - 1)) : 0;
  const totalW = cardW + idealStep * (count - 1);
  const startX = (safeW - totalW) * 0.5;
  const mid = (count - 1) * 0.5;
  const maxAngle = Math.min(22, count * 2.4);

  const slots: FanSlot[] = [];
  for (let i = 0; i < count; i++) {
    const norm = mid === 0 ? 0 : (i - mid) / mid;
    const x = startX + i * idealStep;
    const angle = norm * maxAngle;
    const arcDrop = norm * norm * (count > 3 ? 22 : 6);
    slots.push({ x, y: 18 + arcDrop, angle, z: i + 1 });
  }
  return { cardW, cardH, slots };
}

function DraggableHandCard({
  card,
  slot,
  cardW,
  cardH,
  playable,
  isMyTurn,
  dealDelayMs,
  dealKey,
  onPlay,
}: CardSlotProps) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const dragging = useSharedValue(0);
  const slotX = useSharedValue(slot.x);
  const slotY = useSharedValue(slot.y);
  const slotAngle = useSharedValue(slot.angle);
  const dealProg = useSharedValue(0);
  const liftY = useSharedValue(isMyTurn && playable ? -15 : 0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dealtRoundRef = useRef<number>(-1);
  const [elevated, setElevated] = useState(false);

  useEffect(() => {
    slotX.value = withSpring(slot.x, { damping: 16, stiffness: 200 });
    slotY.value = withSpring(slot.y, { damping: 16, stiffness: 200 });
    slotAngle.value = withSpring(slot.angle, { damping: 16, stiffness: 200 });
  }, [slot.angle, slot.x, slot.y, slotAngle, slotX, slotY]);

  useEffect(() => {
    liftY.value = withSpring(isMyTurn && playable ? -15 : 0, { damping: 15, stiffness: 240 });
  }, [isMyTurn, liftY, playable]);

  useEffect(() => {
    if (dealtRoundRef.current === dealKey) {
      return;
    }
    dealtRoundRef.current = dealKey;
    dealProg.value = 0;
    dealProg.value = withDelay(
      dealDelayMs,
      withTiming(1, { duration: 260, easing: Easing.out(Easing.back(1.25)) })
    );
  }, [dealDelayMs, dealKey, dealProg]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerPlaySnap = useCallback(
    (targetDeltaX: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setElevated(true);
      tx.value = withTiming(targetDeltaX, { duration: 130, easing: Easing.out(Easing.back(1.4)) });
      ty.value = withTiming(-185, { duration: 135, easing: Easing.out(Easing.back(1.4)) });
      timerRef.current = setTimeout(() => {
        tx.value = 0;
        ty.value = 0;
        dragging.value = 0;
        setElevated(false);
        onPlay(card);
      }, 125);
    },
    [card, dragging, onPlay, tx, ty]
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(isMyTurn && playable)
        .minDistance(7)
        .runOnJS(true)
        .onStart(() => {
          dragging.value = 1;
          setElevated(true);
        })
        .onUpdate((e) => {
          tx.value = e.translationX;
          ty.value = e.translationY;
        })
        .onEnd((e) => {
          const tossed = e.translationY < -62 || e.velocityY < -620;
          if (tossed) {
            triggerPlaySnap(tx.value * 0.45);
            return;
          }
          dragging.value = 0;
          setElevated(false);
          tx.value = withSpring(0, { damping: 14, stiffness: 260 });
          ty.value = withSpring(0, { damping: 14, stiffness: 260 });
        }),
    [dragging, isMyTurn, playable, triggerPlaySnap, tx, ty]
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        .enabled(isMyTurn && playable)
        .runOnJS(true)
        .onEnd((_e, success) => {
          if (success) {
            triggerPlaySnap(0);
          }
        }),
    [isMyTurn, playable, triggerPlaySnap]
  );

  const combinedGesture = useMemo(
    () => Gesture.Exclusive(panGesture, tapGesture),
    [panGesture, tapGesture]
  );

  const animStyle = useAnimatedStyle(() => {
    const dealY = (1 - dealProg.value) * -140;
    const dealScale = 0.55 + dealProg.value * 0.45;
    const rawTilt = tx.value * 0.14;
    const dragTilt = rawTilt < -18 ? -18 : rawTilt > 18 ? 18 : rawTilt;
    const activeAngle = dragging.value > 0.5 ? dragTilt : slotAngle.value * dealProg.value;
    const dragScale = dragging.value > 0.5 ? 1.09 : 1;
    return {
      position: "absolute",
      left: slotX.value,
      top: slotY.value,
      zIndex: dragging.value > 0.5 ? 400 : slot.z,
      opacity: dealProg.value,
      transform: [
        { translateX: tx.value },
        { translateY: ty.value + liftY.value + dealY },
        { rotate: `${activeAngle}deg` },
        { scale: dealScale * dragScale },
      ],
    };
  });

  const facePlayable = !isMyTurn || playable;
  const faceGlow = isMyTurn && playable;

  return (
    <GestureDetector gesture={combinedGesture}>
      <Animated.View style={[animStyle, elevated ? { zIndex: 450 } : null]}>
        <UnoCardFace
          card={card}
          width={cardW}
          height={cardH}
          playable={facePlayable}
          highlighted={faceGlow}
        />
      </Animated.View>
    </GestureDetector>
  );
}

/** Fanned bottom arc of cards with lift/glow on playable cards, dim on unplayable cards, and drag-or-tap play. */
export function UnoHand({
  cards,
  isMyTurn,
  canPlayIds,
  dealKey,
  onPlayCard,
}: {
  cards: readonly UnoCard[];
  isMyTurn: boolean;
  canPlayIds: ReadonlySet<string>;
  dealKey: number;
  onPlayCard: (card: UnoCard) => void;
}) {
  const [width, setWidth] = useState(356);

  const onLayout = (e: LayoutChangeEvent) => {
    const nextW = e.nativeEvent.layout.width;
    if (nextW > 120) {
      setWidth(nextW);
    }
  };

  const { cardW, cardH, slots } = useMemo(
    () => computeSlots(cards.length, width),
    [cards.length, width]
  );

  return (
    <View
      onLayout={onLayout}
      style={{
        width: "100%",
        height: 152,
        position: "relative",
        overflow: "visible",
      }}
    >
      {cards.map((card, i) => {
        const slot = slots[i] ?? { x: 0, y: 18, angle: 0, z: i + 1 };
        return (
          <DraggableHandCard
            key={card.id}
            card={card}
            slot={slot}
            cardW={cardW}
            cardH={cardH}
            playable={canPlayIds.has(card.id)}
            isMyTurn={isMyTurn}
            dealDelayMs={Math.min(i, 7) * 55}
            dealKey={dealKey}
            onPlay={onPlayCard}
          />
        );
      })}
    </View>
  );
}
