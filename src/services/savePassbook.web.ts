// Browser version of savePassbook.ts.
declare const document: {createElement: (tag: 'a') => {href: string; download: string; click: () => void}};
declare const URL: {createObjectURL: (blob: unknown) => string; revokeObjectURL: (url: string) => void};

export async function saveBase64(data: string, fileName: string, mimeType: string): Promise<'saved'> {
  const link = document.createElement('a');
  link.href = `data:${mimeType};base64,${data}`;
  link.download = fileName;
  link.click();
  return 'saved';
}

export async function savePassbook(blob: Blob, fileName: string, _mimeType: string): Promise<'saved' | 'opened'> {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return 'saved';
}
