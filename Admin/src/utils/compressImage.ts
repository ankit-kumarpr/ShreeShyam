export const MAX_IMAGE_MB = 2;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

function canvasToFile(canvas: HTMLCanvasElement, fileName: string, quality: number): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not compress image'));
          return;
        }
        const name = fileName.replace(/\.[^.]+$/, '') + '.webp';
        resolve(new File([blob], name, { type: 'image/webp', lastModified: Date.now() }));
      },
      'image/webp',
      quality,
    );
  });
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file);
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function compressImage(file: File, maxWidth = 1600, quality = 0.72): Promise<File> {
  const source = await loadBitmap(file);
  const srcW = 'width' in source ? source.width : 0;
  const srcH = 'height' in source ? source.height : 0;
  const scale = Math.min(1, maxWidth / Math.max(srcW, 1));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not compress image');
  ctx.drawImage(source, 0, 0, width, height);
  if ('close' in source) source.close();

  const compressed = await canvasToFile(canvas, file.name, quality);
  return compressed.size < file.size ? compressed : file;
}

export async function prepareUploadImage(file: File, maxWidth = 1600): Promise<File> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files are allowed');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`Image must be under ${MAX_IMAGE_MB} MB`);
  }
  return compressImage(file, maxWidth);
}
