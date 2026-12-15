import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/ui/button";
import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { SsoButtons } from "@/components/auth/sso-buttons";
import { profileSheet } from "@/components/auth/profile-sheet";
import { useSessionStore } from "@/store/session-store";

export default function LoginScreen() {
  const profiles = useSessionStore((s) => s.profiles);
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your facility's Tabibu."
      panelTitle="Care, connected."
      panelSubtitle="Patients, visits, orders and billing — one record, every department."
      footer={
        <View className="items-center gap-4">
          {profiles.length > 0 ? (
            <Button
              variant="link"
              size="sm"
              className="h-auto min-h-0 p-0"
              textClassName="text-sm"
              onPress={() => profileSheet.open()}
            >
              Select profile
            </Button>
          ) : null}
          <View className="flex-row items-center gap-1.5">
            <Text className="text-sm text-muted-foreground">
              New to Tabibu?
            </Text>
            <Button
              variant="link"
              size="sm"
              className="h-auto min-h-0 p-0"
              textClassName="text-sm font-semibold"
              onPress={() => router.push("/auth/signup")}
            >
              Create account
            </Button>
          </View>
        </View>
      }
    >
      <SsoButtons verb="Sign in" />
      <AuthForm onSuccess={() => {}} />
    </AuthShell>
  );
}
