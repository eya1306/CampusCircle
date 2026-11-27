import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Linking, Platform } from "react-native";

/** Maximum raw file size allowed for RTDB Spark-plan attachments (~4 MB). */
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024;
/** Maximum base64 data URI length allowed by database.rules.json (~5.8 MB). */
export const MAX_DATA_URI_LENGTH = 5_800_000;

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Reads a picked document/asset into a `data:<mime>;base64,...` URI on Web or Native. */
export async function readAssetAsDataUri(asset: {
  uri: string;
  mimeType?: string;
  file?: File;
}): Promise<string> {
  const mime = asset.mimeType || "application/octet-stream";

  if (Platform.OS === "web") {
    if (asset.uri.startsWith("data:")) return asset.uri;
    const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Could not read file."));
      };
      reader.onerror = () => reject(new Error("Could not read file."));
      reader.readAsDataURL(blob);
    });
  }

  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return `data:${mime};base64,${base64}`;
}

/** Opens or downloads a `data:...;base64,...` (or https) attachment on Web or Native. */
export async function openAttachment(fileUrl: string, fileName = "attachment", mimeType?: string) {
  if (Platform.OS === "web") {
    if (typeof document !== "undefined") {
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = fileName;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    return;
  }

  if (!fileUrl.startsWith("data:")) {
    await Linking.openURL(fileUrl);
    return;
  }

  const commaIdx = fileUrl.indexOf(",");
  if (commaIdx === -1) throw new Error("Invalid file data.");
  const base64 = fileUrl.slice(commaIdx + 1);
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const targetUri = `${FileSystem.cacheDirectory}${Date.now()}_${safeName}`;

  await FileSystem.writeAsStringAsync(targetUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(targetUri, {
      mimeType: mimeType || undefined,
      dialogTitle: fileName,
    });
  } else {
    await Linking.openURL(targetUri);
  }
}
