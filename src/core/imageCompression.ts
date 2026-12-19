export function calculateAspectFitDimensions(
  origWidth: number,
  origHeight: number,
  maxDim = 960
): { width: number; height: number } {
  const w = Math.max(0, Math.round(origWidth));
  const h = Math.max(0, Math.round(origHeight));
  if (w <= 0 || h <= 0) {
    return { width: maxDim, height: maxDim };
  }
  if (w <= maxDim && h <= maxDim) {
    return { width: w, height: h };
  }
  if (w >= h) {
    const scaleHeight = Math.max(1, Math.round((h * maxDim) / w));
    return { width: maxDim, height: scaleHeight };
  }
  const scaleWidth = Math.max(1, Math.round((w * maxDim) / h));
  return { width: scaleWidth, height: maxDim };
}

export async function compressImageFileForChat(
  file: File,
  maxDim = 640,
  quality = 0.72
): Promise<{ dataUrl: string; sizeBytes: number } | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }

  return new Promise((resolve) => {
    let objectUrl = '';
    try {
      objectUrl = URL.createObjectURL(file);
    } catch {
      // If URL.createObjectURL fails, fallback safely without inflating memory
      fallbackReader(file, resolve);
      return;
    }

    const img = new Image();

    const cleanup = () => {
      try {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
      img.onload = null;
      img.onerror = null;
      img.src = '';
    };

    img.onload = () => {
      const origW = img.naturalWidth || img.width;
      const origH = img.naturalHeight || img.height;
      const { width, height } = calculateAspectFitDimensions(origW, origH, maxDim);

      try {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          resolve(null);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        const b64Part = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        const estBytes = Math.round((b64Part.length * 3) / 4);

        // Immediately release canvas bitmap memory
        canvas.width = 0;
        canvas.height = 0;
        cleanup();

        resolve({ dataUrl, sizeBytes: estBytes });
      } catch {
        cleanup();
        resolve(null);
      }
    };

    img.onerror = () => {
      cleanup();
      resolve(null);
    };

    img.src = objectUrl;
  });
}

function fallbackReader(
  file: File,
  resolve: (res: { dataUrl: string; sizeBytes: number } | null) => void
): void {
  // If file is very small (< 64KB), a direct DataURL fallback is safe;
  // if larger, do NOT inject huge multi-megabyte raw base64 to protect mobile WebView memory.
  if (file.size > 65_536) {
    resolve(null);
    return;
  }
  try {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve({ dataUrl: reader.result, sizeBytes: file.size });
      } else {
        resolve(null);
      }
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  } catch {
    resolve(null);
  }
}

