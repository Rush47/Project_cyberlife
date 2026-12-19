export interface SafeCanvasSize {
  width: number;
  height: number;
  aspect: number;
  pixelRatio: number;
}

/**
 * Computes safe WebGL/2D canvas backing dimensions for mobile browsers
 * (including Opera Mobile on 360px devices like Huawei P Smart 2019 with DPR 3.0)
 * without forcing inflated minimum heights that break aspect ratio on zoom.
 */
export function computeSafeViewportCanvasSize(
  clientWidth: number,
  clientHeight: number,
  devicePixelRatio: number,
  isSoftwareGl: boolean,
  maxPixelRatio = 2,
  isMobileViewport = false
): SafeCanvasSize {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const effectiveMax = isMobileViewport ? Math.min(maxPixelRatio, 1.25) : maxPixelRatio;
  const pixelRatio = isSoftwareGl ? 1 : Math.min(safeDpr, effectiveMax);

  const rawW = Number.isFinite(clientWidth) ? Math.round(clientWidth) : 0;
  const rawH = Number.isFinite(clientHeight) ? Math.round(clientHeight) : 0;

  const width = Math.max(1, rawW > 0 ? rawW : 320);
  const height = Math.max(1, rawH > 0 ? rawH : Math.round((width * 9) / 16));

  return {
    width,
    height,
    aspect: width / height,
    pixelRatio,
  };
}
