export const ASPECT = 360 / 640;

export function computeLayout(winW, winH, aspect = ASPECT) {
  let cssW = winW;
  let cssH = cssW / aspect;
  if (cssH > winH) { cssH = winH; cssW = cssH * aspect; }
  return { cssW, cssH, scale: cssW / 360, offsetX: (winW - cssW) / 2, offsetY: (winH - cssH) / 2 };
}
