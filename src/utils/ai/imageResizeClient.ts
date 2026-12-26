/**
 * Zero-dependency browser image validation and canvas downscaling helper
 * for local Gemma 4 multimodal vision homework/diagram inspection.
 */

export const ALLOWED_VISION_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_VISION_IMAGE_BYTES = 15 * 1024 * 1024;

export interface CompressedVisionImage {
  dataUrl: string;
  width: number;
  height: number;
  byteSize: number;
}

const ALLOWED_TYPE_SET = new Set<string>(ALLOWED_VISION_IMAGE_TYPES);

export function validateVisionImageFile(file: {
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  const mime = (file.type || '').toLowerCase().trim();
  if (!ALLOWED_TYPE_SET.has(mime)) {
    return { ok: false, error: 'Unsupported image format. Please attach a PNG, JPEG, or WebP image.' };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: 'Image file appears to be empty.' };
  }
  if (file.size > MAX_VISION_IMAGE_BYTES) {
    return { ok: false, error: 'Image exceeds the 15 MB limit. Please choose a smaller photo or screenshot.' };
  }
  return { ok: true };
}

export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDimension: number
): { width: number; height: number } {
  const safeMax = Math.max(64, Math.round(maxDimension));
  const longest = Math.max(srcWidth, srcHeight);
  if (longest <= safeMax || longest <= 0) {
    return { width: Math.max(1, Math.round(srcWidth)), height: Math.max(1, Math.round(srcHeight)) };
  }
  const scale = safeMax / longest;
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

function estimateDataUrlByteSize(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

function loadHtmlImage(blob: Blob): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(objectUrl) });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode image file.'));
    };
    img.src = objectUrl;
  });
}

export async function compressImageToDataUrl(
  file: Blob,
  maxDimension = 1024,
  quality = 0.82
): Promise<CompressedVisionImage> {
  const check = validateVisionImageFile({ type: file.type, size: file.size });
  if (!check.ok) throw new Error(check.error);
  if (typeof document === 'undefined') {
    throw new Error('Image compression requires a browser environment.');
  }

  let source: CanvasImageSource;
  let srcWidth: number;
  let srcHeight: number;
  let cleanup: () => void;

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    source = bitmap;
    srcWidth = bitmap.width;
    srcHeight = bitmap.height;
    cleanup = () => bitmap.close();
  } else {
    const loaded = await loadHtmlImage(file);
    source = loaded.img;
    srcWidth = loaded.img.naturalWidth || loaded.img.width;
    srcHeight = loaded.img.naturalHeight || loaded.img.height;
    cleanup = loaded.revoke;
  }

  try {
    const { width, height } = computeScaledDimensions(srcWidth, srcHeight, maxDimension);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.drawImage(source, 0, 0, width, height);
    const outputMime = file.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(outputMime, Math.min(1, Math.max(0.1, quality)));
    return { dataUrl, width, height, byteSize: estimateDataUrlByteSize(dataUrl) };
  } finally {
    cleanup();
  }
}
