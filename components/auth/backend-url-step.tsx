import React, { useState } from "react";
import { View, Text } from "react-native";
import { Input } from "@/components/ui/input";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { normalizeBackendUrl } from "@/lib/auth/profile";
import { getSessionClient } from "@/lib/api/session-client";
import { health } from "@/lib/api/auth";
import { useThemeColor } from "@/hooks/use-theme-color";

interface BackendUrlStepProps {
  onBack?: () => void;
  onContinue: (backendUrl: string) => void;
  initialUrl?: string;
}

export function BackendUrlStep({
  onBack,
  onContinue,
  initialUrl,
}: BackendUrlStepProps) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const iconPrimary = useThemeColor("primary");
  const iconMuted = useThemeColor("muted-foreground");

  async function connect() {
    const normalized = normalizeBackendUrl(url);
    if (!normalized) {
      setError("Enter a valid server URL (e.g. https://clinic.tabibu.app).");
      return;
    }

    setError(null);
    setChecking(true);
    const reachable = await health(getSessionClient(normalized, {}));
    setChecking(false);

    if (!reachable) {
      setError("Can't reach that server. Check the URL and try again.");
      return;
    }

    onContinue(normalized);
  }

  return (
    <View className="gap-5">
      {onBack ? (
        <HapticPressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to profiles"
          className="flex-row items-center gap-1 self-start px-1 active:opacity-60"
        >
          <IconSymbol name="chevron.left" size={16} color={iconMuted} />
          <Text className="text-sm text-primary">Back</Text>
        </HapticPressable>
      ) : null}

      <View className="items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-accent border-continuous">
          <IconSymbol name="link" size={22} color={iconPrimary} />
        </View>
        <View className="items-center gap-1">
          <Text className="text-lg font-semibold text-foreground">
            Installation URL
          </Text>
          <Text className="text-center text-sm text-muted-foreground">
            Enter your hospital&apos;s Tabibu server address. Ask your IT
            administrator if you&apos;re not sure.
          </Text>
        </View>
      </View>

      <View className="gap-2">
        <Input
          startContent={<IconSymbol name="link" size={18} color={iconMuted} />}
          value={url}
          onChangeText={(text) => {
            setUrl(text);
            if (error) setError(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://clinic.tabibu.app"
          variant="card"
          returnKeyType="go"
          onSubmitEditing={connect}
          accessibilityLabel="Server URL"
          isRequired
          errorMessage={error ?? undefined}
        />
      </View>

      <HapticPressable
        glass
        interactive
        hapticsDisabled={false}
        onPress={connect}
        loading={checking}
        className="w-full rounded-md h-11 flex flex-row items-center justify-center gap-2"
        backgroundColor="primary"
        radius={12}
      >
        <Text className="text-white font-semibold text-base">Connect</Text>
      </HapticPressable>
    </View>
  );
}
