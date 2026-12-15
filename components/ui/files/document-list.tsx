import { useEffect } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Menu } from "@/components/ui/menu";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";
import { formatBytes, formatDate } from "@/lib/format";
import { authorizedFileUrl } from "@/lib/media/source";
import { EMPTY_FILES, filesKey, useFilesStore } from "@/store/files-store";
import type { FileKind, StoredFile } from "@/types/files";
import { FileImage } from "./file-image";
import { pickDocuments } from "./pick";

function iconFor(file: StoredFile): string {
  if (file.content_type === "application/pdf") return "doc.richtext";
  if (
    file.content_type.includes("sheet") ||
    file.content_type.includes("excel") ||
    file.content_type === "text/csv"
  )
    return "tablecells";
  return "doc.text";
}

export interface DocumentListProps {
  table: string;
  id: string;
  kind?: FileKind;
  editable?: boolean;
  emptyText?: string;
}

/**
 * DocumentList — a record's documents (patient referral letters and outside
 * reports, ID scans, a clinical document's attachments): one row per file
 * with its type, size and date; a photo shows its own thumbnail. Tapping
 * opens the file; ⋯ deletes. "Add document" picks several and runs them
 * through files-store's upload pipeline (progress toast included).
 */
export function DocumentList({
  table,
  id,
  kind = "document",
  editable = false,
  emptyText = "No documents yet.",
}: DocumentListProps) {
  const files = useFilesStore(
    (s) => s.byKey[filesKey(table, id, kind)] ?? EMPTY_FILES,
  );
  const fetchFiles = useFilesStore((s) => s.fetchFiles);
  const upload = useFilesStore((s) => s.upload);
  const removeFile = useFilesStore((s) => s.removeFile);
  const muted = useThemeColor("muted-foreground");
  const danger = useThemeColor("danger");
  const primary = useThemeColor("primary");

  useEffect(() => {
    if (id) void fetchFiles(table, id, kind);
  }, [table, id, kind, fetchFiles]);

  async function add() {
    const picked = await pickDocuments(true);
    if (picked.length)
      await upload(table, id, picked, { kind, noun: "document" });
  }

  async function remove(file: StoredFile) {
    const res = await removeFile(file);
    if (!res.ok) toast.error(res.error);
  }

  return (
    <View className="gap-2">
      {files.length === 0 ? (
        <Text className="text-sm text-muted-foreground">{emptyText}</Text>
      ) : (
        files.map((file) => (
          <View
            key={file.id}
            className="flex-row items-center gap-3 rounded-2xl bg-muted/60 px-3 py-2.5"
            style={{ borderCurve: "continuous" }}
          >
            <Pressable
              onPress={() => {
                const url = authorizedFileUrl(file.url);
                if (url) void Linking.openURL(url);
              }}
              accessibilityRole="link"
              accessibilityLabel={`Open ${file.file_name ?? "document"}`}
              className="flex-1 flex-row items-center gap-3 active:opacity-70"
            >
              {file.is_image ? (
                <FileImage
                  url={file.url}
                  style={{ width: 40, height: 40, borderRadius: 10 }}
                  contentFit="cover"
                />
              ) : (
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                  <IconSymbol
                    name={iconFor(file) as never}
                    size={18}
                    color={primary}
                  />
                </View>
              )}
              <View className="min-w-0 flex-1">
                <Text
                  className="text-base font-medium text-foreground"
                  numberOfLines={1}
                >
                  {file.caption ?? file.file_name ?? "Document"}
                </Text>
                <Text
                  className="text-xs text-muted-foreground tabular-nums"
                  numberOfLines={1}
                >
                  {[formatBytes(file.size_bytes), formatDate(file.created_at)]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
            </Pressable>
            {editable ? (
              <Menu>
                <Menu.Trigger>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Document options"
                    className="h-11 w-11 items-center justify-center rounded-full active:opacity-60"
                  >
                    <IconSymbol name="ellipsis" size={16} color={muted} />
                  </Pressable>
                </Menu.Trigger>
                <Menu.Content align="end">
                  <Menu.Item
                    label="Delete"
                    systemImage="trash"
                    variant="destructive"
                    onSelect={() => remove(file)}
                    icon={<IconSymbol name="trash" size={16} color={danger} />}
                  >
                    Delete
                  </Menu.Item>
                </Menu.Content>
              </Menu>
            ) : null}
          </View>
        ))
      )}
      {editable ? (
        <View className="flex-row">
          <Button
            variant="secondary"
            size="sm"
            onPress={add}
            icon={<IconSymbol name="paperclip" size={14} color={muted} />}
          >
            Add document
          </Button>
        </View>
      ) : null}
    </View>
  );
}
