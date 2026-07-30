import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator } from "react-native";
import WebView from "react-native-webview";
import * as Linking from "expo-linking";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { getExtensionToken } from "@/lib/api/extensions";
import { SDKError } from "@/lib/api/http-client";

interface ExtensionWebViewProps {
  extensionName: string;
}

export function ExtensionWebView({ extensionName }: ExtensionWebViewProps) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { activeProfileId, profiles, activeToken } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);

  useEffect(() => {
    if (!profile) {
      setError("No active profile.");
      return;
    }
    const client = getSessionClient(profile.backendUrl, {
      getAuthToken: () => activeToken,
    });
    getExtensionToken(client, extensionName)
      .then((res) => setToken(res.token))
      .catch((err) => {
        const msg = err instanceof SDKError ? err.message : "Failed to load extension UI.";
        setError(msg);
      });
  }, [extensionName, profile, activeToken]);

  if (error) {
    return (
      <View className="items-center rounded-2xl border border-border bg-card px-4 py-8 border-continuous">
        <Text className="text-sm text-danger">{error}</Text>
      </View>
    );
  }

  if (!token || !profile) {
    return (
      <View className="h-48 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }

  const uri = `${profile.backendUrl}/v1/ui/${extensionName}/?token=${token}`;

  return (
    <View className="h-96 overflow-hidden rounded-2xl border border-border border-continuous">
      <WebView
        source={{ uri }}
        onShouldStartLoadWithRequest={(req) => {
          // Open external links in the system browser instead of inside the WebView.
          if (!req.url.startsWith(profile.backendUrl)) {
            void Linking.openURL(req.url);
            return false;
          }
          return true;
        }}
        style={{ flex: 1 }}
      />
    </View>
  );
}
