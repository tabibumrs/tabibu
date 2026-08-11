import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { View, Text, Pressable } from "react-native";
import { useSessionStore } from "@/store/session-store";
import type { Profile } from "@/types/admin";
import { Avatar } from "@/components/ui/avatar";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
  BottomSheet,
  type BottomSheetMethods,
} from "@/components/ui/bottom-sheet";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useThemeColor } from "@/hooks/use-theme-color";

export interface ProfilePickerMethods {
  present: () => void;
  dismiss: () => void;
}

interface ProfilePickerProps {
  /**
   * "login": self-presents in its own BottomSheet (controlled via the
   * forwarded ref) — hidden until present() is called. "settings": renders
   * the list inline instead, since it's a fixed tab section there, not a
   * sheet trigger.
   */
  context?: "login" | "settings";
  onAdd: () => void;
  /** Web always, native only if a token was cleared — route to credentials, pre-filled. */
  onNeedsReauth: (profile: Profile) => void;
}

/**
 * In "login" context, owns its own presentation BottomSheet. Deliberately
 * not wrapped in a second, separate BottomSheet by callers — nesting one
 * BottomSheetModal's content inside another's is exactly the kind of
 * duplicated, easy-to-get-wrong sheet management this avoids by keeping it
 * in one place. Remove confirmation is a plain Alert (components/ui/alert),
 * not a sheet — it never touches this component's own presentation state.
 */
export const ProfilePicker = forwardRef<
  ProfilePickerMethods,
  ProfilePickerProps
>(function ProfilePicker({ context = "login", onAdd, onNeedsReauth }, ref) {
  const profiles = useSessionStore((s) => s.profiles);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const switchProfile = useSessionStore((s) => s.switchProfile);
  const removeProfile = useSessionStore((s) => s.removeProfile);

  const listSheetRef = useRef<BottomSheetMethods>(null);
  const iconPrimary = useThemeColor("primary");

  useImperativeHandle(ref, () => ({
    present: () => listSheetRef.current?.present(),
    dismiss: () => listSheetRef.current?.dismiss(),
  }));

  async function handleSelect(profile: Profile) {
    if (context === "settings" && profile.id === activeProfileId) return;
    const result = await switchProfile(profile.id);
    if (!result.ok) {
      if (result.requiresReauth) {
        onNeedsReauth(profile);
      } else {
        toast.error(result.error);
      }
    }
  }

  async function handleRemove(profile: Profile) {
    await removeProfile(profile.id);
    toast("Profile removed");
  }

  // Alert, not a second BottomSheet — deliberately doesn't touch
  // listSheetRef, so confirming/cancelling a remove never dismisses the
  // profile list underneath it (the two are fully independent
  // presentation layers — AlertHost is mounted at the app root, not
  // nested inside any BottomSheet).
  function confirmRemove(profile: Profile) {
    Alert.alert(
      "Remove profile?",
      `You'll need to sign in again to use ${profile.installLabel} as ${profile.user.username}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => handleRemove(profile),
        },
      ],
    );
  }

  function handleAdd() {
    if (context === "login") listSheetRef.current?.dismiss();
    onAdd();
  }

  const list = (
    <View className="gap-2">
      {profiles.map((profile) => (
        <ProfileRow
          key={profile.id}
          profile={profile}
          active={context === "settings" && profile.id === activeProfileId}
          onPress={() => handleSelect(profile)}
          onRemove={() => confirmRemove(profile)}
        />
      ))}

      <Pressable
        onPress={handleAdd}
        accessibilityRole="button"
        accessibilityLabel="Add another profile"
        className="flex-row items-center gap-3 rounded-xl border border-dashed border-border p-3.5 active:opacity-70 border-continuous"
      >
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent border-continuous">
          <IconSymbol name="person.badge.plus" size={18} color={iconPrimary} />
        </View>
        <Text className="text-sm font-semibold text-primary">
          Add another profile
        </Text>
      </Pressable>
    </View>
  );

  if (context === "login") {
    return (
      <BottomSheet ref={listSheetRef} snapPoints={["60%"]}>
        <View style={{ padding: 16 }}>{list}</View>
      </BottomSheet>
    );
  }

  return list;
});

function ProfileRow({
  profile,
  active,
  onPress,
  onRemove,
}: {
  profile: Profile;
  active: boolean;
  onPress: () => void;
  onRemove: () => void;
}) {
  const iconMuted = useThemeColor("muted-foreground");

  return (
    <Pressable
      onPress={onPress}
      disabled={active}
      accessibilityRole="button"
      accessibilityLabel={`Sign in as ${profile.user.username} on ${profile.installLabel}`}
      className={cn(
        "flex-row items-center gap-3 rounded-xl border border-border bg-card p-3.5 border-continuous",
        active ? "opacity-60" : "active:opacity-80",
      )}
    >
      <Avatar
        given={profile.person?.given_name ?? ""}
        family={profile.person?.family_name ?? ""}
        size={40}
      />
      <View className="flex-1">
        <Text
          className="text-sm font-semibold text-foreground"
          numberOfLines={1}
        >
          {profile.person?.given_name} {profile.person?.family_name}
        </Text>
        <Text className="text-xs text-muted-foreground" numberOfLines={1}>
          {profile.installLabel}
        </Text>
      </View>
      {active ? (
        <Text className="text-xs font-medium text-primary">Active</Text>
      ) : null}
      <Pressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Remove profile"
      >
        <IconSymbol name="trash" size={16} color={iconMuted} />
      </Pressable>
    </Pressable>
  );
}
