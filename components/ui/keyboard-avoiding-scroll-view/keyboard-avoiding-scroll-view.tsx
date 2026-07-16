import React from "react";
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
 */
export function KeyboardAvoidingScrollView({
  children,
  keyboardShouldPersistTaps = "handled",
  ...scrollViewProps
}: KeyboardAvoidingScrollViewProps) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        {...scrollViewProps}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
