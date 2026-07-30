import React, { useRef } from "react";
import { View, Text } from "react-native";
import { KeyboardAvoidingScrollView } from "@/components/ui/keyboard-avoiding-scroll-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Button } from "@/components/ui/button";
import { AuthForm } from "@/components/auth/auth-form";
import {
  ProfilePicker,
  type ProfilePickerMethods,
} from "@/components/auth/profile-picker";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useSessionStore } from "@/store/session-store";
import type { Profile } from "@/types/admin";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const iconOnPrimary = useThemeColor("primary-foreground");
  const profiles = useSessionStore((s) => s.profiles);
  const pickerRef = useRef<ProfilePickerMethods>(null);

  function handleNeedsReauth(profile: Profile) {
    useSessionStore.getState().prefillFromProfile(profile);
    pickerRef.current?.dismiss();
  }

  return (
    <View style={{ flex: 1, paddingTop: insets.top }} className="bg-background">
      <KeyboardAvoidingScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View className="w-full self-center " style={{ maxWidth: 480 }}>
          <View className="items-center gap-2">
            <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary border-continuous">
              <IconSymbol
                name="cross.case.fill"
                size={24}
                color={iconOnPrimary}
              />
            </View>
            <Text className="text-xl font-bold text-foreground">Tabibu</Text>
            <Text className="text-sm text-muted-foreground">
              Hospital Information System
            </Text>
          </View>

          <View className="overflow-hidden p-5">
            <AuthForm onSuccess={() => {}} />
          </View>

          {profiles.length > 0 ? (
            <Button
              variant="link"
              size="sm"
              className="h-auto min-h-0 p-0"
              textClassName="text-sm"
              onPress={() => pickerRef.current?.present()}
            >
              Select profile
            </Button>
          ) : null}
        </View>
      </KeyboardAvoidingScrollView>

      <ProfilePicker
        ref={pickerRef}
        context="login"
        onAdd={() => {}}
        onNeedsReauth={handleNeedsReauth}
      />
    </View>
  );
}
