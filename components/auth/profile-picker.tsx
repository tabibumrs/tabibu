import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { View, Text, Pressable } from "react-native";
import { useSessionStore } from "@/store/session-store";
import type { Profile } from "@/types/admin";
import { Avatar } from "@/components/ui/avatar";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
  BottomSheet,
  type BottomSheetMethods,
} from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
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
 * Owns its own remove-confirm sheet AND (in "login" context) its own
 * presentation sheet. Deliberately not wrapped in a second, separate
 * BottomSheet by callers — nesting one BottomSheetModal's content inside
 * another's is exactly the kind of duplicated, easy-to-get-wrong sheet
 * management this avoids by keeping it in one place.
 */
export const ProfilePicker = forwardRef<
  ProfilePickerMethods,
  ProfilePickerProps
>(function ProfilePicker({ context = "login", onAdd, onNeedsReauth }, ref) {
  const profiles = useSessionStore((s) => s.profiles);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const switchProfile = useSessionStore((s) => s.switchProfile);
  const removeProfile = useSessionStore((s) => s.removeProfile);

  const [pendingRemove, setPendingRemove] = useState<Profile | null>(null);
  const listSheetRef = useRef<BottomSheetMethods>(null);
  const confirmSheetRef = useRef<BottomSheetMethods>(null);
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

  function confirmRemove(profile: Profile) {
    setPendingRemove(profile);
    confirmSheetRef.current?.present();
  }

  async function handleRemove() {
    if (!pendingRemove) return;
    await removeProfile(pendingRemove.id);
    toast("Profile removed");
    confirmSheetRef.current?.dismiss();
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

  const confirmSheet = (
    <BottomSheet
      ref={confirmSheetRef}
      snapPoints={["32%"]}
      onDismiss={() => setPendingRemove(null)}
      footer={
        <View className="flex-row justify-end gap-3 border-t border-border px-5 py-3">
          <Button
            variant="ghost"
            size="sm"
            onPress={() => confirmSheetRef.current?.dismiss()}
            className="h-10 min-h-0 rounded-full px-5"
            textClassName="text-sm"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onPress={handleRemove}
            className="h-10 min-h-0 rounded-full px-6"
            textClassName="text-sm"
          >
            Remove
          </Button>
        </View>
      }
    >
      <View className="gap-2 p-5">
        <Text className="text-base font-semibold text-foreground">
          Remove profile?
        </Text>
        <Text className="text-sm text-muted-foreground">
          {pendingRemove
            ? `You'll need to sign in again to use ${pendingRemove.installLabel} as ${pendingRemove.user.username}.`
            : ""}
        </Text>
      </View>
    </BottomSheet>
  );

  if (context === "login") {
    return (
      <>
        <BottomSheet ref={listSheetRef} snapPoints={["60%"]}>
          <View style={{ padding: 16 }}>{list}</View>
        </BottomSheet>
        {confirmSheet}
      </>
    );
  }

  return (
    <>
      {list}
      {confirmSheet}
    </>
  );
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
