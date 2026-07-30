import React, { forwardRef } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewProps,
} from "react-native";

export interface KeyboardAvoidingScrollViewProps extends ScrollViewProps {
  children?: React.ReactNode;
}

/**
 * KeyboardAvoidingView must wrap ScrollView, not the other way around — it
 * needs the screen's full height to compute how much space the keyboard
 * leaves, which it can't get from inside a ScrollView's content (and
 * nesting it there means the ScrollView never learns to scroll the focused
 * input into view). This bundles the correct nesting once so screens with a
 * form can't get it backwards or forget it.
 *
 * Forwards its ref to the underlying `ScrollView` (not the outer
 * `KeyboardAvoidingView`, which has no scroll methods) — so a caller can
 * e.g. `ref.current?.scrollTo({ y: 0 })` to scroll a validation error back
 * into view.
 */
export const KeyboardAvoidingScrollView = forwardRef<
  ScrollView,
  KeyboardAvoidingScrollViewProps
>(function KeyboardAvoidingScrollView(
  { children, keyboardShouldPersistTaps = "handled", ...scrollViewProps },
  ref,
) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        ref={ref}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        {...scrollViewProps}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
});
