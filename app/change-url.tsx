import React from "react";
import { View, Text, Pressable } from "react-native";
import { KeyboardAvoidingScrollView } from "@/components/ui/keyboard-avoiding-scroll-view";
import { router } from "expo-router";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { BackendUrlStep } from "@/components/auth/backend-url-step";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useSessionStore } from "@/store/session-store";
import { useModalInsets } from "@/hooks/use-modal-insets";

export default function ChangeUrlScreen() {
  const iconMuted = useThemeColor("muted-foreground");
  const backendUrl = useSessionStore((s) => s.authBackendUrl);
  const setBackendUrl = useSessionStore((s) => s.setAuthBackendUrl);
  const { top } = useModalInsets();
  return (
    <View style={{ flex: 1, marginTop: top }} className="bg-background">
      <View className="flex-row items-center justify-between border-b border-border px-5 py-4">
        <Text className="text-base font-bold text-foreground">
          Installation URL
        </Text>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close"
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card"
        >
          <IconSymbol name="xmark" size={15} color={iconMuted} />
        </Pressable>
      </View>

      <KeyboardAvoidingScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View className="w-full self-center" style={{ maxWidth: 480 }}>
          <BackendUrlStep
            initialUrl={backendUrl ?? undefined}
            onContinue={(url) => {
              setBackendUrl(url);
              router.back();
            }}
          />
        </View>
      </KeyboardAvoidingScrollView>
    </View>
  );
}
