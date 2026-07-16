import React from "react";
import { View, Text, Pressable } from "react-native";
import { KeyboardAvoidingScrollView } from "@/components/ui/keyboard-avoiding-scroll-view";
import { router } from "expo-router";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { AuthForm } from "@/components/auth/auth-form";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useModalInsets } from "@/hooks/use-modal-insets";

export default function AddProfileScreen() {
  const iconMuted = useThemeColor("muted-foreground");
  const { top } = useModalInsets();

  return (
    <View style={{ flex: 1, marginTop: top }} className="bg-background">
      <View className="flex-row items-center justify-between border-b border-border px-5 py-4">
        <Text className="text-base font-bold text-foreground">Add profile</Text>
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
          <AuthForm onSuccess={() => router.back()} />
        </View>
      </KeyboardAvoidingScrollView>
    </View>
  );
}
