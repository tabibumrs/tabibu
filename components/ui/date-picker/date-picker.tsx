import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { ModalPortal } from "@/components/ui/portal";
import { useBackHandler } from "@/hooks/use-back-handler";
import Svg, { Path, Rect } from "react-native-svg";

export interface DatePickerProps {
  className?: string;
  value?: Date;
  /** Called with `undefined` when the user taps Clear (only shown once a value is set). */
  onChange?: (date: Date | undefined) => void;
  placeholder?: string;
  min?: Date;
  max?: Date;
  formatDate?: (date: Date) => string;
  /**
   * Controlled open state — when provided (with `onOpenChange`), the internal
   * trigger button is not rendered at all; the caller owns the affordance
   * that opens this picker (e.g. a header action button) and just mounts
   * <DatePicker> to drive the modal. Omit both for the default, fully
   * self-contained behavior (own trigger, own open state).
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function PickerShell({
  open,
  onClose,
  onClear,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Shown as a second "Clear" action alongside Cancel when provided (i.e. a value is currently set). */
  onClear?: () => void;
  children: React.ReactNode;
}) {
  // This is a Portal-rendered view, not a genuine native Modal, so RN's own
  // `onRequestClose` back-button handling doesn't apply — wired explicitly
  // instead (same as Popover.Content's non-sheet branch).
  useBackHandler(open, onClose);

  if (!open) return null;

  return (
    // Uses the shared ModalPortal (like Popover/Menu/Select/BottomSheet)
    // rather than a plain RN `Modal`: Calendar's own dropdown
    // (`captionLayout="dropdown"`) portals its options to that same
    // PortalHost, a different native layer than a Modal's own on
    // Android — so a Modal here could never draw above it.
    <ModalPortal>
      <Animated.View
        entering={FadeIn.duration(150)}
        exiting={FadeOut.duration(150)}
        style={StyleSheet.absoluteFill}
      >
        <Pressable
          className="flex-1 items-center justify-center bg-black/50"
          onPress={onClose}
        >
          <Pressable
            onPress={() => {}}
            className="mx-6 rounded-xl bg-card p-2 shadow-xl border-continuous"
            // Calendar's grid cells are `flex-1` with no intrinsic width, so
            // they need an ancestor to provide real width — without
            // `width: '100%'` here this shrink-wrapping Pressable collapses
            // to its narrowest row, squeezing all seven columns into a sliver.
            style={{ minHeight: 360, width: "100%", maxWidth: 340 }}
          >
            <View style={{ minHeight: 310 }}>{children}</View>
            <View className="flex-row items-center justify-center mt-1 mb-2">
              {onClear ? (
                <Pressable
                  onPress={onClear}
                  className="items-center py-2 px-4"
                  accessibilityRole="button"
                >
                  <Text className="text-sm font-medium text-danger">
                    Clear
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={onClose}
                className="items-center py-2 px-4"
                accessibilityRole="button"
              >
                <Text className="text-sm font-medium text-muted-foreground">
                  Cancel
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Animated.View>
    </ModalPortal>
  );
}

function TriggerButton({
  label,
  hasValue,
  className,
  onPress,
}: {
  label: string;
  hasValue: boolean;
  className?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      className={cn(
        "flex-row items-center rounded-md border border-input bg-background px-4 min-h-12 border-continuous",
        className,
      )}
      onPress={onPress}
      accessible={true}
      accessibilityRole="button"
    >
      <Text
        className={cn(
          "flex-1 text-base",
          hasValue ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
      </Text>
      <Svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#71717a"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M8 2v4" />
        <Path d="M16 2v4" />
        <Rect width="18" height="18" x="3" y="4" rx="2" />
        <Path d="M3 10h18" />
      </Svg>
    </Pressable>
  );
}

export function DatePicker({
  className,
  value,
  onChange,
  placeholder = "Select date...",
  min,
  max,
  formatDate,
  open: openProp,
  onOpenChange,
}: DatePickerProps) {
  const controlled = openProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlled ? openProp : uncontrolledOpen;
  const setOpen = controlled ? onOpenChange! : setUncontrolledOpen;
  const display = value
    ? (formatDate ?? ((d: Date) => d.toLocaleDateString()))(value)
    : placeholder;

  return (
    <>
      {controlled ? null : (
        <TriggerButton
          label={display}
          hasValue={!!value}
          className={className}
          onPress={() => setOpen(true)}
        />
      )}
      <PickerShell
        open={open}
        onClose={() => setOpen(false)}
        onClear={
          value
            ? () => {
                onChange?.(undefined);
                setOpen(false);
              }
            : undefined
        }
      >
        <Calendar
          bordered={false}
          // Month-by-month paging alone is a bad time for a birthdate —
          // "dropdown" turns the caption into tappable month/year pickers,
          // reaching any year in a couple of taps instead of scrolling back
          // decade by decade.
          captionLayout="dropdown"
          selected={value}
          onSelect={(d) => {
            onChange?.(d);
            setOpen(false);
          }}
          minDate={min}
          maxDate={max}
        />
      </PickerShell>
    </>
  );
}

export interface DateRangePickerProps {
  className?: string;
  startDate?: Date;
  endDate?: Date;
  onRangeChange?: (start: Date, end: Date | undefined) => void;
  placeholder?: string;
  min?: Date;
  max?: Date;
  /** Same controlled-mode contract as DatePicker's own `open`/`onOpenChange`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function DateRangePicker({
  className,
  startDate,
  endDate,
  onRangeChange,
  placeholder = "Select range...",
  min,
  max,
  open: openProp,
  onOpenChange,
}: DateRangePickerProps) {
  const controlled = openProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlled ? openProp : uncontrolledOpen;
  const setOpen = controlled ? onOpenChange! : setUncontrolledOpen;
  const display = startDate
    ? `${startDate.toLocaleDateString()}${endDate ? ` - ${endDate.toLocaleDateString()}` : ""}`
    : placeholder;

  return (
    <>
      {controlled ? null : (
        <TriggerButton
          label={display}
          hasValue={!!startDate}
          className={className}
          onPress={() => setOpen(true)}
        />
      )}
      <PickerShell open={open} onClose={() => setOpen(false)}>
        <Calendar
          mode="range"
          bordered={false}
          captionLayout="dropdown"
          selected={startDate ? { from: startDate, to: endDate } : undefined}
          onSelect={(range) => {
            if (range) onRangeChange?.(range.from, range.to);
          }}
          minDate={min}
          maxDate={max}
        />
      </PickerShell>
    </>
  );
}
