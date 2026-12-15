import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import type { LocalFile } from "@/types/files";

function fromAsset(a: ImagePicker.ImagePickerAsset, i: number): LocalFile {
  const mimeType = a.mimeType ?? "image/jpeg";
  const ext = mimeType.split("/")[1] ?? "jpg";
  return {
    uri: a.uri,
    name: a.fileName ?? `photo-${Date.now()}-${i}.${ext}`,
    mimeType,
    size: a.fileSize,
    file: (a as { file?: Blob }).file,
  };
}

/** Pick photos from the library. `multiple` is ignored where the platform
 * can't select more than one. Returns [] when the user cancels. */
export async function pickImages(multiple: boolean): Promise<LocalFile[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: multiple,
    selectionLimit: multiple ? 10 : 1,
    quality: 1,
  });
  return res.canceled ? [] : res.assets.map(fromAsset);
}

/** Take one photo with the camera (asks for permission first). */
export async function takePhoto(): Promise<LocalFile[]> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return [];
  const res = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    quality: 1,
  });
  return res.canceled ? [] : res.assets.map(fromAsset);
}

/** Pick documents (PDF, images, office files). */
export async function pickDocuments(multiple: boolean, types?: string[]): Promise<LocalFile[]> {
  const res = await DocumentPicker.getDocumentAsync({
    multiple,
    copyToCacheDirectory: true,
    type: types ?? [
      "application/pdf",
      "image/*",
      "text/plain",
      "text/csv",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
  });
  if (res.canceled) return [];
  return res.assets.map((a) => ({
    uri: a.uri,
    name: a.name,
    mimeType: a.mimeType ?? "application/octet-stream",
    size: a.size,
    file: a.file,
  }));
}
