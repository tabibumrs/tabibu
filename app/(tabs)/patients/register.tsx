import { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { ScreenContainer } from "@/components/screens/screen-container";
import { router } from "expo-router";
import { useModalInsets } from "@/hooks/use-modal-insets";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Button } from "@/components/ui/button";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { cn } from "@/lib/utils";
import {
  usePatientsStore,
  type Priority,
  type Sex,
} from "@/store/patients-store";
import { useQueueStore } from "@/store/queue-store";

const STEPS = [
  { id: "basic", label: "Basic Info" },
  { id: "contact", label: "Contact Details" },
  { id: "visit", label: "Visit & Triage" },
] as const;

// ── Small form controls ──────────────────────────────────────────────────────

function Field({
  label,
  optional,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  optional?: boolean;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?:
    | "default"
    | "phone-pad"
    | "email-address"
    | "numbers-and-punctuation";
}) {
  return (
    <View className="flex-1 gap-1.5">
      <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
        {optional ? (
          <Text className="font-normal lowercase"> (optional)</Text>
        ) : null}
      </Text>
      <TextInput
        className="rounded-xl border border-border bg-card px-3.5 py-3 text-base text-foreground"
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        keyboardType={keyboardType}
      />
    </View>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="flex-row self-start overflow-hidden rounded-xl border border-border">
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            className={cn(
              "px-5 py-2.5",
              i > 0 && "border-l border-border",
              active ? "bg-primary" : "bg-card",
            )}
          >
            <Text
              className={cn(
                "text-sm font-semibold",
                active ? "text-primary-foreground" : "text-foreground",
              )}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function RadioGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="gap-2.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            className="flex-row items-center gap-2.5"
          >
            <View
              className={cn(
                "h-5 w-5 items-center justify-center rounded-full border-2",
                active ? "border-primary" : "border-border",
              )}
            >
              {active ? (
                <View className="h-2.5 w-2.5 rounded-full bg-primary" />
              ) : null}
            </View>
            <Text className="text-base text-foreground">{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ProgressBar({ current, total }: { current: number; total: number }) {
  return (
    <View className="flex-row gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          className={cn(
            "h-1.5 flex-1 rounded-full",
            i <= current ? "bg-primary" : "bg-muted",
          )}
        />
      ))}
    </View>
  );
}

function SectionTitle({ step }: { step: number }) {
  return (
    <View className="gap-0.5">
      <Text className="text-lg font-bold text-foreground">
        {step + 1}. {STEPS[step].label}
      </Text>
      <Text className="text-sm text-muted-foreground">
        All fields are required unless marked optional
      </Text>
    </View>
  );
}

// ── Screen ───────────────────────────────────────────────────────────────────

