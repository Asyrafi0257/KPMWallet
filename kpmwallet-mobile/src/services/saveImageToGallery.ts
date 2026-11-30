import { Platform } from 'react-native';
import * as MediaLibrary from 'expo-media-library';

/** Save an app-created image without asking Android 10+ for broad gallery access. */
export async function saveImageToGallery(localUri: string): Promise<boolean> {
  const needsPermission = Platform.OS !== 'android' || Number(Platform.Version) < 29;

  if (needsPermission) {
    const permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted) return false;
  }

  await MediaLibrary.Asset.create(localUri);
  return true;
}
