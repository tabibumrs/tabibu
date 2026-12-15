import { View, Text } from "react-native";
import { useSessionStore } from "@/store/session-store";
import type { Profile } from "@/types/admin";
import { Avatar } from "@/components/ui/avatar";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { useThemeColor } from "@/hooks/use-theme-color";

interface ProfilePickerProps {
  /** "Add another profile" — the global profile sheet moves on to its
   * server step. */
  onAdd: () => void;
  /** The chosen profile has no stored token (web always, native if one was
   * cleared) — the caller takes the user to sign in, pre-filled. */
  onNeedsReauth: (profile: Profile) => void;
  /** A profile was switched to successfully. */
  onSwitched?: () => void;
}

/**
 * The saved-profiles list — one row per installation + account, tap to
 * switch, trash to remove, then "Add another profile". Renders only the
 * list; it lives inside the global profile sheet (components/auth/
 * profile-sheet.tsx), which owns presentation. Remove confirmation is a
 * plain Alert, independent of that sheet.
 *
 * The active profile is marked (and not re-selectable) only while signed
 * in — on the login screen every saved profile is a valid choice.
 */
export function ProfilePicker({
  onAdd,
  onNeedsReauth,
  onSwitched,
}: ProfilePickerProps) {
  const profiles = useSessionStore((s) => s.profiles);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const switchProfile = useSessionStore((s) => s.switchProfile);
  const removeProfile = useSessionStore((s) => s.removeProfile);
  const iconPrimary = useThemeColor("primary");

  const isActive = (profile: Profile) =>
    isAuthenticated && profile.id === activeProfileId;

  async function handleSelect(profile: Profile) {
    if (isActive(profile)) return;
    const result = await switchProfile(profile.id);
    if (result.ok) {
      onSwitched?.();
    } else if (result.requiresReauth) {
      onNeedsReauth(profile);
    } else {
      toast.error(result.error);
    }
  }

  async function handleRemove(profile: Profile) {
    await removeProfile(profile.id);
    toast("Profile removed");
  }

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

  return (
    <View className="w-full gap-2">
      {profiles.map((profile) => (
        <ProfileRow
          key={profile.id}
          profile={profile}
          active={isActive(profile)}
          onPress={() => handleSelect(profile)}
          onRemove={() => confirmRemove(profile)}
        />
      ))}

      <HapticPressable
        onPress={onAdd}
        accessibilityRole="button"
        accessibilityLabel="Add another profile"
        className="flex-row items-center gap-3 rounded-2xl border border-dashed border-border p-3.5 active:opacity-70 border-continuous"
      >
        <View className="h-10 w-10 items-center justify-center rounded-xl bg-accent">
          <IconSymbol name="person.badge.plus" size={18} color={iconPrimary} />
        </View>
        <Text className="text-sm font-semibold text-primary">
          Add another profile
        </Text>
      </HapticPressable>
    </View>
  );
}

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
        "flex-row items-center gap-3 rounded-2xl bg-background/40 p-3.5 border-continuous",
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
          active && "active:opacity-80",
        )}
        hapticsDisabled={active}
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
