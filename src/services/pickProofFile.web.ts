// Browser version of pickProofFile.ts.
import type {ProofFile} from './pickProofFile';

type FileInput = {
  type: string;
  accept: string;
  files: {[index: number]: {name: string; size: number; type: string} | undefined} | null;
  onchange: (() => void) | null;
  oncancel: (() => void) | null;
  click: () => void;
};
declare const document: {createElement: (tag: 'input') => FileInput};
declare const URL: {createObjectURL: (file: unknown) => string};

export function pickProofFile(): Promise<ProofFile | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,application/pdf';
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file ? {uri: URL.createObjectURL(file), name: file.name, size: file.size, type: file.type, file} : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}
