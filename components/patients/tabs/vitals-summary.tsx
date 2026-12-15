import React, { useRef } from "react";
import { Text, View } from "react-native";
import {
  BottomSheet,
  type BottomSheetMethods,
} from "@/components/ui/bottom-sheet";
import { DynamicForm, type FieldConfig } from "@/components/ui/dynamic-form";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useThemeColor, type ColorToken } from "@/hooks/use-theme-color";
import { formatDate, relativeDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { VitalObservation, VitalsEntry } from "@/types/clinical";
import { withAlpha } from "@/lib/color";

type IconSymbolName = React.ComponentProps<typeof IconSymbol>["name"];
type Tone = "danger" | "warning" | undefined;

/**
 * Vitals are concept-driven (no named fields on the wire), so the featured
 * ones are recognised by concept name — CIEL's English names, which every
 * installation's dictionary shares.
 */
const MATCH = {
  systolic: /systolic/i,
  diastolic: /diastolic/i,
  // Anchored: "Arterial blood oxygen saturation (pulse oximeter)" also
  // contains "pulse".
  pulse: /^(pulse|heart rate)\b/i,
  spo2: /oxygen saturation|spo2/i,
  temperature: /temperature/i,
  respiratory: /respiratory rate/i,
  weight: /^weight/i,
  height: /^height/i,
};

interface VitalTileData {
  key: string;
  label: string;
  value: string;
  unit?: string;
  context: string;
  icon: IconSymbolName;
  accent: ColorToken;
  tone: Tone;
}

function obsTone(v: VitalObservation | undefined): Tone {
  if (!v) return undefined;
  if (v.is_critical || v.interpretation === "critical") return "danger";
  if (v.interpretation && v.interpretation !== "normal") return "warning";
  return undefined;
}

/** The worse of several readings' tones — a BP tile is as bad as its worse half. */
function worst(...tones: Tone[]): Tone {
  if (tones.includes("danger")) return "danger";
  if (tones.includes("warning")) return "warning";
  return undefined;
}

const INTERPRETATION_LABEL: Record<string, string> = {
  normal: "Normal range",
  low: "Low",
  high: "High",
  critical: "Critical",
  abnormal: "Abnormal",
};

/** The tile's second line: what the reading means, else its reference range. */
function obsContext(...obs: (VitalObservation | undefined)[]): string {
  const present = obs.filter(Boolean) as VitalObservation[];
  if (present.some((o) => o.is_critical)) return "Critical";
  const flagged = present.find(
    (o) => o.interpretation && o.interpretation !== "normal",
  );
  if (flagged) return INTERPRETATION_LABEL[flagged.interpretation!] ?? "Abnormal";
  if (present.some((o) => o.interpretation === "normal")) return "Normal range";
  const range = present.find((o) => o.reference_range)?.reference_range;
  return range ? `Ref. ${range}` : "Latest reading";
}

function num(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

function bmiCategory(bmi: number): { label: string; tone: Tone } {
  if (bmi < 18.5) return { label: "Underweight", tone: "warning" };
  if (bmi < 25) return { label: "Healthy weight", tone: undefined };
  if (bmi < 30) return { label: "Overweight", tone: "warning" };
  return { label: "Obese", tone: "danger" };
}

/**
 * Splits the latest entry into the featured tiles (what a clinician scans
 * first: BP, heart rate, SpO₂, temperature, respiratory rate, BMI) and
 * everything else, which only shows in the detail sheet.
 */
export function summarizeVitals(entry: VitalsEntry): {
  tiles: VitalTileData[];
  featured: VitalObservation[];
  others: VitalObservation[];
} {
  const find = (re: RegExp) => entry.vitals.find((v) => re.test(v.name));
  const sys = find(MATCH.systolic);
  const dia = find(MATCH.diastolic);
  const pulse = find(MATCH.pulse);
  const spo2 = find(MATCH.spo2);
  const temp = find(MATCH.temperature);
  const rr = find(MATCH.respiratory);
  const weight = find(MATCH.weight);
  const height = find(MATCH.height);

  const tiles: VitalTileData[] = [];
  if (sys || dia) {
    tiles.push({
      key: "bp",
      label: "Blood pressure",
      value: `${sys ? num(sys.value_numeric) : "—"}/${dia ? num(dia.value_numeric) : "—"}`,
      unit: sys?.units ?? dia?.units ?? "mmHg",
      context: obsContext(sys, dia),
      icon: "waveform.path.ecg",
      accent: "primary",
      tone: worst(obsTone(sys), obsTone(dia)),
    });
  }
  if (pulse) {
    tiles.push({
      key: "pulse",
      label: "Heart rate",
      value: num(pulse.value_numeric),
      unit: "bpm",
      context: obsContext(pulse),
      icon: "heart.fill",
      accent: "danger",
      tone: obsTone(pulse),
    });
  }
  if (spo2) {
    tiles.push({
      key: "spo2",
      label: "Blood oxygen",
      value: num(spo2.value_numeric),
      unit: "% SpO₂",
      context: obsContext(spo2),
      icon: "drop.fill",
      accent: "info",
      tone: obsTone(spo2),
    });
  }
  if (temp) {
    tiles.push({
      key: "temp",
      label: "Temperature",
      value: num(temp.value_numeric),
      unit: "°C",
      context: obsContext(temp),
      icon: "thermometer.medium",
      accent: "warning",
      tone: obsTone(temp),
    });
  }
  if (rr) {
    tiles.push({
      key: "rr",
      label: "Resp. rate",
      value: num(rr.value_numeric),
      unit: "/min",
      context: obsContext(rr),
      icon: "lungs.fill",
      accent: "success",
      tone: obsTone(rr),
    });
  }
  if (weight && height && height.value_numeric > 0) {
    const bmi = weight.value_numeric / (height.value_numeric / 100) ** 2;
    const category = bmiCategory(bmi);
    tiles.push({
      key: "bmi",
      label: "BMI",
      value: bmi.toFixed(1),
      unit: "kg/m²",
      context: category.label,
      icon: "scalemass.fill",
      accent: "primary",
      tone: category.tone,
    });
  }

  const featuredSet = new Set(
    [sys, dia, pulse, spo2, temp, rr].filter(Boolean) as VitalObservation[],
  );
  return {
    tiles,
    featured: entry.vitals.filter((v) => featuredSet.has(v)),
    others: entry.vitals.filter((v) => !featuredSet.has(v)),
  };
}

/**
 * VitalsSummary — the latest reading as a grid of vitals cards (big value,
 * small unit, what it means, a tinted glyph), flagged readings tinted
 * danger/warning. Everything not featured sits behind "Other
 * measurements", which opens the full reading in a sheet.
 */
export function VitalsSummary({ entry }: { entry: VitalsEntry }) {
  const { md } = useBreakpoint();
  const sheetRef = useRef<BottomSheetMethods>(null);
  const muted = useThemeColor("muted-foreground");
  const { tiles, featured, others } = summarizeVitals(entry);
  const perRow = md ? 3 : 2;
  const rows: VitalTileData[][] = [];
  for (let i = 0; i < tiles.length; i += perRow) {
    rows.push(tiles.slice(i, i + perRow));
  }
  const openDetail = () => sheetRef.current?.present();

  return (
    <View className="gap-3">
      <View className="flex-row items-end justify-between px-1">
        <View className="gap-0.5">
          <Text className="text-lg font-semibold text-foreground">
            Latest reading
          </Text>
          <Text className="text-sm text-muted-foreground">
            {formatDate(entry.obs_datetime)} · {relativeDate(entry.obs_datetime)}
          </Text>
        </View>
      </View>

      {rows.map((row, r) => (
        <View key={r} className="flex-row gap-3">
          {row.map((tile) => (
            <VitalTile key={tile.key} tile={tile} onPress={openDetail} />
          ))}
          {/* Keep a short last row's tiles the same width as the rest. */}
          {Array.from({ length: perRow - row.length }, (_, i) => (
            <View key={`pad-${i}`} className="flex-1" />
          ))}
        </View>
      ))}

      <HapticPressable
        onPress={openDetail}
        accessibilityRole="button"
        className="flex-row items-center gap-3 rounded-3xl bg-card px-4 py-3.5 border-continuous"
      >
        <View className="h-9 w-9 items-center justify-center rounded-full bg-muted">
          <IconSymbol name="list.bullet" size={16} color={muted} />
        </View>
        <View className="flex-1">
          <Text className="text-sm font-semibold text-foreground">
            {others.length > 0 ? "Other measurements" : "All readings"}
          </Text>
          <Text className="text-sm text-muted-foreground" numberOfLines={1}>
            {others.length > 0
              ? others.map((o) => o.name).join(" · ")
              : `${entry.vitals.length} readings in this entry`}
          </Text>
        </View>
        <IconSymbol name="chevron.right" size={14} color={muted} />
      </HapticPressable>

      <BottomSheet ref={sheetRef} title="Latest reading">
        <View className="px-4 pb-8">
          <Text className="mb-4 text-center text-sm text-muted-foreground">
            {formatDate(entry.obs_datetime)} · {relativeDate(entry.obs_datetime)}
          </Text>
          <DynamicForm
            readOnly
            fields={[
              ...featured.map((o) => readingField(o, "Vital signs")),
              ...others.map((o) => readingField(o, "Other measurements")),
            ]}
            values={Object.fromEntries(
              entry.vitals.map((o) => [
                o.concept_uuid,
                `${num(o.value_numeric)}${o.units ? ` ${o.units}` : ""}`,
              ]),
            )}
          />
          {entry.comment ? (
            <View className="mt-3 gap-1 rounded-3xl bg-muted/80 px-4 py-3 border-continuous">
              <Text className="text-sm text-muted-foreground">Comment</Text>
              <Text className="text-base text-foreground">{entry.comment}</Text>
            </View>
          ) : null}
        </View>
      </BottomSheet>
    </View>
  );
}

function readingField(o: VitalObservation, section: string): FieldConfig {
  const flagged = !!obsTone(o);
  return {
    key: o.concept_uuid,
    label: o.name,
    section,
    emphasis: flagged,
    caption: flagged
      ? [
          o.is_critical ? "Critical" : INTERPRETATION_LABEL[o.interpretation ?? ""],
          o.reference_range ? `ref. ${o.reference_range}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : o.reference_range
        ? `Ref. ${o.reference_range}`
        : undefined,
  };
}

function VitalTile({
  tile,
  onPress,
}: {
  tile: VitalTileData;
  onPress: () => void;
}) {
  const accent = useThemeColor(
    tile.tone === "danger" ? "danger" : tile.tone === "warning" ? "warning" : tile.accent,
  );
  return (
    <HapticPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${tile.label} ${tile.value} ${tile.unit ?? ""}, ${tile.context}`}
      className={cn(
        "min-h-[150px] flex-1 justify-between gap-3 overflow-hidden rounded-3xl border p-4 border-continuous",
        tile.tone === "danger"
          ? "border-danger/60 bg-danger-soft"
          : tile.tone === "warning"
            ? "border-warning/60 bg-warning-soft"
            : "border-transparent bg-card",
      )}
    >
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 gap-0.5">
          <Text
            className="text-sm font-semibold text-foreground"
            numberOfLines={2}
          >
            {tile.label}
          </Text>
          <Text
            className={cn(
              "text-xs",
              tile.tone === "danger"
                ? "font-medium text-danger"
                : tile.tone === "warning"
                  ? "font-medium text-warning"
                  : "text-muted-foreground",
            )}
            numberOfLines={1}
          >
            {tile.context}
          </Text>
        </View>
        {/* The reference's glowing glyph: the icon on a soft halo of its
            own colour — up here so the value below gets the full width. */}
        <View
          className="h-9 w-9 items-center justify-center rounded-full"
          style={{ backgroundColor: withAlpha(accent, 0.15) }}
        >
          <IconSymbol name={tile.icon} size={18} color={accent} />
        </View>
      </View>

      <View className="flex-row flex-wrap items-baseline">
        <Text
          className={cn(
            "font-semibold tabular-nums tracking-tight text-foreground",
            // "120/80" needs a step down to fit a phone-width tile.
            tile.value.length > 5 ? "text-3xl" : "text-4xl",
          )}
        >
          {tile.value}
        </Text>
        {tile.unit ? (
          <Text className="ms-1 text-xs text-muted-foreground">
            {tile.unit}
          </Text>
        ) : null}
      </View>
    </HapticPressable>
  );
}
