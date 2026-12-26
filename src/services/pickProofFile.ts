import {errorCodes, isErrorWithCode, pick, types} from '@react-native-documents/picker';

export type ProofFile = {uri: string; name: string | null; size: number | null};

/** Lets the user choose a photo or PDF. Resolves to null if they cancel. */
export async function pickProofFile(): Promise<ProofFile | null> {
  try {
    const [file] = await pick({type: [types.images, types.pdf]});
    return {uri: file.uri, name: file.name, size: file.size};
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) return null;
    throw error;
  }
}
