export interface ProcessedImage {
  /** Base64 payload without data URL prefix for Gemini inlineData */
  aiBase64: string;
  /** Mime type (image/jpeg) */
  mimeType: string;
  /** Preview data URL for UI display */
  previewUrl: string;
  /** Small compressed JPEG data URL suitable for local/cloud meal history storage */
  thumbnailUrl: string;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function resizeToJpeg(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): string {
  const { naturalWidth: w, naturalHeight: h } = img;
  const ratio = Math.min(1, maxDimension / Math.max(w, h));
  const targetW = Math.max(1, Math.round(w * ratio));
  const targetH = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Nepodarilo sa inicializovať spracovanie obrázka.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Compresses an uploaded or camera-captured photo into:
 * - A sharp 1024px JPEG for Gemini Vision AI recognition
 * - A compact 320px JPEG thumbnail (~15-30 KB) for fast meal history & Supabase sync
 */
export async function processFoodImage(file: File): Promise<ProcessedImage> {
  const img = await loadImage(file);
  const aiDataUrl = resizeToJpeg(img, 1024, 0.82);
  const thumbnailUrl = resizeToJpeg(img, 320, 0.72);
  const aiBase64 = aiDataUrl.split(',')[1] || '';

  return {
    aiBase64,
    mimeType: 'image/jpeg',
    previewUrl: aiDataUrl,
    thumbnailUrl,
  };
}
