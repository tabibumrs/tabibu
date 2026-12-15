import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { ActionButtonItem } from "@/components/ui/action-button";

/**
 * Reference/demo triggers for every toast variant and option — a lasting
 * home for this rather than one-off throwaway code, per docs/design.md
 * ("check components/ui/ ... before creating from scratch": this is the
 * place a future reader checks what the toast API can do). Consumed by
 * `components/patients/workspace/patient-workspace.tsx`, which wires
 * these into its floating action button *temporarily*, for manual QA —
 * see that file's own comment for what gets removed once verified.
 */
export function useToastExampleActions(): ActionButtonItem[] {
  const iconColor = useThemeColor("primary-foreground");
  // Both `icon` (Android/menu-fallback/web) and `systemImage` (Fab.Action's
  // native-layout row on iOS) come from the same SF Symbol name, so build
  // both fields together rather than repeating the literal at each entry.
  const iconFields = (name: string) => ({
    icon: <IconSymbol name={name as any} size={20} color={iconColor} />,
    systemImage: name,
  });

  return [
    {
      ...iconFields("bell.fill"),
      label: "Toast: Default",
      onPress: () =>
        toast("Reminder", { description: "This is a default toast." }),
    },
    {
      ...iconFields("checkmark.circle.fill"),
      label: "Toast: Success",
      onPress: () =>
        toast.success("Saved", {
          description: "Changes saved successfully.",
          date: true,
        }),
    },
    {
      ...iconFields("xmark.circle.fill"),
      label: "Toast: Error + action",
      onPress: () =>
        toast.error("Upload failed", {
          description: "The network connection was lost.",
          action: { label: "Retry", onClick: () => toast("Retrying...") },
          duration: 10000,
        }),
    },
    {
      ...iconFields("exclamationmark.triangle.fill"),
      label: "Toast: Warning (whole-card press)",
      onPress: () =>
        toast.warning("Unsaved changes", {
          description: "Tap this entire card to discard your draft.",
          action: {
            label: "Discard",
            showButton: false,
            onClick: () => toast("Draft discarded"),
          },
        }),
    },
    {
      ...iconFields("person.fill"),
      label: "Toast: Image",
      onPress: () =>
        toast("New message", {
          description: "Jane Doe sent you a message.",
          image: { name: "Jane Doe" },
        }),
    },
    {
      ...iconFields("doc.text"),
      label: "Toast: Content (lazy fetch)",
      onPress: () =>
        toast("Order #4821", {
          description: "3 items — tap Show More for details.",
          content: (isOpen: boolean) => <LazyOrderDetails isOpen={isOpen} />,
          actions: [
            {
              label: "Approve",
              onClick: () => toast.success("Order approved"),
            },
            { label: "Reject", onClick: () => toast.error("Order rejected") },
            { label: "Snooze", onClick: () => toast("Snoozed for 1 hour") },
          ],
        }),
    },
    {
      ...iconFields("arrow.clockwise"),
      label: "Toast: Promise",
      onPress: () =>
        toast.promise(fakeDelay(2000), {
          loading: "Syncing records...",
          success: "Records synced",
          error: "Sync failed",
        }),
    },
    {
      ...iconFields("shippingbox.fill"),
      label: "Toast: Progress (image)",
      onPress: () => runFakeUploadExample(),
    },
    {
      ...iconFields("shippingbox.fill"),
      label: "Toast: Progress (icon)",
      onPress: () => runFakeUploadExample(true),
    },
  ];
}

function fakeDelay<T = void>(ms: number, value?: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value as T), ms));
}

function LazyOrderDetails({ isOpen }: { isOpen: boolean }) {
  const [details, setDetails] = useState<string | null>(null);

  // Only fires once actually opened — content() is only invoked while
  // expanded (see toast-card-content.tsx) — demonstrating a data fetch
  // that shouldn't run just because the toast was created.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fakeDelay(600).then(() => {
      if (!cancelled) setDetails("2x Gauze Pads, 1x Bandage Roll");
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  return (
    <View className="gap-1 rounded-2xl bg-secondary p-3">
      <Text className="text-xs font-medium text-secondary-foreground">
        {details ?? "Loading order details..."}
      </Text>
    </View>
  );
}

const UPLOAD_PREVIEW_IMAGE = {
  url: "https://picsum.photos/id/237/200/200.jpg",
};

/** Drives a `toast.progress(...)` card through a fake upload, wiring
 * pause/resume/cancel to actually stop/resume the fake interval — showing
 * the intended real-world usage (an upload's own progress events feeding
 * `value`, `.progress()`'s pause/cancel callbacks controlling the real
 * upload, and `image` previewing the file itself) rather than a purely
 * cosmetic demo. `useIcon` swaps the leading visual for the variant's
 * default icon instead, demoing the no-`image`-supplied fallback. */
function runFakeUploadExample(useIcon = false) {
  const id = useIcon ? "upload-example-icon" : "upload-example";
  let value = 0;
  let paused = false;
  const interval = setInterval(() => {
    if (paused) return;
    value = Math.min(100, value + 10);
    toast.progress("Uploading video.mp4", {
      id,
      value,
      ...(useIcon ? {} : { image: UPLOAD_PREVIEW_IMAGE }),
      onPromisePaused: () => {
        paused = true;
      },
      onPromiseResumed: () => {
        paused = false;
      },
      onPromiseCancelled: () => {
        clearInterval(interval);
        toast.dismiss(id);
      },
    });
    if (value >= 100) {
      clearInterval(interval);
      toast.success("Upload complete", { id, description: "video.mp4" });
    }
  }, 400);
}
