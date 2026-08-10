import { Platform } from "react-native";

export function usePlatform() {
  const isWeb = Platform.OS === "web";
  const isNative = !isWeb;
  const isIOS = Platform.OS === "ios";
  const isAndroid = Platform.OS === "android";

  return { isWeb, isNative, isIOS, isAndroid };
}
