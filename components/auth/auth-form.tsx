import React, { useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Label } from "@/components/ui/label";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useSessionStore } from "@/store/session-store";

interface AuthFormProps {
  onSuccess: (profileId: string) => void;
}

export function AuthForm({ onSuccess }: AuthFormProps) {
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
      <View className="gap-2">
        <Label>
          <Label.Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Username
          </Label.Text>
        </Label>
        <Input
          startContent={
            <IconSymbol name="person.fill" size={18} color={iconMuted} />
          }
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter username"
          variant="card"
          textContentType="username"
          returnKeyType="next"
          editable={hasServer}
          accessibilityLabel="Username"
          isRequired
        />
      </View>

      <View className="gap-2">
        <Label>
          <Label.Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Password
          </Label.Text>
        </Label>
        <PasswordInput
          value={password}
          onChangeText={setPassword}
          placeholder="Enter password"
          variant="card"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={hasServer}
          isRequired
          errorMessage={error ?? undefined}
        />
      </View>

      <Button
        onPress={submit}
        loading={submitting}
        disabled={!hasServer}
        className="w-full"
        size="md"
        haptic
      >
        Sign in
      </Button>
      <View className="w-full gap-4 items-center justify-between">
        <Text className="text-sm text-muted-foreground">
          {hasServer ? `Connected to ${installLabel}` : "No server configured"}
        </Text>
        <Button
          variant="link"
          size="sm"
          className="h-auto min-h-0 p-0"
          textClassName="text-sm"
          onPress={() => router.push("/change-url")}
        >
          Change URL
        </Button>
      </View>
    </View>
  );
}
