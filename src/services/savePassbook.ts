import {Platform} from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Saves a downloaded proof to Downloads, or opens it where that isn't possible. */
export async function savePassbook(blob: Blob, fileName: string, mimeType: string): Promise<'saved' | 'opened'> {
  return saveBase64(await toBase64(blob), fileName, mimeType);
}

export async function saveBase64(data: string, fileName: string, mimeType: string): Promise<'saved' | 'opened'> {
  const name = fileName.replace(/[\\/:*?"<>|]/g, '_');
  const path = `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${name}`;
  await ReactNativeBlobUtil.fs.writeFile(path, data, 'base64');

  if (Platform.OS === 'ios') {
    await ReactNativeBlobUtil.ios.openDocument(path);
    return 'opened';
  }
  // The Downloads media collection starts at Android 10.
  if (Number(Platform.Version) < 29) {
    await ReactNativeBlobUtil.android.actionViewIntent(path, mimeType);
    return 'opened';
  }
  await ReactNativeBlobUtil.MediaCollection.copyToMediaStore({name, parentFolder: '', mimeType}, 'Download', path);
  return 'saved';
}
