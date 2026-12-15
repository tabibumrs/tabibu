import React, { type ReactNode } from "react";
import { Text, View } from "react-native";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";
import { AppleIcon, GoogleIcon } from "./brand-icons";

/** Placeholder until SSO and passkeys are wired to the backend. */
function comingSoon(method: string) {
  toast.info(`${method} sign-in is coming soon`, {
    description: "Use your username and password for now.",
  });
}

/**
 * Apple, Google and passkey sign-in, above an "or" rule — the auth
 * screens' alternative to the username/password form. UI only for now:
 * every button shows a "coming soon" toast.
 */
export function SsoButtons({ verb = "Continue" }: { verb?: string }) {
  const foreground = useThemeColor("foreground");

  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <SsoButton
          grow
          label="Apple"
          icon={<AppleIcon size={17} color={foreground} />}
          onPress={() => comingSoon("Apple")}
        />
        <SsoButton
          grow
          label="Google"
          icon={<GoogleIcon size={17} />}
          onPress={() => comingSoon("Google")}
        />
      </View>
      <SsoButton
        label={`${verb} with a passkey`}
        icon={
          <IconSymbol
            name="person.badge.key.fill"
            size={18}
            color={foreground}
          />
        }
        onPress={() => comingSoon("Passkey")}
      />
      <View className="flex-row items-center gap-3 py-2">
        <View className="h-px flex-1 bg-border" />
        <Text className="text-sm text-muted-foreground">or</Text>
        <View className="h-px flex-1 bg-border" />
      </View>
    </View>
  );
}

function SsoButton({
  label,
  icon,
  onPress,
  grow,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
  /** Share a row's width with a sibling (`flex-1` would collapse the
   * height of a button stacked in a column instead). */
  grow?: boolean;
}) {
  return (
    <HapticPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        "h-12 flex-row items-center justify-center gap-2.5 rounded-2xl border border-border bg-card dark:bg-background",
        grow && "flex-1",
      )}
    >
      {icon}
      <Text className="text-base font-medium text-foreground">{label}</Text>
    </HapticPressable>
  );
}
