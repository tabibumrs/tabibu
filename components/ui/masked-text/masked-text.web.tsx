import React, { useState } from "react";
import { useThemeColor } from "@/hooks/use-theme-color";
import { Pressable, Text, StyleSheet, View } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol/icon-symbol";
import { MASK_CORNER_RADIUS } from "./constants";
import type { MaskedTextProps } from "./types";
import { styles } from "./styles";

const maskedWebStyle = {
  filter: "blur(8px)",
  transition: "filter 0.35s ease",
  userSelect: "none",
} as unknown as object;

const revealedWebStyle = {
  filter: "blur(0px)",
  transition: "filter 0.35s ease",
  userSelect: "auto",
} as unknown as object;

export const MaskedText: React.FC<MaskedTextProps> = ({
  children,
  style,
  lightColor,
  darkColor,
  type = "default",
  showToggle = false,
  toggle = false,
}) => {
  const [revealed, setRevealed] = useState(false);
  const color = useThemeColor("foreground", { light: lightColor, dark: darkColor });
  const iconColor = useThemeColor("muted-foreground");

  const onTogglePress = () => {
    setRevealed((r) => !r);
  };

  const handlePress = () => {
    if (toggle) {
      onTogglePress();
      return;
    }
    if (revealed) {
      return;
    }
    setRevealed(false);
  };

  return (
    <View style={styles.wrapper}>
      <Pressable
        style={[
          styles.container,
          { borderRadius: MASK_CORNER_RADIUS },
          !revealed && styles.maskedContainer,
        ]}
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel={
          showToggle ? undefined : revealed ? "Hide text" : "Reveal text"
        }
      >
        <Text
          style={[
            style,
            { color },
            type === "default" ? styles.default : undefined,
            type === "title" ? styles.title : undefined,
            type === "defaultSemiBold" ? styles.defaultSemiBold : undefined,
            type === "subtitle" ? styles.subtitle : undefined,
            type === "link" ? styles.link : undefined,
            revealed ? revealedWebStyle : maskedWebStyle,
          ]}
        >
          {children}
        </Text>
      </Pressable>
      {showToggle && (
        <Pressable
          style={styles.toggleButton}
          onPress={onTogglePress}
          accessibilityRole="button"
          accessibilityLabel={revealed ? "Hide text" : "Reveal text"}
        >
          <IconSymbol
            name={revealed ? "eye.slash" : "eye.fill"}
            size={18}
            color={iconColor as string}
          />
        </Pressable>
      )}
    </View>
  );
};
