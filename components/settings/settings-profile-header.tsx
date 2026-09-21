import { View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";

const AVATAR_SIZE = 88;
const CAMERA_BUTTON_SIZE = 32;

export interface SettingsProfileHeaderProps {
  given?: string;
  family?: string;
  photoUrl?: string;
}

/**
 * Rendered via ScreenLayoutConfig.headerExtra on the Settings home screen —
 * gets the existing fade + height-collapse animation `headerExtra` already
 * has (screen-header-row.tsx) for free as the user scrolls, rather than a
 * bespoke morph-into-title-icon effect (that would need a new leading-icon
 * slot on ScreenTitleMobile, a component shared by every screen — kept out
 * of scope for now).
 */
export function SettingsProfileHeader({
  given,
  family,
  photoUrl,
}: SettingsProfileHeaderProps) {
  const primaryColor = useThemeColor("primary");
  const primaryForeground = useThemeColor("primary-foreground");
  const borderColor = useThemeColor("background");

  return (
    <View className="items-center py-2">
      <View style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}>
        <Avatar
          given={given}
          family={family}
          photoUrl={photoUrl}
          dimensions={AVATAR_SIZE}
          size="xl"
        />
        {/* No functionality yet — wired up once photo upload exists. */}
        <HapticPressable
          onPress={() => {}}
          accessibilityRole="button"
          accessibilityLabel="Change profile picture"
          className="items-center justify-center rounded-full"
          style={{
            position: "absolute",
            bottom: -2,
            right: -2,
            width: CAMERA_BUTTON_SIZE,
            height: CAMERA_BUTTON_SIZE,
            borderRadius: CAMERA_BUTTON_SIZE / 2,
            backgroundColor: primaryColor,
            borderWidth: 2,
            borderColor,
          }}
        >
          <IconSymbol name="camera.fill" size={15} color={primaryForeground} />
        </HapticPressable>
      </View>
    </View>
  );
}
