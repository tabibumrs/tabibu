import type { StyleProp, TextStyle } from "react-native";

export interface MaskedTextProps {
  children: string;
  style?: StyleProp<TextStyle>;
  lightColor?: string;
  darkColor?: string;
  type?: "default" | "title" | "defaultSemiBold" | "subtitle" | "link";
  /** Renders an eye icon button that toggles the masked state. Hidden by default. */
  showToggle?: boolean;
  toggle?: boolean;
}
