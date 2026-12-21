/** Loading image files into the map as (possibly downscaled) data URLs. */
/** Files up to this size are embedded as-is; larger ones are downscaled and re-encoded. */
const MAX_EMBED_BYTES = 400 * 1024;
/** Longest side of a downscaled image, in pixels. */
const MAX_EMBED_PX = 1600;

/**
 * Reads an image file as a data URL plus its natural size. Large raster images
 * are downscaled and re-encoded as WebP so the map JSON stays small.
 */
export async function loadImageFile(file: File): Promise<{ href: string; width: number; height: number }> {
  const href = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error ?? new Error('read failed'));
    r.readAsDataURL(file);
  });
  const img = new Image();
  img.src = href;
  await img.decode();
  let width = img.naturalWidth || 300;
  let height = img.naturalHeight || 200;
  if (file.type === 'image/svg+xml' || file.size <= MAX_EMBED_BYTES) return { href, width, height };

  const s = Math.min(1, MAX_EMBED_PX / Math.max(width, height));
  width = Math.round(width * s);
  height = Math.round(height * s);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
  return { href: canvas.toDataURL('image/webp', 0.85), width, height };
}
