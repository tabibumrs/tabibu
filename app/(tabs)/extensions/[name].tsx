import { useRef, useState, type ReactNode } from "react";
import { View, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Alert } from "@/components/ui/alert";
import {
  ScreenLayout,
  useScreenLayout,
} from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { StatusPill } from "@/components/ui/status-pill";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
  BottomSheet,
  type BottomSheetMethods,
} from "@/components/ui/bottom-sheet";
import { ExtensionWebView } from "@/components/extension/ExtensionWebView";
import { useExtensionsStore } from "@/store/extensions-store";
import type { Extension } from "@/types/extensions";
import { formatDate } from "@/lib/format";
import { ExtensionLogs } from "@/components/extension/extension-logs";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "config", label: "Config" },
  { id: "logs", label: "Logs" },
  { id: "ui", label: "UI" },
];

export default function ExtensionDetailScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const ext = useExtensionsStore((s) =>
    s.extensions.find((e) => e.name === name),
  );

  const tabs = ext?.has_ui ? TABS : TABS.filter((t) => t.id !== "ui");

  const config: ScreenLayoutConfig = {
    module: "extensions",
    title: ext?.name ?? "Extension",
    tabs,
  };

  return (
    <ScreenLayout config={config}>
      {ext ? <Body ext={ext} /> : <NotFound />}
    </ScreenLayout>
  );
}

function NotFound() {
  return (
    <View className="items-center gap-3 px-4 py-16">
      <Text className="text-sm text-muted-foreground">
        Extension not found.
      </Text>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full px-4"
        onPress={() => router.back()}
      >
        Go back
      </Button>
    </View>
  );
}

function Body({ ext }: { ext: Extension }) {
  const { activeTab } = useScreenLayout();
  switch (activeTab) {
    case "config":
      return <ConfigTab ext={ext} />;
    case "ui":
      return <UITab ext={ext} />;
    case "logs":
      return <ExtensionLogs name={ext.name} running={ext.status === "running"} />;
    default:
      return <OverviewTab ext={ext} />;
  }
}

// ── Shared card ──────────────────────────────────────────────────────────────

function Card({
  title,
  icon,
  children,
  action,
}: {
  title: string;
  icon?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-5 border-continuous">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          {icon ? (
            <IconSymbol name={icon as any} size={16} color="#7C3AED" />
          ) : null}
          <Text className="text-base font-semibold text-foreground">
            {title}
          </Text>
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <View className="gap-0.5">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-sm font-medium text-foreground">
        {value || "—"}
      </Text>
    </View>
  );
}

// ── Overview tab ─────────────────────────────────────────────────────────────

