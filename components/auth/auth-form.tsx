import React, { useState } from "react";
import { View, Text } from "react-native";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { AuthField, AUTH_INPUT } from "./auth-field";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useSessionStore } from "@/store/session-store";
import { sheets } from "@/lib/sheets/runtime";
import { cn } from "@/lib/cn";

interface AuthFormProps {
  onSuccess: (profileId: string) => void;
  /** The server line's "Set up / Change". Defaults to opening the global
   * profile sheet on its server step (connect-only) — the login screen's
   * case. Inside that sheet, the sheet passes its own step navigation. */
  onChangeServer?: () => void;
}

export function AuthForm({ onSuccess, onChangeServer }: AuthFormProps) {
  const backendUrl = useSessionStore((s) => s.authBackendUrl);
  const installLabel = useSessionStore((s) => s.authInstallLabel);
  const username = useSessionStore((s) => s.authUsername);
  const setUsername = useSessionStore((s) => s.setAuthUsername);
  const addProfile = useSessionStore((s) => s.addProfile);

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const iconMuted = useThemeColor("muted-foreground");
  const hasServer = !!backendUrl;

  async function submit() {
    if (!backendUrl) return;
    setSubmitting(true);
    setError(null);
    const result = await addProfile(backendUrl, username, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSuccess(result.profileId);
  }

  return (
    <View className="gap-5">
      <AuthField label="Username">
        <Input
          {...AUTH_INPUT}
          startContent={
            <IconSymbol name="person.fill" size={18} color={iconMuted} />
          }
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter username"
          textContentType="username"
          returnKeyType="next"
          editable={hasServer}
          accessibilityLabel="Username"
          isRequired
        />
      </AuthField>

      <AuthField label="Password">
        <PasswordInput
          {...AUTH_INPUT}
          value={password}
          onChangeText={setPassword}
          placeholder="Enter password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={hasServer}
          isRequired
          errorMessage={error ?? undefined}
        />
      </AuthField>

      <HapticPressable
        glass
        interactive
        hapticsDisabled={false}
        onPress={submit}
        loading={submitting}
        disabled={!hasServer}
        className="mt-1 h-12 w-full flex-row items-center justify-center gap-2"
        backgroundColor="primary"
        radius={16}
      >
        <Text
          className={cn(
            "text-base font-semibold",
            hasServer ? "text-white" : "text-muted-foreground",
          )}
        >
          Sign in
        </Text>
      </HapticPressable>

      {/* The installation this sign-in goes to — one quiet line, since it's
          set once per device and rarely changed. */}
      <View className="flex-row flex-wrap items-center justify-center gap-x-1.5">
        <View
          className={
            hasServer
              ? "h-2 w-2 rounded-full bg-success"
              : "h-2 w-2 rounded-full bg-warning"
          }
        />
        <Text className="text-sm text-muted-foreground">
          {hasServer ? `Connected to ${installLabel}` : "No server configured"}
        </Text>
        <Button
          variant="link"
          size="sm"
          className="h-auto min-h-0 p-0"
          textClassName="text-sm"
          onPress={
            onChangeServer ??
            (() => sheets.open("auth.server", { connectOnly: "1" }))
          }
        >
          {hasServer ? "Change" : "Set up"}
        </Button>
      </View>
    </View>
  );
}
