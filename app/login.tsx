import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { entering } from "@/components/ui/animate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useSessionStore } from "@/store/session-store";
import { PERSONAS, DEMO_PASSWORD, type StaffPersona } from "@/lib/auth/personas";
import { DEPARTMENT_PRESETS } from "@/lib/departments";
import { cn } from "@/lib/utils";

const PRIMARY = "#7C3AED";

export default function LoginScreen() {
  const signIn = useSessionStore((s) => s.signIn);
  const { select } = useBreakpoint();

  const [selected, setSelected] = useState<StaffPersona | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cardWidth = select({ xs: "100%", sm: "48%" }) ?? "100%";

  function pick(persona: StaffPersona) {
    setSelected(persona);
    setUsername(persona.demoUsername);
    setPassword("");
    setError(null);
  }

  function back() {
    setSelected(null);
    setError(null);
  }

  function submit() {
    if (!selected) return;
    setSubmitting(true);
    const result = signIn(selected.id, username, password);
    setSubmitting(false);
    // On success the auth guard in app/_layout swaps to (tabs) automatically.
    if (!result.ok) setError(result.error);
  }

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full self-center gap-8" style={{ maxWidth: 480 }}>
            {/* Brand */}
            <View className="items-center gap-3">
              <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary">
                <IconSymbol name="cross.case.fill" size={28} color="#FFFFFF" />
              </View>
              <View className="items-center gap-1">
                <Text className="text-2xl font-bold text-foreground">Tabibu</Text>
                <Text className="text-sm text-muted-foreground">
                  Hospital Information System
                </Text>
              </View>
            </View>

            {selected ? (
              <Animated.View entering={entering.fadeIn} className="gap-5">
                <CredentialsForm
                  persona={selected}
                  username={username}
                  password={password}
                  error={error}
                  submitting={submitting}
                  onUsername={setUsername}
                  onPassword={setPassword}
                  onSubmit={submit}
                  onBack={back}
                />
              </Animated.View>
            ) : (
              <Animated.View entering={entering.fadeIn} className="gap-4">
                <View className="gap-1">
                  <Text className="text-lg font-semibold text-foreground">
                    Who&apos;s signing in?
                  </Text>
                  <Text className="text-sm text-muted-foreground">
                    Choose your station to continue.
                  </Text>
                </View>

                <View className="flex-row flex-wrap" style={{ gap: 16 }}>
                  {PERSONAS.map((persona) => (
                    <View key={persona.id} style={{ width: cardWidth as never }}>
                      <PersonaCard persona={persona} onPress={() => pick(persona)} />
                    </View>
                  ))}
                </View>
              </Animated.View>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PersonaCard({
  persona,
  onPress,
}: {
  persona: StaffPersona;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Sign in as ${persona.role}`}
      className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4 active:opacity-80"
    >
      <View className="h-11 w-11 items-center justify-center rounded-2xl bg-accent">
        <IconSymbol name={persona.sfSymbol as never} size={22} color={PRIMARY} />
      </View>
      <View className="flex-1">
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>{persona.role}</Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {persona.blurb}
        </Text>
      </View>
      <IconSymbol name="chevron.right" size={18} color="#9ca3af" />
    </Pressable>
  );
}

function CredentialsForm({
  persona,
  username,
  password,
  error,
  submitting,
  onUsername,
  onPassword,
  onSubmit,
  onBack,
}: {
  persona: StaffPersona;
  username: string;
  password: string;
  error: string | null;
  submitting: boolean;
  onUsername: (v: string) => void;
  onPassword: (v: string) => void;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const departmentLabel = DEPARTMENT_PRESETS[persona.department].label;

  return (
    <>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Choose a different station"
        className="flex-row items-center gap-1 self-start active:opacity-60"
      >
        <IconSymbol name="chevron.left" size={16} color={PRIMARY} />
        <Text className="text-sm font-medium text-primary">Different station</Text>
      </Pressable>

      {/* Selected persona summary */}
      <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <View className="h-11 w-11 items-center justify-center rounded-2xl bg-accent">
          <IconSymbol name={persona.sfSymbol as never} size={22} color={PRIMARY} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-semibold text-foreground">{persona.role}</Text>
          <Text className="text-xs text-muted-foreground">{departmentLabel}</Text>
        </View>
      </View>

      <View className="gap-4">
        <Input
          label="Username"
          leftIcon="person.fill"
          value={username}
          onChangeText={onUsername}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Your username"
          mono
          textContentType="username"
          returnKeyType="next"
        />
        <Input
          label="Password"
          leftIcon="lock.fill"
          value={password}
          onChangeText={onPassword}
          secureTextEntry
          placeholder="Your password"
          error={error ?? undefined}
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={onSubmit}
        />
      </View>

      <Button onPress={onSubmit} loading={submitting} className="w-full">
        Sign in
      </Button>

      <Text className="text-center text-xs text-muted-foreground">
        Demo password:{" "}
        <Text className={cn("font-mono text-muted-foreground")}>{DEMO_PASSWORD}</Text>
      </Text>
    </>
  );
}
