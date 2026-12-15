import React, { useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/ui/button";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { toast } from "@/components/ui/toast";
import { validateFields } from "@/components/ui/dynamic-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthField, AUTH_INPUT } from "@/components/auth/auth-field";
import { SsoButtons } from "@/components/auth/sso-buttons";

interface SignupValues {
  given_name: string;
  family_name: string;
  email: string;
  username: string;
  password: string;
}

const EMPTY: SignupValues = {
  given_name: "",
  family_name: "",
  email: "",
  username: "",
  password: "",
};

const MIN_PASSWORD = 8;

/**
 * Sign-up — UI only. Self-service registration isn't on the backend yet,
 * so "Create account" validates the form and then says so; the SSO and
 * passkey buttons above it do the same.
 */
export default function SignupScreen() {
  const [values, setValues] = useState<SignupValues>(EMPTY);
  const [errors, setErrors] = useState<
    Partial<Record<keyof SignupValues, string>>
  >({});

  const set = (key: keyof SignupValues) => (text: string) =>
    setValues((v) => ({ ...v, [key]: text }));

  function submit() {
    const next: Partial<Record<keyof SignupValues, string>> = validateFields(
      values,
      {
        given_name: { parser: "name" },
        family_name: { parser: "name" },
        email: { parser: "email" },
      },
    );
    for (const key of Object.keys(EMPTY) as (keyof SignupValues)[]) {
      if (!values[key].trim()) next[key] = "Required.";
    }
    if (values.password && values.password.length < MIN_PASSWORD) {
      next.password = `At least ${MIN_PASSWORD} characters.`;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    toast.info("Account creation is coming soon", {
      description: "Ask your administrator for an account for now.",
    });
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Enter your details to get started."
      panelTitle="Get started with Tabibu"
      panelSubtitle="Three short steps and your facility is ready to see patients."
      steps={[
        "Connect to your facility",
        "Enter your details",
        "Get verified by admin",
      ]}
      activeStep={0}
      footer={
        <View className="flex-row items-center gap-1.5">
          <Text className="text-sm text-muted-foreground">
            Already have an account?
          </Text>
          <Button
            variant="link"
            size="sm"
            className="h-auto min-h-0 p-0"
            textClassName="text-sm font-semibold"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/auth/login")
            }
          >
            Log in
          </Button>
        </View>
      }
    >
      <SsoButtons verb="Sign up" />
      <View className="gap-5">
        <View className="flex-row gap-3">
          <AuthField label="First name" className="flex-1 gap-2">
            <Input
              {...AUTH_INPUT}
              value={values.given_name}
              onChangeText={set("given_name")}
              placeholder="e.g. John"
              textContentType="givenName"
              errorMessage={errors.given_name}
            />
          </AuthField>
          <AuthField label="Last name" className="flex-1 gap-2">
            <Input
              {...AUTH_INPUT}
              value={values.family_name}
              onChangeText={set("family_name")}
              placeholder="e.g. Doe"
              textContentType="familyName"
              errorMessage={errors.family_name}
            />
          </AuthField>
        </View>
        <AuthField label="Email">
          <Input
            {...AUTH_INPUT}
            value={values.email}
            onChangeText={set("email")}
            placeholder="johndoe@clinic.org"
            keyboardType="email-address"
            autoCapitalize="none"
            textContentType="emailAddress"
            errorMessage={errors.email}
          />
        </AuthField>
        <AuthField label="Username">
          <Input
            {...AUTH_INPUT}
            value={values.username}
            onChangeText={set("username")}
            placeholder="Choose a username"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="username"
            errorMessage={errors.username}
          />
        </AuthField>
        <AuthField
          label="Password"
          hint={
            errors.password ? undefined : `At least ${MIN_PASSWORD} characters.`
          }
        >
          <PasswordInput
            {...AUTH_INPUT}
            value={values.password}
            onChangeText={set("password")}
            placeholder="Create a password"
            textContentType="newPassword"
            onSubmitEditing={submit}
            errorMessage={errors.password}
          />
        </AuthField>
        <HapticPressable
          glass
          interactive
          hapticsDisabled={false}
          onPress={submit}
          className="mt-1 h-12 w-full flex-row items-center justify-center"
          backgroundColor="primary"
          radius={16}
        >
          <Text className="text-base font-semibold text-white">
            Create account
          </Text>
        </HapticPressable>
      </View>
    </AuthShell>
  );
}
