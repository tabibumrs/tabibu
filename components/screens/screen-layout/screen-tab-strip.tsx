import { ScrollView, Pressable, View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { ScreenTabConfig } from "./types";

export const TAB_STRIP_H = 44;

interface ScreenTabStripProps {
  tabs: ScreenTabConfig[];
  activeTab: string;
  onTabChange: (id: string) => void;
}

export function ScreenTabStrip({
  tabs,
  activeTab,
  onTabChange,
}: ScreenTabStripProps) {
  const primaryColor = useThemeColor({}, "primary" as any) ?? "#0a7ea4";
  const mutedColor = useThemeColor({}, "mutedForeground" as any) ?? "#6b7280";

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      style={styles.strip}
      contentContainerStyle={styles.content}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onTabChange(tab.id)}
            style={styles.tab}
          >
            <ThemedText
              type="default"
              style={[
                styles.label,
                { color: isActive ? primaryColor : mutedColor },
              ]}
            >
              {tab.label}
            </ThemedText>
            {isActive ? (
              <View
                style={[styles.indicator, { backgroundColor: primaryColor }]}
              />
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    height: TAB_STRIP_H,
  },
  content: {
    paddingHorizontal: 16,
    gap: 4,
    alignItems: "center",
  },
  tab: {
    height: TAB_STRIP_H,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
  },
  indicator: {
    position: "absolute",
    bottom: 0,
    left: 12,
    right: 12,
    height: 2,
    borderRadius: 1,
  },
});
