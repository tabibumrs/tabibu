import { useEffect, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconSymbol } from "@/components/ui/icon-symbol";
import type { StoredFile } from "@/types/files";
import { FileImage } from "./file-image";

/** Full-screen, swipeable viewer for a gallery's photos. */
export function ImageViewer({
  files,
  index,
  onClose,
}: {
  files: StoredFile[];
  /** Which photo opens first; null hides the viewer. */
  index: number | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(index ?? 0);
  useEffect(() => {
    if (index != null) setCurrent(index);
  }, [index]);

  const file = files[current];
  return (
    <Modal
      visible={index != null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View className="flex-1 bg-black">
        <FlatList
          data={files}
          horizontal
          pagingEnabled
          initialScrollIndex={index ?? 0}
          getItemLayout={(_, i) => ({
            length: width,
            offset: width * i,
            index: i,
          })}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(f) => f.id}
          onMomentumScrollEnd={(e) =>
            setCurrent(Math.round(e.nativeEvent.contentOffset.x / width))
          }
          renderItem={({ item }) => (
            <FileImage
              url={item.url}
              style={{ width, height }}
              contentFit="contain"
              accessibilityLabel={item.caption ?? item.file_name ?? "Photo"}
            />
          )}
        />
        <View
          className="absolute left-0 right-0 flex-row items-center justify-between px-4"
          style={{ top: insets.top + 8 }}
        >
          <Text className="text-sm text-white/80 tabular-nums">
            {files.length > 1 ? `${current + 1} of ${files.length}` : ""}
          </Text>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="h-11 w-11 items-center justify-center rounded-full bg-white/15"
          >
            <IconSymbol name="xmark" size={18} color="#fff" />
          </Pressable>
        </View>
        {file?.caption ? (
          <Text
            className="absolute left-4 right-4 text-center text-base text-white"
            style={{ bottom: insets.bottom + 24 }}
          >
            {file.caption}
          </Text>
        ) : null}
      </View>
    </Modal>
  );
}
