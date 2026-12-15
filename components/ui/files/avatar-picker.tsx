import { Pressable, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import type { AvatarSize } from "@/components/ui/avatar/panelui-avatar";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Menu } from "@/components/ui/menu";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";
import { EMPTY_FILES, filesKey, useFilesStore } from "@/store/files-store";
import type { FileKind } from "@/types/files";
import { useEffect } from "react";
import { pickImages, takePhoto } from "./pick";

export interface AvatarPickerProps {
  table: string;
  id: string;
  /** "avatar" for a person, "logo" for the installation. */
  kind?: Extract<FileKind, "avatar" | "logo"> | (string & {});
  given?: string;
  family?: string;
  /** The current image — a person's photo_url, say — shown until the
   * store has fetched the record's own file. */
  photoUrl?: string;
  size?: AvatarSize;
  editable?: boolean;
  /** Called after a successful upload/remove with the new URL ("" when
   * removed), so the owning record can refresh. */
  onChange?: (url: string) => void;
  borderRadius?: number;
}

/**
 * AvatarPicker — a single image (person avatar, installation logo) with an
 * edit badge: Choose photo / Take photo / Remove. A new upload replaces the
 * old one server-side (single-file kind), so there's never a gallery here.
 */
export function AvatarPicker({
  table,
  id,
  kind = "avatar",
  given,
  family,
  photoUrl,
  size = "xl",
  editable = true,
  onChange,
  borderRadius,
}: AvatarPickerProps) {
  const files = useFilesStore(
    (s) => s.byKey[filesKey(table, id, kind)] ?? EMPTY_FILES,
  );
  const fetchFiles = useFilesStore((s) => s.fetchFiles);
  const upload = useFilesStore((s) => s.upload);
  const removeFile = useFilesStore((s) => s.removeFile);
  const onPrimary = useThemeColor("primary-foreground");
  const muted = useThemeColor("muted-foreground");
  const danger = useThemeColor("danger");
  const current = files[0];
  const url = current?.url ?? photoUrl;

  useEffect(() => {
    if (id) void fetchFiles(table, id, kind);
  }, [table, id, kind, fetchFiles]);

  async function choose(source: "library" | "camera") {
    const picked =
      source === "camera" ? await takePhoto() : await pickImages(false);
    if (!picked.length) return;
    const res = await upload(table, id, picked.slice(0, 1), { kind });
    if (res.ok && res.data[0]) onChange?.(res.data[0].url);
  }

  async function remove() {
    if (!current) return;
    const res = await removeFile(current);
    if (!res.ok) toast.error(res.error);
    else onChange?.("");
  }

  const avatar = (
    <Avatar
      given={given}
      family={family}
      photoUrl={url}
      size={size}
      borderRadius={borderRadius}
    />
  );
  if (!editable) return avatar;

  return (
    <Menu>
      <Menu.Trigger>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={kind === "logo" ? "Change logo" : "Change photo"}
          className="active:opacity-80"
        >
          {avatar}
          <View className="absolute -bottom-0.5 -right-0.5 h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary">
            <IconSymbol name="camera.fill" size={12} color={onPrimary} />
          </View>
        </Pressable>
      </Menu.Trigger>
      <Menu.Content align="center">
        <Menu.Item
          label="Choose photo"
          systemImage="photo"
          onSelect={() => choose("library")}
          icon={<IconSymbol name="photo" size={16} color={muted} />}
        >
          Choose photo
        </Menu.Item>
        <Menu.Item
          label="Take photo"
          systemImage="camera"
          onSelect={() => choose("camera")}
          icon={<IconSymbol name="camera" size={16} color={muted} />}
        >
          Take photo
        </Menu.Item>
        {current || photoUrl ? (
          <Menu.Item
            label="Remove"
            systemImage="trash"
            variant="destructive"
            onSelect={remove}
            icon={<IconSymbol name="trash" size={16} color={danger} />}
          >
            Remove
          </Menu.Item>
        ) : null}
      </Menu.Content>
    </Menu>
  );
}
