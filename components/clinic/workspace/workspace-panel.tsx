import React, { type ReactNode } from "react";
import { View, Text, Pressable, Modal, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useBreakpoint } from "@/hooks/use-breakpoint";

/**
 * Right slide-in workspace panel (the OpenMRS "Order basket / Visit note /
 * Clinical forms" pattern). A reusable shell: header + scrollable body +
 * optional sticky footer. Full-width on mobile, ~440px drawer on md+.
 */
interface WorkspacePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function WorkspacePanel({
  open,
  onClose,
  title,
  children,
  footer,
}: WorkspacePanelProps) {
  const insets = useSafeAreaInsets();
  const { md } = useBreakpoint();

  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 flex-row bg-black/30">
        <Pressable className="flex-1" onPress={onClose} />
        <View
          className="border-l border-border bg-background"
          style={{ width: md ? 440 : "100%", paddingTop: insets.top }}
        >
          {/* Header */}
          <View className="flex-row items-center gap-2 border-b border-border bg-muted px-4 py-3">
            <Text className="flex-1 text-base font-bold text-foreground">
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close panel"
              className="h-9 w-9 items-center justify-center rounded-full active:bg-accent"
            >
              <IconSymbol name="xmark" size={16} color="#52525b" />
            </Pressable>
          </View>

          <ScrollView
            className="flex-1"
            contentContainerStyle={{ padding: 16, gap: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>

          {footer ? (
            <View
              className="border-t border-border bg-card"
              style={{ paddingBottom: insets.bottom }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
