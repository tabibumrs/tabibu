import React from "react";
import { View, Text, Pressable, Modal, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useUIStore } from "@/store/ui-store";
import {
  PILL_MARGIN,
  SIDEBAR_W,
  SIDEBAR_EXPANDED_W,
  MOBILE_PILL_H,
} from "@/components/ui/floating-tab-bar";
import { Button } from "@/components/ui/button";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useWorkspaceStore } from "@/store/workspace-store";
import {
  useQueueStore,
  type Stage,
  STAGE_LABEL,
  STAGE_ORDER,
} from "@/store/queue-store";
import {
  ActionButton,
  type ActionButtonFloatBounds,
  type ActionButtonItem,
} from "@/components/ui/action-button";
import { usePatientVisitActions } from "./use-patient-visit-actions";
import { OrderBasketPanel } from "./order-basket-panel";
import { ClinicalFormsPanel } from "./clinical-forms-panel";
import { useThemeColor } from "@/hooks/use-theme-color";

const MOVE_STAGES = STAGE_ORDER;

// Distance the floating rail keeps from the screen edges when dragged.
const RAIL_MARGIN = 10;
// Height of the default (md) trigger FAB — h-14 in Tailwind = 56px.
const TRIGGER_SIZE = 56;

export function PatientWorkspace({ patientId }: { patientId: string }) {
  const insets = useSafeAreaInsets();
  const { md } = useBreakpoint();
  const primaryColor = useThemeColor("primary");
  const { width: screenW, height: screenH } = useWindowDimensions();

  // ── Draggable rail bounds — the app-shell-aware math ActionButton's
  // generic `float` mode doesn't know about (sidebar width, tab-bar height,
  // safe-area insets). The rail uses a bottom anchor so the trigger FAB
  // stays visually fixed when sub-items fan out upward (side="up").
  // railBaseBottom is the distance from the screen bottom to the trigger's
  // bottom edge at rest (translateY = 0).
  const railBaseTop = insets.top + 120;
  const railBaseBottom = screenH - railBaseTop - TRIGGER_SIZE;
  // Left dock must clear the floating sidebar so the rail doesn't slide
  // underneath it when parked on the left edge. When the sidebar is pinned open
  // we clear its full expanded width; otherwise just the collapsed rail.
  const sidebarPinned = useUIStore((s) => s.sidebarPinned);
  const railLeftBound = md
    ? insets.left +
      PILL_MARGIN +
      (sidebarPinned ? SIDEBAR_EXPANDED_W : SIDEBAR_W) +
      RAIL_MARGIN
    : insets.left + RAIL_MARGIN;
  // On mobile the floating tab bar occupies the bottom; clear it so the rail
  // can't be dragged behind it.
  const bottomClearance = md
    ? insets.bottom + RAIL_MARGIN
    : insets.bottom + PILL_MARGIN + MOBILE_PILL_H + RAIL_MARGIN;

  const floatBounds: ActionButtonFloatBounds = {
    anchorRight: RAIL_MARGIN,
    anchorBottom: railBaseBottom,
    minTranslateX: ({ width }: { width: number; height: number }) =>
      railLeftBound + RAIL_MARGIN + width - screenW,
    minTranslateY: ({ height }: { width: number; height: number }) =>
      insets.top + RAIL_MARGIN - railBaseTop - TRIGGER_SIZE + height,
    maxTranslateY: () => railBaseBottom - bottomClearance,
  };

  const railPosition = useUIStore((s) => s.railPosition);
  const setRailPosition = useUIStore((s) => s.setRailPosition);

  const panel = useWorkspaceStore((s) => s.panel);
  const open = useWorkspaceStore((s) => s.open);
  const close = useWorkspaceStore((s) => s.close);
  const moveOpen = useWorkspaceStore((s) => s.moveOpen);
  const setMoveOpen = useWorkspaceStore((s) => s.setMoveOpen);

  const setStage = useQueueStore((s) => s.setStage);
  const { activeEntry } = usePatientVisitActions(patientId);

  const railItems: ActionButtonItem[] = [
    {
      label: "Order basket",
      icon: <IconSymbol name="cart" size={18} color="#ffffff" />,
      onPress: () => open("orders"),
    },
    {
      label: "Clinical forms",
      icon: <IconSymbol name="doc.text" size={18} color="#ffffff" />,
      onPress: () => open("forms"),
    },
  ];

  function handleMove(stage: Stage) {
    if (activeEntry) {
      setStage(activeEntry.id, stage);
    }
    setMoveOpen(false);
  }

  return (
    <>
      <ActionButton
        float
        floatBounds={floatBounds}
        initialPosition={railPosition ?? undefined}
        onPositionChange={(side, topFraction) =>
          setRailPosition({ side, topFraction })
        }
        items={railItems}
        side="up"
      />

      {/* Move in queue modal */}
      <Modal
        visible={moveOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoveOpen(false)}
      >
        <Pressable
          className="flex-1 items-center justify-center bg-black/40"
          onPress={() => setMoveOpen(false)}
        >
          <Pressable
            onPress={() => {}}
            className="mx-6 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl border-continuous"
          >
            <View className="border-b border-border px-4 py-3">
              <Text className="text-base font-semibold text-foreground">
                Move in queue
              </Text>
              <Text className="mt-0.5 text-sm text-muted-foreground">
                Select the next stage for this patient
              </Text>
            </View>
            {MOVE_STAGES.map((stage) => {
              const current = activeEntry?.stage === stage;
              return (
                <Pressable
                  key={stage}
                  onPress={() => handleMove(stage)}
                  className={`flex-row items-center justify-between border-b border-border px-4 py-3 active:bg-accent ${current ? "bg-accent" : ""}`}
                >
                  <Text
                    className={`text-sm font-medium ${current ? "text-primary" : "text-foreground"}`}
                  >
                    {STAGE_LABEL[stage]}
                  </Text>
                  {current ? (
                    <IconSymbol
                      name="checkmark"
                      size={14}
                      color={primaryColor}
                    />
                  ) : null}
                </Pressable>
              );
            })}
            <View className="flex-row justify-end gap-2 px-4 py-3">
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setMoveOpen(false)}
                className="h-9 min-h-0 rounded-full px-4"
                textClassName="text-sm"
              >
                Cancel
              </Button>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Slide-in panels */}
      <OrderBasketPanel
        open={panel === "orders"}
        onClose={close}
        patientId={patientId}
      />
      <ClinicalFormsPanel open={panel === "forms"} onClose={close} />
    </>
  );
}
