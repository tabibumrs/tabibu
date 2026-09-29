import React, {
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { Text, Pressable, View } from "react-native";
import type { SheetDetent } from "@lodev09/react-native-true-sheet";
import {
  BottomSheet,
  type BottomSheetMethods,
  type SheetAction,
} from "@/components/ui/bottom-sheet";
import { IconSymbol } from "@/components/ui/icon-symbol";

interface WorkspacePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  actions?: SheetAction[];
  snapPoints?: SheetDetent[];
}

export function WorkspacePanel({
  open,
  onClose,
  title,
  children,
  actions,
  snapPoints = [0.9],
}: WorkspacePanelProps) {
  const ref = useRef<BottomSheetMethods>(null);

  useEffect(() => {
    if (open) {
      ref.current?.present();
    } else {
      ref.current?.dismiss();
    }
  }, [open]);

  return (
    <BottomSheet
      ref={ref}
      snapPoints={snapPoints}
      onDismiss={onClose}
      header={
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
      }
      actions={actions}
    >
      <View style={{ padding: 16, gap: 16 }}>
        {children}
      </View>
    </BottomSheet>
  );
}
