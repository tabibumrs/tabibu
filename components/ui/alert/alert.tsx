import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";
import { useAlertStore, type AlertRequest } from "./alert-store";
import type { AlertButton, AlertStatic } from "./types";

const CARD_MAX_WIDTH = 340;

/**
 * Non-iOS Alert — RN's own Alert.alert doesn't reliably render on web (and
 * Android's styling doesn't match this app's iOS-led design language), so
 * this renders a styled Modal instead, matching the iOS system alert look
 * (see the design reference this was built against: dark rounded card,
 * left-aligned title/message, full-capsule buttons, stacked vertically
 * past two options).
 */
export const Alert: AlertStatic = {
  alert(title, message, buttons, options) {
    useAlertStore.getState().show({
      title,
      message,
      buttons: buttons && buttons.length > 0 ? buttons : [{ text: "OK" }],
      options,
    });
  },
};

export function AlertHost() {
  const request = useAlertStore((s) => s.request);
  const dismiss = useAlertStore((s) => s.dismiss);

  const fgColor = useThemeColor("foreground");
  const mutedColor = useThemeColor("muted-foreground");
  const destructiveColor = useThemeColor("destructive");
  const secondaryFgColor = useThemeColor("secondary-foreground");

  if (!request) return null;
  return (
    <AlertModal
      request={request}
      dismiss={dismiss}
      fgColor={fgColor}
      mutedColor={mutedColor}
      destructiveColor={destructiveColor}
      secondaryFgColor={secondaryFgColor}
    />
  );
}

function AlertModal({
  request,
  dismiss,
  fgColor,
  mutedColor,
  destructiveColor,
  secondaryFgColor,
}: {
  request: AlertRequest;
  dismiss: () => void;
  fgColor: string;
  mutedColor: string;
  destructiveColor: string;
  secondaryFgColor: string;
}) {
  const cancelable = request.options?.cancelable ?? true;

  function handleDismiss() {
    if (!cancelable) return;
    dismiss();
    request.options?.onDismiss?.();
  }

  function handleButtonPress(button: AlertButton) {
    dismiss();
    button.onPress?.();
  }

  const stacked = request.buttons.length > 2;

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      statusBarTranslucent
      onRequestClose={handleDismiss}
    >
      <Pressable style={styles.backdrop} onPress={handleDismiss}>
        <Pressable style={styles.cardWrap} onPress={(e) => e.stopPropagation()}>
          <Glass
            interactive
            radius={24}
            fallbackClassName="bg-card border border-border"
            style={styles.card}
          >
            <View className="gap-1 px-5 pt-5 pb-4">
              <Text
                className="text-base font-bold"
                style={{ color: fgColor }}
                selectable
              >
                {request.title}
              </Text>
              {request.message ? (
                <Text
                  className="text-sm"
                  style={{ color: mutedColor }}
                  selectable
                >
                  {request.message}
                </Text>
              ) : null}
            </View>
            <View
              className={cn(
                "gap-2 px-4 pb-4",
                stacked ? "flex-col" : "flex-row",
              )}
            >
              {request.buttons.map((button, i) => (
                <HapticPressable
                  key={i}
                  onPress={() => handleButtonPress(button)}
                  className={cn(
                    "items-center justify-center rounded-full bg-secondary py-3.5",
                    stacked ? "w-full" : "flex-1",
                  )}
                  accessibilityRole="button"
                  accessibilityLabel={button.text ?? "OK"}
                  // An alert interrupts the user for a decision — the
                  // confirm/destructive choice is exactly the "consequential"
                  // press haptics are reserved for. Cancel just backs out.
                  hapticsDisabled={button.style === "cancel"}
                >
                  <Text
                    className={cn(
                      "text-base",
                      button.isPreferred ? "font-bold" : "font-semibold",
                    )}
                    style={{
                      color:
                        button.style === "destructive"
                          ? destructiveColor
                          : button.style === "cancel"
                            ? secondaryFgColor
                            : fgColor,
                    }}
                  >
                    {button.text ?? "OK"}
                  </Text>
                </HapticPressable>
              ))}
            </View>
          </Glass>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  cardWrap: {
    width: "100%",
    maxWidth: CARD_MAX_WIDTH,
  },
  card: {
    borderCurve: "continuous",
  },
});