function OverviewTab({ ext }: { ext: Extension }) {
  const enableExtension = useExtensionsStore((s) => s.enableExtension);
  const disableExtension = useExtensionsStore((s) => s.disableExtension);
  const reloadExtension = useExtensionsStore((s) => s.reloadExtension);
  const removeExtension = useExtensionsStore((s) => s.removeExtension);
  const removeSheetRef = useRef<BottomSheetMethods>(null);
  const [removing, setRemoving] = useState(false);
  const [reloading, setReloading] = useState(false);

  const handleToggle = async (enabled: boolean) => {
    try {
      if (enabled) await enableExtension(ext.name);
      else await disableExtension(ext.name);
    } catch {
      Alert.alert("Error", "Failed to update extension status.");
    }
  };

  const primary = useThemeColor("primary");
  const handleReload = async () => {
    setReloading(true);
    try {
      await reloadExtension(ext.name);
    } catch {
      Alert.alert("Error", "Failed to reload extension.");
    } finally {
      setReloading(false);
    }
  };

  const [updating, setUpdating] = useState(false);
  const handleUpdate = async () => {
    setUpdating(true);
    const res = await useExtensionsStore.getState().updateExtension(ext.name);
    setUpdating(false);
    if (!res.ok) toast.error("Update failed", { description: res.error });
    else toast.success(`${ext.name} is up to date`);
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await removeExtension(ext.name);
      router.back();
    } catch {
      Alert.alert("Error", "Failed to remove extension.");
      setRemoving(false);
    }
  };

  return (
    <View className="gap-4 pt-2">
      <Card title="Status" icon="square.3.layers.3d">
        <View className="flex-row items-center justify-between">
          <View className="gap-1">
            <StatusPill status={ext.status} />
            {ext.stopped_at ? (
              <Text className="text-xs text-muted-foreground">
                Stopped {formatDate(ext.stopped_at)}
              </Text>
            ) : null}
          </View>
          <Switch value={ext.is_enabled} onValueChange={handleToggle} />
        </View>
      </Card>

      <Card title="Details" icon="info.circle">
        <View className="flex-row flex-wrap gap-x-12 gap-y-3">
          <Detail label="Version" value={ext.version} />
          <Detail label="Category" value={ext.category} />
          <Detail label="Author" value={ext.author} />
          <Detail
            label="Installed"
            value={ext.installed_at ? formatDate(ext.installed_at) : null}
          />
          <Detail
            label="Last updated"
            value={
              ext.last_updated_at ? formatDate(ext.last_updated_at) : "Never"
            }
          />
          <Detail
            label="Auto-update"
            value={ext.auto_update ? "Enabled" : "Disabled"}
          />
        </View>
      </Card>

      <Card title="Actions" icon="wrench.and.screwdriver">
        <View className="flex-row flex-wrap gap-3">
          <Button
            variant="outline"
            size="sm"
            className="rounded-full px-4"
            onPress={handleReload}
            disabled={reloading}
            icon={
              <IconSymbol name="arrow.clockwise" size={15} color={primary} />
            }
          >
            {reloading ? "Reloading…" : "Reload"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full px-4"
            onPress={handleUpdate}
            disabled={updating}
            icon={<IconSymbol name="square.and.arrow.down" size={15} color={primary} />}
          >
            {updating ? "Updating…" : "Update"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full border-danger px-4"
            textClassName="text-danger"
            onPress={() => removeSheetRef.current?.present()}
          >
            Remove
          </Button>
        </View>
      </Card>

      <BottomSheet
        ref={removeSheetRef}
        snapPoints={[0.35]}
        actions={[
          {
            key: "cancel",
            label: "Cancel",
            icon: "xmark",
            onPress: () => removeSheetRef.current?.dismiss(),
          },
          {
            key: "remove",
            label: "Remove",
            icon: "trash",
            onPress: handleRemove,
            primary: true,
            tint: "danger",
            loading: removing,
          },
        ]}
      >
        <View className="px-6 pt-4 pb-6 gap-2">
          <Text className="text-lg font-semibold text-foreground">
            Remove {ext.name}?
          </Text>
          <Text className="text-sm text-muted-foreground">
            This will stop and uninstall the extension. Its configuration will
            be deleted and cannot be recovered.
          </Text>
        </View>
      </BottomSheet>
    </View>
  );
}

// ── Config tab ───────────────────────────────────────────────────────────────

function ConfigTab({ ext }: { ext: Extension }) {
  const updateConfig = useExtensionsStore((s) => s.updateConfig);
  const [draft] = useState<Record<string, string>>(ext.config ?? {});
  const [saving, setSaving] = useState(false);
  const entries = Object.entries(draft);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateConfig(ext.name, draft);
    } catch {
      Alert.alert("Error", "Failed to save configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-4 pt-2">
      {entries.length === 0 ? (
        <View className="items-center rounded-2xl border border-border bg-card px-4 py-10 border-continuous">
          <Text className="text-sm text-muted-foreground">
            This extension has no configurable settings.
          </Text>
        </View>
      ) : (
        <Card title="Configuration" icon="gearshape">
          <View className="gap-4">
            {entries.map(([key, value]) => (
              <Detail key={key} label={key} value={value} />
            ))}
            <Button
              variant="outline"
              size="sm"
              className="rounded-full px-4 self-start"
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save Changes"}
            </Button>
          </View>
        </Card>
      )}
    </View>
  );
}

// ── UI tab ───────────────────────────────────────────────────────────────────

function UITab({ ext }: { ext: Extension }) {
  if (!ext.has_ui) {
    return (
      <View className="items-center rounded-2xl border border-border bg-card px-4 py-10 mt-2 border-continuous">
        <Text className="text-sm text-muted-foreground">
          This extension does not have a UI.
        </Text>
      </View>
    );
  }
  return (
    <View className="gap-4 pt-2">
      <ExtensionWebView extensionName={ext.name} />
    </View>
  );
}
