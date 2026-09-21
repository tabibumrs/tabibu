import { forwardRef, useImperativeHandle, useRef } from "react";
import { ScrollView, View, Text } from "react-native";
import { useSessionStore } from "@/store/session-store";
import type { Profile } from "@/types/admin";
import { Avatar } from "@/components/ui/avatar";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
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
   * "login": self-presents in its own BottomSheet via the forwarded ref.
   * "settings": renders the list inline (a fixed tab section, not a sheet).
   */
  context?: "login" | "settings";
  onAdd: () => void;
  /** Web always, native only if a token was cleared — route to credentials, pre-filled. */
  onNeedsReauth: (profile: Profile) => void;
}

/**
 * Owns its own BottomSheet in "login" context — never nest a second
 * BottomSheet around it. Remove confirmation is a plain Alert, independent
 * of this component's sheet state.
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

  // Alert, not a second BottomSheet — doesn't touch listSheetRef, so
  // confirming/cancelling a remove never dismisses the profile list under it.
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
    <ScrollView className="flex-1 w-full mt-8 md:mt-12 md:px-4">
      {profiles.map((profile) => (
        <ProfileRow
          key={profile.id}
          profile={profile}
          active={context === "settings" && profile.id === activeProfileId}
          onPress={() => handleSelect(profile)}
          onRemove={() => confirmRemove(profile)}
        />
      ))}

      <HapticPressable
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
      </HapticPressable>
    </ScrollView>
  );

  if (context === "login") {
    return (
      <BottomSheet ref={listSheetRef} snapPoints={["60%"]}>
        {list}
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
    <View
      className={cn(
        "flex-row items-center gap-3 rounded-xl border border-border bg-card p-3.5 border-continuous mb-2",
        active ? "opacity-60" : undefined,
      )}
    >
      {/* Row Pressable wraps the remove button, not vice versa — nesting
          the other way renders a <button> inside a <button> on web, which
          the browser rejects. */}
      <HapticPressable
        onPress={onPress}
        disabled={active}
        accessibilityRole="button"
        accessibilityLabel={`Sign in as ${profile.user.username} on ${profile.installLabel}`}
        className={cn(
          "flex-1 flex-row items-center gap-3",
          active ? undefined : "active:opacity-80",
        )}
        hapticsDisabled={active}
      >
        <Avatar
          given={profile.person?.given_name ?? ""}
          family={profile.person?.family_name ?? ""}
          dimensions={40}
          size="sm"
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
      </HapticPressable>
      <HapticPressable
        onPress={onRemove}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Remove profile"
      >
        <IconSymbol name="trash" size={16} color={iconMuted} />
      </HapticPressable>
    </View>
  );
}
