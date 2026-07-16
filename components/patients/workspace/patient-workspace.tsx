import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  Modal,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  clamp,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useUIStore } from "@/store/ui-store";
import {
  PILL_MARGIN,
  SIDEBAR_W,
  SIDEBAR_EXPANDED_W,
  MOBILE_PILL_H,
} from "@/components/ui/floating-tab-bar/floating-tab-bar";
import { Button } from "@/components/ui/button";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useWorkspaceStore } from "@/store/workspace-store";
import {
  useQueueStore,
  type Stage,
  STAGE_LABEL,
  STAGE_ORDER,
} from "@/store/queue-store";
import { usePatientsStore } from "@/store/patients-store";
import { ActionButton } from "@/components/ui/action-button";
import type { ActionButtonItem } from "@/components/ui/action-button";
import { OrderBasketPanel } from "./order-basket-panel";
import { VisitNotePanel } from "./visit-note-panel";
import { ClinicalFormsPanel } from "./clinical-forms-panel";
import { RecordVitalsModal } from "@/components/clinical/record-vitals-modal";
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

  // ── Draggable rail position ────────────────────────────────────────────────
  // The rail uses a bottom anchor so the trigger FAB stays visually fixed when
  // sub-items fan out upward (side="up"). railBaseBottom is the distance from
  // the screen bottom to the trigger's bottom edge at rest (ty = 0).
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
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const railW = useSharedValue(0);
  const railH = useSharedValue(0);
  const [measured, setMeasured] = useState(false);
  const savedRailPosition = useUIStore((s) => s.railPosition);
  const setRailPosition = useUIStore((s) => s.setRailPosition);
  const [railSide, setRailSide] = useState<"left" | "right">(
    savedRailPosition?.side ?? "right",
  );

  const persistPosition = useCallback(
    (side: "left" | "right", topFraction: number) => {
      setRailPosition({ side, topFraction });
      setRailSide(side);
    },
    [setRailPosition],
  );

  const onRailLayout = (e: LayoutChangeEvent) => {
    railW.value = e.nativeEvent.layout.width;
    railH.value = e.nativeEvent.layout.height;
    if (!measured) setMeasured(true);
  };

  const dragGesture = Gesture.Pan()
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      const minTx = railLeftBound + RAIL_MARGIN + railW.value - screenW;
      const minTy =
        insets.top + RAIL_MARGIN - railBaseTop - TRIGGER_SIZE + railH.value;
      const maxTy = railBaseBottom - bottomClearance;
      tx.value = clamp(startX.value + e.translationX, minTx, 0);
      ty.value = clamp(startY.value + e.translationY, minTy, maxTy);
    })
    .onEnd(() => {
      const minTx = railLeftBound + RAIL_MARGIN + railW.value - screenW;
      // Dock to whichever horizontal edge the pill's center is closest to.
      const centerX = screenW - RAIL_MARGIN - railW.value / 2 + tx.value;
      const snapLeft = centerX < screenW / 2;
      tx.value = withTiming(snapLeft ? minTx : 0, {
        duration: 200,
        easing: Easing.out(Easing.cubic),
      });

      const topFraction = (railBaseTop + ty.value) / screenH;
      runOnJS(persistPosition)(snapLeft ? "left" : "right", topFraction);
    });

  const railStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  // Restore the persisted position once the pill has been measured.
  useEffect(() => {
    if (!measured) return;
    const minTx = railLeftBound + RAIL_MARGIN + railW.value - screenW;
    const minTy =
      insets.top + RAIL_MARGIN - railBaseTop - TRIGGER_SIZE + railH.value;
    const maxTy = railBaseBottom - bottomClearance;
    if (!savedRailPosition) {
      // Default: trigger rests at the bottom of the safe area.
      ty.value = maxTy;
      setRailSide("right");
      return;
    }
    tx.value = savedRailPosition.side === "left" ? minTx : 0;
    setRailSide(savedRailPosition.side);
    ty.value = clamp(
      savedRailPosition.topFraction * screenH - railBaseTop,
      minTy,
      maxTy,
    );
    // Run only once the size is known; later resizes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured]);

  // Keep the rail on-screen and edge-docked after rotation / window resize.
  useEffect(() => {
    const minTx = railLeftBound + RAIL_MARGIN + railW.value - screenW;
    const minTy =
      insets.top + RAIL_MARGIN - railBaseTop - TRIGGER_SIZE + railH.value;
    const maxTy = railBaseBottom - bottomClearance;
    const centerX = screenW - RAIL_MARGIN - railW.value / 2 + tx.value;
    const snapLeft = centerX < screenW / 2;
    const targetTx = snapLeft ? minTx : clamp(tx.value, minTx, 0);
    tx.value = withTiming(targetTx, {
      duration: 200,
      easing: Easing.out(Easing.cubic),
    });
    ty.value = clamp(ty.value, minTy, maxTy);
    setRailSide(snapLeft ? "left" : "right");
  }, [
    screenW,
    screenH,
    insets.top,
    insets.bottom,
    railBaseBottom,
    railLeftBound,
    tx,
    ty,
    railW,
    railH,
  ]);
  const panel = useWorkspaceStore((s) => s.panel);
  const actionsOpen = useWorkspaceStore((s) => s.actionsOpen);
  const open = useWorkspaceStore((s) => s.open);
  const close = useWorkspaceStore((s) => s.close);
  const setActions = useWorkspaceStore((s) => s.setActions);

  const patient = usePatientsStore((s) =>
    s.patients.find((p) => p.id === patientId),
  );
  const startVisit = usePatientsStore((s) => s.startVisit);
  const endVisit = usePatientsStore((s) => s.endVisit);
  const queue = useQueueStore((s) => s.queue);
  const setStage = useQueueStore((s) => s.setStage);

  const [moveOpen, setMoveOpen] = useState(false);

  const railItems: ActionButtonItem[] = [
    {
      label: "Order basket",
      icon: <IconSymbol name="cart" size={18} color="#ffffff" />,
      onPress: () => open("orders"),
    },
    {
      label: "Visit note",
      icon: <IconSymbol name="pencil" size={18} color="#ffffff" />,
      onPress: () => open("note"),
    },
    {
      label: "Clinical forms",
      icon: <IconSymbol name="doc.text" size={18} color="#ffffff" />,
      onPress: () => open("forms"),
    },
    {
      label: "Record vitals",
      icon: <IconSymbol name="heart.text.square" size={18} color="#ffffff" />,
      onPress: () => open("vitals"),
    },
  ];

  const activeEntry = queue.find(
    (e) => e.patientId === patientId && e.stage !== "completed",
  );
  const hasActiveVisit = patient?.hasActiveVisit ?? false;

  function handleVisitToggle() {
    setActions(false);
    if (hasActiveVisit) {
      endVisit(patientId);
    } else {
      startVisit(patientId);
    }
  }

  function handleMove(stage: Stage) {
    if (activeEntry) {
      setStage(activeEntry.id, stage);
    }
    setMoveOpen(false);
  }

  return (
    <>
      <Animated.View
        pointerEvents="box-none"
        style={[
          { position: "absolute", right: RAIL_MARGIN, bottom: railBaseBottom },
          railStyle,
        ]}
      >
        <GestureDetector gesture={dragGesture}>
          <ActionButton
            onLayout={onRailLayout}
            items={railItems}
            side="up"
            labelPosition={railSide === "left" ? "right" : "left"}
          />
        </GestureDetector>
      </Animated.View>

      {/* Actions dropdown */}
      <Modal
        visible={actionsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setActions(false)}
      >
        <Pressable
          className="flex-1 bg-black/30"
          onPress={() => setActions(false)}
        >
          <Pressable
            onPress={() => {}}
            style={{
              marginTop: insets.top + 64,
              marginRight: 16,
              alignSelf: "flex-end",
            }}
            className="w-72 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            {/* Visit section */}
            <View className="border-b border-border px-4 py-2">
              <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Visit
              </Text>
            </View>
            <Pressable
              onPress={handleVisitToggle}
              className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
            >
              <IconSymbol
                name={hasActiveVisit ? "xmark.circle" : "play.circle"}
                size={17}
                color={hasActiveVisit ? "#DC2626" : primaryColor}
              />
              <Text
                className={`text-sm font-medium ${hasActiveVisit ? "text-danger" : "text-foreground"}`}
              >
                {hasActiveVisit ? "End active visit" : "Start visit"}
              </Text>
              {hasActiveVisit ? (
                <View className="ml-auto rounded-full bg-success-soft px-2 py-0.5">
                  <Text className="text-[10px] font-semibold text-success">
                    Active
                  </Text>
                </View>
              ) : null}
            </Pressable>

            {activeEntry ? (
              <Pressable
                onPress={() => {
                  setActions(false);
                  setMoveOpen(true);
                }}
                className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
              >
                <IconSymbol
                  name="arrow.right.circle"
                  size={17}
                  color={primaryColor}
                />
                <View className="flex-1">
                  <Text className="text-sm font-medium text-foreground">
                    Move in queue
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {STAGE_LABEL[activeEntry.stage]}
                  </Text>
                </View>
                <IconSymbol name="chevron.right" size={13} color="#9ca3af" />
              </Pressable>
            ) : null}

            {/* Patient section */}
            <View className="border-t border-border px-4 py-2">
              <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Patient
              </Text>
            </View>
            <Pressable
              onPress={() => setActions(false)}
              className="flex-row items-center gap-3 border-t border-border px-4 py-3 active:bg-accent"
            >
              <IconSymbol name="pencil" size={17} color={primaryColor} />
              <Text className="text-sm font-medium text-foreground">
                Edit information
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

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
            className="mx-6 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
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
      <VisitNotePanel
        open={panel === "note"}
        onClose={close}
        patientId={patientId}
      />
      <ClinicalFormsPanel open={panel === "forms"} onClose={close} />
      <RecordVitalsModal
        open={panel === "vitals"}
        onClose={close}
        patientId={patientId}
      />
    </>
  );
}