export default function RegisterScreen() {
  const { top, bottom } = useModalInsets();
  const { md } = useBreakpoint();
  const registerPatient = usePatientsStore((s) => s.registerPatient);
  const enqueue = useQueueStore((s) => s.enqueue);

  const [step, setStep] = useState(0);
  const [nameKnown, setNameKnown] = useState<"yes" | "no">("yes");
  const [givenName, setGivenName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [sex, setSex] = useState<Sex>("female");
  const [dobKnown, setDobKnown] = useState<"yes" | "no">("yes");
  const [birthdate, setBirthdate] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [complaint, setComplaint] = useState("");
  const [priority, setPriority] = useState<Priority>("not_urgent");
  const [touched, setTouched] = useState(false);

  const basicValid =
    nameKnown === "no" ||
    (givenName.trim().length > 0 && familyName.trim().length > 0);

  const completed = useMemo(() => [basicValid, true, true], [basicValid]);

  function submit() {
    setTouched(true);
    if (!basicValid) {
      setStep(0);
      return;
    }
    const { patientId, seq } = registerPatient({
      givenName: nameKnown === "yes" ? givenName.trim() : "Unknown",
      familyName: nameKnown === "yes" ? familyName.trim() : "Patient",
      sex,
      birthdate:
        dobKnown === "yes" && birthdate.trim() ? birthdate.trim() : null,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      complaint: complaint.trim() || undefined,
      priority,
    });
    enqueue(patientId, priority, "Outpatient Consultation", seq);
    router.replace("/triage");
  }

  const isLast = step === STEPS.length - 1;

  // ── Step bodies ────────────────────────────────────────────────────────────
  const body = (
    <View className="gap-6">
      {step === 0 ? (
        <>
          <View className="gap-4">
            <Text className="text-base font-semibold text-foreground">
              Full Name
            </Text>
            <View className="gap-1.5">
              <Text className="text-sm text-muted-foreground">
                Patient&apos;s name is known?
              </Text>
              <Segmented
                options={[
                  { label: "Yes", value: "yes" },
                  { label: "No", value: "no" },
                ]}
                value={nameKnown}
                onChange={setNameKnown}
              />
            </View>
            {nameKnown === "yes" ? (
              <View className="gap-3">
                <Field
                  label="First name"
                  value={givenName}
                  onChangeText={setGivenName}
                  placeholder="Jane"
                />
                <Field
                  label="Middle name"
                  optional
                  value={middleName}
                  onChangeText={setMiddleName}
                />
                <Field
                  label="Family name"
                  value={familyName}
                  onChangeText={setFamilyName}
                  placeholder="Doe"
                />
                {touched && !basicValid ? (
                  <Text className="text-xs font-medium text-danger">
                    First and family name are required.
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          <View className="gap-2">
            <Text className="text-base font-semibold text-foreground">Sex</Text>
            <RadioGroup
              options={[
                { label: "Male", value: "male" },
                { label: "Female", value: "female" },
                { label: "Other", value: "other" },
                { label: "Unknown", value: "unknown" },
              ]}
              value={sex}
              onChange={setSex}
            />
          </View>

          <View className="gap-3">
            <Text className="text-base font-semibold text-foreground">
              Birth
            </Text>
            <View className="gap-1.5">
              <Text className="text-sm text-muted-foreground">
                Date of birth known?
              </Text>
              <Segmented
                options={[
                  { label: "Yes", value: "yes" },
                  { label: "No", value: "no" },
                ]}
                value={dobKnown}
                onChange={setDobKnown}
              />
            </View>
            {dobKnown === "yes" ? (
              <Field
                label="Date of birth"
                value={birthdate}
                onChangeText={setBirthdate}
                placeholder="YYYY-MM-DD"
                keyboardType="numbers-and-punctuation"
              />
            ) : null}
          </View>
        </>
      ) : null}

      {step === 1 ? (
        <View className="gap-3">
          <Text className="text-base font-semibold text-foreground">
            Contact Details
          </Text>
          <Field
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="(555) 000-0000"
            keyboardType="phone-pad"
          />
          <Field
            label="Email"
            optional
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            keyboardType="email-address"
          />
          <Field
            label="Address"
            optional
            value={address}
            onChangeText={setAddress}
            placeholder="Street, city"
          />
        </View>
      ) : null}

      {step === 2 ? (
        <View className="gap-4">
          <Text className="text-base font-semibold text-foreground">
            Visit & Triage
          </Text>
          <Field
            label="Chief complaint"
            optional
            value={complaint}
            onChangeText={setComplaint}
            placeholder="e.g. Left shoulder pain"
          />
          <View className="gap-1.5">
            <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Triage priority
            </Text>
            <Segmented
              options={[
                { label: "Not urgent", value: "not_urgent" },
                { label: "Urgent", value: "urgent" },
                { label: "Emergency", value: "emergency" },
              ]}
              value={priority}
              onChange={setPriority}
            />
          </View>
        </View>
      ) : null}
    </View>
  );

  // ── Left jump-nav (web/tablet) ─────────────────────────────────────────────
  const jumpNav = (
    <View className="gap-4">
      <Text className="text-lg font-bold text-foreground">
        Create new patient
      </Text>
      <View className="gap-1">
        <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Jump to
        </Text>
        {STEPS.map((s, i) => {
          const active = i === step;
          return (
            <Pressable
              key={s.id}
              onPress={() => setStep(i)}
              className="flex-row items-center gap-2 py-1.5"
            >
              <IconSymbol
                name="chevron.left"
                size={12}
                color={active ? "#7C3AED" : "#a1a1aa"}
              />
              <Text
                className={cn(
                  "text-sm",
                  active
                    ? "font-bold text-primary"
                    : "font-medium text-foreground",
                )}
              >
                {s.label}
              </Text>
              {completed[i] && !active ? (
                <IconSymbol name="star.fill" size={11} color="#16A34A" />
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <View className="gap-2 pt-2">
        <Button
          size="sm"
          onPress={submit}
          className="h-10 min-h-0 rounded-xl"
          textClassName="text-sm"
        >
          Register patient
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onPress={() => router.back()}
          className="h-10 min-h-0 rounded-xl"
          textClassName="text-sm"
        >
          Cancel
        </Button>
      </View>
    </View>
  );

  return (
    <ScreenContainer skipBottomPad className="bg-background" modal={true} style={{ marginTop: top }}>
      {/* Header with progress (mobile shows it prominently) */}
      <View className="gap-3 px-4 py-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card"
          >
            <IconSymbol name="chevron.left" size={16} color="#71717a" />
          </Pressable>
          <Text className="text-base font-bold text-foreground">
            Register Patient
          </Text>
          <Text className="ml-auto text-xs text-muted-foreground">
            Step {step + 1} of {STEPS.length}
          </Text>
        </View>
        <ProgressBar current={step} total={STEPS.length} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
        >
          {md ? (
            <View className="flex-row gap-8">
              <View className="w-56">{jumpNav}</View>
              <View className="flex-1 gap-5 rounded-2xl border border-border bg-card p-6">
                <SectionTitle step={step} />
                {body}
                <View className="flex-row justify-between pt-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={step === 0}
                    onPress={() => setStep((s) => s - 1)}
                    className="h-9 min-h-0 rounded-full px-4"
                    textClassName="text-sm"
                  >
                    Back
                  </Button>
                  {isLast ? (
                    <Button
                      size="sm"
                      onPress={submit}
                      className="h-9 min-h-0 rounded-full px-5"
                      textClassName="text-sm"
                      icon={
                        <IconSymbol
                          name="person.badge.plus"
                          size={15}
                          color="#ffffff"
                        />
                      }
                    >
                      Register & Queue
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onPress={() => setStep((s) => s + 1)}
                      className="h-9 min-h-0 rounded-full px-5"
                      textClassName="text-sm"
                    >
                      Next
                    </Button>
                  )}
                </View>
              </View>
            </View>
          ) : (
            <View className="gap-5">
              <SectionTitle step={step} />
              {body}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Mobile footer nav */}
      {!md ? (
        <View
          className="flex-row items-center justify-between gap-3 border-t border-border bg-card px-4 py-3"
          style={{ paddingBottom: bottom + 12 }}
        >
          <Button
            size="sm"
            variant="ghost"
            disabled={step === 0}
            onPress={() => setStep((s) => s - 1)}
            className="h-9 min-h-0 rounded-full px-4"
            textClassName="text-sm"
          >
            Back
          </Button>
          {isLast ? (
            <Button
              size="sm"
              onPress={submit}
              className="h-9 min-h-0 rounded-full px-5"
              textClassName="text-sm"
              icon={
                <IconSymbol
                  name="person.badge.plus"
                  size={15}
                  color="#ffffff"
                />
              }
            >
              Register & Queue
            </Button>
          ) : (
            <Button
              size="sm"
              onPress={() => setStep((s) => s + 1)}
              className="h-9 min-h-0 rounded-full px-6"
              textClassName="text-sm"
            >
              Next
            </Button>
          )}
        </View>
      ) : null}
    </ScreenContainer>
  );
}
