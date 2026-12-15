import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Menu } from "@/components/ui/menu";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";
import { EMPTY_FILES, filesKey, useFilesStore } from "@/store/files-store";
import type { FileKind, StoredFile } from "@/types/files";
import { FileImage } from "./file-image";
import { ImageViewer } from "./image-viewer";
import { pickImages, takePhoto } from "./pick";

export interface ImageGalleryProps {
  /** Owning record — a files registry table + its id. */
  table: string;
  id: string;
  kind?: FileKind;
  /** Upload / set cover / delete. Off renders a read-only gallery. */
  editable?: boolean;
  /** Thumbnail edge in px. */
  size?: number;
  /** Shown instead of the grid when there are no photos and the gallery
   * isn't editable. */
  emptyText?: string;
}

/**
 * ImageGallery — a record's photo set (inventory items, drugs, orderables,
 * a patient's clinical photos). Thumbnails wrap in a grid, the cover first
 * and badged; tapping opens the full-screen viewer; each thumbnail's ⋯ holds
 * Set as cover / Delete. The add tile picks several at once (or the camera)
 * and hands them to files-store's upload pipeline, which compresses them
 * and narrates progress in a toast.
 */
export function ImageGallery({
  table,
  id,
  kind = "gallery",
  editable = false,
  size = 96,
  emptyText = "No photos yet.",
}: ImageGalleryProps) {
  const files = useFilesStore(
    (s) => s.byKey[filesKey(table, id, kind)] ?? EMPTY_FILES,
  );
  const fetchFiles = useFilesStore((s) => s.fetchFiles);
  const upload = useFilesStore((s) => s.upload);
  const setPrimary = useFilesStore((s) => s.setPrimary);
  const removeFile = useFilesStore((s) => s.removeFile);
  const [viewing, setViewing] = useState<number | null>(null);
  const muted = useThemeColor("muted-foreground");
  const danger = useThemeColor("danger");

  useEffect(() => {
    if (id) void fetchFiles(table, id, kind);
  }, [table, id, kind, fetchFiles]);

  async function add(source: "library" | "camera") {
    const picked =
      source === "camera" ? await takePhoto() : await pickImages(true);
    if (picked.length) await upload(table, id, picked, { kind });
  }

  async function act(file: StoredFile, action: "cover" | "delete") {
    const res =
      action === "cover" ? await setPrimary(file) : await removeFile(file);
    if (!res.ok) toast.error(res.error);
  }

  if (!editable && files.length === 0) {
    return <Text className="text-sm text-muted-foreground">{emptyText}</Text>;
  }

  return (
    <View className="flex-row flex-wrap gap-2">
      {files.map((file, i) => (
        <View key={file.id} style={{ width: size, height: size }}>
          <Pressable
            onPress={() => setViewing(i)}
            accessibilityRole="imagebutton"
            accessibilityLabel={
              file.caption ?? file.file_name ?? `Photo ${i + 1}`
            }
            className="h-full w-full overflow-hidden rounded-2xl bg-muted active:opacity-80"
            style={{ borderCurve: "continuous" }}
          >
            <FileImage
              url={file.url}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
            />
          </Pressable>
          {file.is_primary && files.length > 1 ? (
            <View className="absolute bottom-1.5 left-1.5 rounded-full bg-background/85 px-2 py-0.5">
              <Text className="text-[11px] font-medium text-foreground">
                Cover
              </Text>
            </View>
          ) : null}
          {editable ? (
            <View className="absolute right-1 top-1">
              <Menu>
                <Menu.Trigger>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Photo options"
                    className="h-8 w-8 items-center justify-center rounded-full bg-background/85"
                  >
                    <IconSymbol name="ellipsis" size={14} color={muted} />
                  </Pressable>
                </Menu.Trigger>
                <Menu.Content align="end">
                  {!file.is_primary ? (
                    <Menu.Item
                      label="Set as cover"
                      systemImage="star"
                      onSelect={() => act(file, "cover")}
                      icon={<IconSymbol name="star" size={16} color={muted} />}
                    >
                      Set as cover
                    </Menu.Item>
                  ) : null}
                  <Menu.Item
                    label="Delete"
                    systemImage="trash"
                    variant="destructive"
                    onSelect={() => act(file, "delete")}
                    icon={<IconSymbol name="trash" size={16} color={danger} />}
                  >
                    Delete
                  </Menu.Item>
                </Menu.Content>
              </Menu>
            </View>
          ) : null}
        </View>
      ))}
      {editable ? (
        <Menu>
          <Menu.Trigger>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add photos"
              className="items-center justify-center gap-1 rounded-2xl bg-muted active:opacity-70"
              style={{ width: size, height: size, borderCurve: "continuous" }}
            >
              <IconSymbol name="plus" size={20} color={muted} />
              <Text className="text-xs text-muted-foreground">Add</Text>
            </Pressable>
          </Menu.Trigger>
          <Menu.Content align="start">
            <Menu.Item
              label="Choose photos"
              systemImage="photo.on.rectangle"
              onSelect={() => add("library")}
              icon={
                <IconSymbol name="photo.on.rectangle" size={16} color={muted} />
              }
            >
              Choose photos
            </Menu.Item>
            <Menu.Item
              label="Take photo"
              systemImage="camera"
              onSelect={() => add("camera")}
              icon={<IconSymbol name="camera" size={16} color={muted} />}
            >
              Take photo
            </Menu.Item>
          </Menu.Content>
        </Menu>
      ) : null}
      <ImageViewer
        files={files}
        index={viewing}
        onClose={() => setViewing(null)}
      />
    </View>
  );
}
