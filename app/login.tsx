import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  type DimensionValue,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated from "react-native-reanimated";
import { entering } from "@/components/ui/animate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useSessionStore } from "@/store/session-store";
import { PERSONAS, DEMO_PASSWORD, type StaffPersona } from "@/lib/auth/personas";
import { DEPARTMENT_PRESETS } from "@/lib/departments";
import { cn } from "@/lib/utils";

const ICON_PRIMARY = "#7C3AED";
const ICON_MUTED = "#a1a1aa";

const FIELD_CLASS = "rounded-xl border-border bg-card";

function FieldLabel({ children }: { children: string }) {
  return (
    <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </Text>
  );
}

export default function LoginScreen() {
  const signIn = useSessionStore((s) => s.signIn);
  const { select } = useBreakpoint();

  const [selected, setSelected] = useState<StaffPersona | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cardWidth = (select({ xs: "100%", sm: "48%" }) ?? "100%") as DimensionValue;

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
          <View className="w-full self-center gap-14" style={{ maxWidth: 800 }}>
            <View className="items-center gap-2">
              <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary">
                <IconSymbol name="cross.case.fill" size={24} color="#FFFFFF" />
              </View>
              <Text className="text-xl font-bold text-foreground">Tabibu</Text>
              {!selected ? (
                <Text className="text-sm text-muted-foreground">
                  Hospital Information System
                </Text>
              ) : null}
            </View>

            {selected ? (
              <Animated.View entering={entering.fadeIn}>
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

                <View className="flex-row flex-wrap" style={{ gap: 24 }}>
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
    <HapticPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Sign in as ${persona.role}`}
      className="flex-row items-center gap-3 rounded-xl border border-border bg-background p-3.5 active:opacity-80"
    >
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
        <IconSymbol name={persona.sfSymbol as never} size={20} color={ICON_PRIMARY} />
      </View>
      <View className="flex-1">
        <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
          {persona.role}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={2}>
          {persona.blurb}
        </Text>
      </View>
      <IconSymbol name="chevron.right" size={16} color={ICON_MUTED} />
    </HapticPressable>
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
  const [showPassword, setShowPassword] = useState(false);
  const departmentLabel = DEPARTMENT_PRESETS[persona.department].label;

  return (
    <View className="gap-3">
      <HapticPressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Choose a different station"
        className="flex-row items-center gap-1 self-start px-1 active:opacity-60"
      >
        <IconSymbol name="chevron.left" size={16} color={ICON_MUTED} />
        <Text className="text-sm text-primary">Different station</Text>
      </HapticPressable>

      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-accent">
            <IconSymbol name={persona.sfSymbol as never} size={22} color={ICON_PRIMARY} />
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-foreground">{persona.role}</Text>
            <Text className="text-sm text-muted-foreground">{departmentLabel}</Text>
          </View>
        </View>

        <View className="gap-5 p-5">
          <View className="gap-2">
            <FieldLabel>Username</FieldLabel>
            <Input
              leadingIcon={<IconSymbol name="person.fill" size={18} color={ICON_MUTED} />}
              value={username}
              onChangeText={onUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Enter username"
              className={FIELD_CLASS}
              textContentType="username"
              returnKeyType="next"
            />
          </View>

          <View className="gap-2">
            <FieldLabel>Password</FieldLabel>
            <Input
              leadingIcon={<IconSymbol name="lock.fill" size={18} color={ICON_MUTED} />}
              trailingIcon={
                <Pressable
                  onPress={() => setShowPassword((v) => !v)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                  hitSlop={8}
                  className="min-h-8 min-w-8 items-center justify-center"
                >
                  <IconSymbol
                    name={showPassword ? "eye.fill" : "eye.slash"}
                    size={18}
                    color={ICON_MUTED}
                  />
                </Pressable>
              }
              value={password}
              onChangeText={onPassword}
              secureTextEntry={!showPassword}
              placeholder="Enter password"
              className={cn(FIELD_CLASS, error && "border-destructive")}
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={onSubmit}
            />
            {error ? (
              <Text className="text-sm text-destructive">{error}</Text>
            ) : null}
          </View>

          <View className="gap-3 pt-1">
            <Button
              onPress={onSubmit}
              loading={submitting}
              className="w-full"
              size="lg"
              children="Sign in"
            />

            <View className="items-center rounded-xl bg-muted px-3 py-2.5">
              <Text className="text-xs text-muted-foreground">
                Demo password{" "}
                <Text className="font-mono font-medium text-foreground">
                  {DEMO_PASSWORD}
                </Text>
              </Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}
