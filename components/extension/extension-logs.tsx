import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { RealtimeClient, type ConnectionStatus } from "@/lib/api/websocket-client";
import { StatusPill } from "@/components/ui/status-pill";
import { useSessionStore } from "@/store/session-store";

const MAX_LINES = 400;

function wsUrl(name: string): string {
  const { activeProfileId, profiles, activeToken } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  const base = (profile?.backendUrl ?? "").replace(/^http/, "ws");
  return `${base}/v1/extensions/${encodeURIComponent(name)}/logs/ws?token=${encodeURIComponent(activeToken ?? "")}`;
}

/**
 * Live tail of an extension's own log (GET /extensions/:name/logs/ws,
 * proxied to the extension process). Raw text in the log console's
 * monospace (docs/design.md: monospace only for raw machine text); the
 * socket opens while the tab is mounted and closes with it.
 */
export function ExtensionLogs({ name, running }: { name: string; running: boolean }) {
  const [lines, setLines] = useState<string[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!running) return;
    const client = new RealtimeClient({
      buildUrl: () => wsUrl(name),
      raw: true,
      onMessage: (data) => {
        const fresh = String(data).split("\n").filter(Boolean);
        setLines((prev) => [...prev, ...fresh].slice(-MAX_LINES));
      },
      onStatusChange: setStatus,
    });
    client.connect();
    return () => client.disconnect();
  }, [name, running]);

  return (
    <View className="gap-3 pt-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-lg font-semibold text-foreground">Logs</Text>
        <StatusPill
          status={running ? status : "stopped"}
          tone={!running ? "neutral" : status === "connected" ? "success" : "warning"}
          label={!running ? "Not running" : status === "connected" ? "Live" : "Connecting…"}
          size="sm"
        />
      </View>
      <View className="rounded-3xl bg-card p-3" style={{ borderCurve: "continuous" }}>
        <ScrollView
          ref={scrollRef}
          style={{ height: 420 }}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          nestedScrollEnabled
        >
          {lines.length === 0 ? (
            <Text className="text-sm text-muted-foreground">
              {running ? "Waiting for log output…" : "Start the extension to see its logs."}
            </Text>
          ) : (
            lines.map((l, i) => (
              <Text key={i} className="font-mono text-xs leading-5 text-foreground" selectable>
                {l}
              </Text>
            ))
          )}
        </ScrollView>
      </View>
    </View>
  );
}
