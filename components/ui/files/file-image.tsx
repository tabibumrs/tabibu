import { Image, type ImageProps } from "expo-image";
import { useFileSource } from "@/lib/media/source";

/** expo-image for a stored file's server-relative URL — resolves it against
 * the active backend and authenticates the request (see useFileSource). */
export function FileImage({
  url,
  ...props
}: Omit<ImageProps, "source"> & { url: string | undefined }) {
  const source = useFileSource(url);
  return <Image source={source} transition={150} {...props} />;
}
