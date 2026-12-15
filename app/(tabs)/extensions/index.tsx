import { useEffect } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { StatusPill } from "@/components/ui/status-pill";
import { Switch } from "@/components/ui/switch";
import { useExtensionsStore } from "@/store/extensions-store";
import type { Extension } from "@/types/extensions";
import { Spinner } from "@/components/ui/spinner";
import { forms } from "@/lib/forms/runtime";

const CONFIG: ScreenLayoutConfig = {
  module: "extensions",
  title: "Extensions",
  subtitle: "Manage integrations and add-ons",
  summaryCards: [
    { id: "installed", title: "Installed", value: "—", subtitle: "Total installed", icon: "puzzlepiece.extension.fill", useLive: () => ({ value: useExtensionsStore((s) => s.extensions.length) }) },
    { id: "running", title: "Running", value: "—", subtitle: "Up right now", icon: "play.circle", iconColor: "success", useLive: () => ({ value: useExtensionsStore((s) => s.extensions.filter((e) => e.status === "running").length) }) },
    { id: "stopped", title: "Stopped", value: "—", subtitle: "Disabled or crashed", icon: "pause.circle", iconColor: "neutral", useLive: () => ({ value: useExtensionsStore((s) => s.extensions.filter((e) => e.status !== "running").length) }) },
    { id: "with-ui", title: "With a UI", value: "—", subtitle: "Embedded screens", icon: "macwindow", iconColor: "info", useLive: () => ({ value: useExtensionsStore((s) => s.extensions.filter((e) => e.has_ui).length) }) },
  ],
  actions: [
    { label: "Install extension", icon: "plus", primary: true, onPress: () => forms.open("extensions.install") },
  ],
  tabs: [
    { id: "installed", label: "Installed" },
    { id: "marketplace", label: "Marketplace" },
  ],
};

export default function ExtensionsScreen() {
  const fetchExtensions = useExtensionsStore((s) => s.fetchExtensions);

  useEffect(() => {
    void fetchExtensions();
  }, [fetchExtensions]);

  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="installed">
        <ScreenLayoutScrollView>
          <InstalledList />
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="marketplace">
        <ScreenLayoutScrollView>
          <Marketplace />
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

function InstalledList() {
  const extensions = useExtensionsStore((s) => s.extensions);
  const loading = useExtensionsStore((s) => s.loading);
  const error = useExtensionsStore((s) => s.error);
  const enableExtension = useExtensionsStore((s) => s.enableExtension);
  const disableExtension = useExtensionsStore((s) => s.disableExtension);

  if (loading) {
    return (
      <View className="items-center py-12">
        <Spinner size="lg" />
      </View>
    );
  }

  if (error) {
    return (
      <View className="items-center px-4 py-12">
        <Text className="text-sm text-danger">{error}</Text>
      </View>
    );
  }

  if (extensions.length === 0) {
    return (
      <View className="items-center rounded-3xl bg-card px-4 py-12 mt-2 border-continuous">
        <Text className="text-sm font-medium text-foreground">No extensions installed</Text>
        <Text className="mt-1 text-sm text-muted-foreground">
          Install an extension from the Marketplace tab.
        </Text>
      </View>
    );
  }

  return (
    <View className="gap-2 pt-2">
      {/* One grouped surface; rows part by spacing, never a line. */}
      <View className="overflow-hidden rounded-3xl bg-card py-1 border-continuous">
        {extensions.map((ext) => (
          <ExtensionRow
            key={ext.id}
            ext={ext}
            onToggle={(enabled) =>
              enabled ? enableExtension(ext.name) : disableExtension(ext.name)
            }
            onPress={() => router.push(`/extensions/${ext.name}`)}
          />
        ))}
      </View>
    </View>
  );
}

function ExtensionRow({
  ext,
  onToggle,
  onPress,
}: {
  ext: Extension;
  onToggle: (enabled: boolean) => void;
  onPress: () => void;
}) {
  return (
    <Pressable
      className="flex-row items-center gap-3 px-4 py-3.5 active:opacity-70"
      onPress={onPress}
    >
      <View className="flex-1 min-w-0 gap-1">
        <View className="flex-row items-center gap-2 flex-wrap">
          <Text className="font-semibold text-foreground" numberOfLines={1}>
            {ext.name}
          </Text>
          <Text className="text-xs text-muted-foreground">v{ext.version}</Text>
          <StatusPill status={ext.status} size="sm" />
        </View>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {ext.description || ext.category}
        </Text>
      </View>
      <Switch value={ext.is_enabled} onValueChange={onToggle} />
    </Pressable>
  );
}

function Marketplace() {
  return (
    <View className="items-center rounded-3xl bg-card px-4 py-12 mt-2 border-continuous">
      <Text className="text-sm font-medium text-foreground">Coming soon</Text>
      <Text className="mt-1 text-sm text-muted-foreground">
        The extension marketplace is not yet available.
      </Text>
    </View>
  );
}
