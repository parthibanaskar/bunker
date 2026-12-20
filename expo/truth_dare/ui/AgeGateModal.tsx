import { Modal, View } from "react-native";

import { Text } from "@/components/ui/Text";

import { MODE_THEMES, TD_FONTS, type TruthDareModeId } from "../config/theme";
import { ChunkyPartyButton } from "./ChunkyPartyButton";

/** One-time 18+ confirmation gate before unlocking Flirty or Dark modes. */
export function AgeGateModal({
  targetMode,
  onConfirm,
  onCancel,
}: {
  targetMode: TruthDareModeId | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!targetMode) return null;
  const spec = MODE_THEMES[targetMode];

  return (
    <Modal transparent animationType="fade" visible={targetMode !== null}>
      <View className="flex-1 items-center justify-center bg-black/80 px-6">
        <View
          className="w-full max-w-[360px] gap-4 p-6"
          style={{
            backgroundColor: spec.background,
            borderRadius: 26,
            borderWidth: 2,
            borderColor: spec.primary,
            shadowColor: spec.primary,
            shadowOpacity: 0.55,
            shadowRadius: 24,
          }}
        >
          <View className="items-center gap-1.5">
            <Text className="text-[36px]">{spec.icon}</Text>
            <Text style={{ fontFamily: TD_FONTS.heading, fontSize: 24, fontWeight: "700", color: spec.text }}>
              {spec.title} Mode (18+)
            </Text>
            <Text
              className="text-center"
              style={{ fontFamily: TD_FONTS.body, fontSize: 13, lineHeight: 20, color: spec.muted }}
            >
              This mode is for adults aged 18+ only. Every card respects boundaries — Skip &amp; Not Comfortable are always free with zero penalty.
            </Text>
          </View>

          <View className="gap-2.5">
            <ChunkyPartyButton
              label="I AM 18 OR OLDER"
              color={spec.primary}
              bottomColor={spec.primaryDark}
              textColor={spec.id === "dark" ? "#FFFFFF" : "#14123A"}
              onPress={onConfirm}
            />
            <ChunkyPartyButton
              label="Stay in Normal (13+)"
              color="rgba(255,255,255,0.12)"
              bottomColor="rgba(0,0,0,0.45)"
              textColor="#FFFFFF"
              small
              onPress={onCancel}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
