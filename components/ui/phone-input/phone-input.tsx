import React, { useState, useCallback, useEffect, useMemo } from "react";
import { getLocales } from "expo-localization";
import { View, TextInput, useColorScheme } from "react-native";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Select, type SelectOption } from "@/components/ui/select";

const phoneVariants = cva("flex-row items-center rounded-md", {
  variants: {
    variant: {
      default: "border-input bg-background",
      ghost: "border-transparent bg-transparent",
    },
    size: {
      sm: "min-h-9 px-3",
      md: "min-h-12 px-4",
      lg: "min-h-14 px-5",
    },
  },
  defaultVariants: { variant: "default", size: "md" },
});

type Country = { code: string; dial: string; name: string; emoji?: string };

const countries: Country[] = [
  { code: "KE", dial: "+254", name: "Kenya", emoji: "🇰🇪" },
  { code: "US", dial: "+1", name: "U.S.", emoji: "🇺🇸" },
  { code: "GB", dial: "+44", name: "U.K.", emoji: "🇬🇧" },
  { code: "IN", dial: "+91", name: "India", emoji: "🇮🇳" },
  { code: "CA", dial: "+1", name: "Canada", emoji: "🇨🇦" },
  { code: "AU", dial: "+61", name: "Australia", emoji: "🇦🇺" },
  { code: "DE", dial: "+49", name: "Germany", emoji: "🇩🇪" },
  { code: "FR", dial: "+33", name: "France", emoji: "🇫🇷" },
  { code: "JP", dial: "+81", name: "Japan", emoji: "🇯🇵" },
  { code: "BR", dial: "+55", name: "Brazil", emoji: "🇧🇷" },
  { code: "MX", dial: "+52", name: "Mexico", emoji: "🇲🇽" },
];

/** Select's trigger and dropdown rows both render an option's `label`
 * verbatim (no separate compact/verbose slot) — the name is folded in here
 * rather than left flag+dial-only, so typing a country's name into Select's
 * own search box actually filters (it matches on `label` alone). */
const countryOptions: SelectOption[] = countries.map((c) => ({
  value: c.code,
  label: `${c.emoji ?? ""} ${c.dial}`,
}));

/**
 * The device's own region (e.g. "KE", "US"), read once at module load —
 * device locale doesn't change mid-session, so there's no need to re-read
 * it on every render. Falls back to Kenya when the device reports no
 * region, or one this component doesn't have a dial code for. Note: iOS
 * Simulator / Android Emulator default their region to "US" unless you
 * explicitly change it under Settings → General → Language & Region — that
 * default reflects the simulator's own configuration, not a detection bug.
 */
const DEVICE_DEFAULT_COUNTRY_CODE: string = (() => {
  const region = getLocales()[0]?.regionCode;
  return region && countries.some((c) => c.code === region) ? region : "KE";
})();

/**
 * Finds which known country's dial code `value` actually starts with —
 * picking the longest match so an ambiguous shared prefix (e.g. "+1" is
 * both US and Canada) doesn't misfire against a longer, more specific dial
 * code. Falls back to `fallback` when `value` is empty or matches none of
 * `countries` (an unsupported dial code — nothing to detect against).
 */
function findCountryForValue(value: string, fallback: Country): Country {
  if (!value) return fallback;
  const matches = countries
    .filter((c) => value.startsWith(c.dial))
    .sort((a, b) => b.dial.length - a.dial.length);
  return matches[0] ?? fallback;
}

/**
 * True when `value` is exactly a known dial code with nothing typed after
 * it (e.g. `"+254"`) — the precise shape `handleChange` below produces the
 * moment its digits become empty (typed-then-deleted, or the country
 * picker was used but no number was ever entered). Exact equality against
 * the known list, not a length/pattern guess, since this is the one place
 * that actually has the dial codes to check against.
 */
export function isBareDialCode(value: string): boolean {
  return countries.some((c) => c.dial === value);
}

/** Normalizes a stored/incoming phone value back to `""` when it's a bare
 * dial code (see `isBareDialCode`) — so a leftover "+254" from an
 * accidental country-only selection is treated as never-filled-in, not as
 * a phone number that then fails format validation. */
export function normalizePhoneValue(value: string): string {
  return isBareDialCode(value) ? "" : value;
}

export interface PhoneInputProps
  extends
    Omit<
      React.ComponentPropsWithoutRef<typeof TextInput>,
      "onChangeText" | "value"
    >,
    VariantProps<typeof phoneVariants> {
  className?: string;
  defaultCountry?: string;
  value?: string;
  onChangeText?: (fullPhone: string) => void;
}

export const PhoneInput = React.forwardRef<
  React.ElementRef<typeof TextInput>,
  PhoneInputProps
>(function PhoneInput(
  {
    variant,
    size,
    className,
    defaultCountry = DEVICE_DEFAULT_COUNTRY_CODE,
    value = "",
    onChangeText,
    ...props
  },
  ref,
) {
  // Detect the country from an incoming persisted value (e.g. a draft
  // restored from storage) rather than always defaulting to `defaultCountry`
  // — otherwise a non-default-country number renders as empty on mount even
  // though the underlying value is intact (its dial code never matches the
  // hardcoded default, and the old fallback of blindly stripping every
  // leading digit after "+" ate the whole number with nothing left to show).
  const [country, setCountry] = useState(() =>
    findCountryForValue(
      value,
      countries.find((c) => c.code === defaultCountry) ?? countries[0],
    ),
  );
  const dark = useColorScheme() === "dark";
  const caret = dark ? "#fafafa" : "#18181b";

  // Re-sync if `value` changes to a different country's number out from
  // under the component (not via the user's own typing, which always keeps
  // `value` prefixed with the currently-selected country's own dial code).
  useEffect(() => {
    if (!value || value.startsWith(country.dial)) return;
    setCountry((current) => findCountryForValue(value, current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Strip the dial code prefix to get just the number for display. If
  // `value`'s dial code isn't one we recognize, show it as-is rather than
  // guessing wrong and blanking it.
  const rawNumber = value.startsWith(country.dial)
    ? value.slice(country.dial.length)
    : value;

  const handleChange = useCallback(
    (text: string) => {
      const digits = text.replace(/\D/g, "");
      onChangeText?.(`${country.dial}${digits}`);
    },
    [country, onChangeText],
  );

  const handleCountryChange = useCallback((code: string) => {
    const next = countries.find((c) => c.code === code);
    if (next) setCountry(next);
  }, []);

  // Two entries share dial "+1" (US/Canada) — SelectOption.value must be
  // unique, so this keys off country code, not dial code.
  const selectedCode = useMemo(() => country.code, [country]);

  return (
    <View className={cn(phoneVariants({ variant, size }), className)}>
      <Select
        options={countryOptions}
        value={selectedCode}
        onValueChange={handleCountryChange}
        searchPlaceholder="Search"
        className="me-2 h-8 min-h-0 w-24 border-0 border-e border-border rounded-none bg-transparent px-0 pe-2 active:bg-transparent"
        contentClassName="min-w-38"
      />
      <TextInput
        ref={ref}
        className="flex-1 text-foreground p-0 text-base"
        placeholderTextColor={dark ? "#a1a1aa" : "#71717a"}
        keyboardAppearance={dark ? "dark" : "light"}
        selectionColor={caret}
        cursorColor={caret}
        keyboardType="phone-pad"
        value={rawNumber}
        onChangeText={handleChange}
        placeholder="Phone number"
        {...props}
      />
    </View>
  );
});
