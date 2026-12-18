import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';

import type { SpriteData } from '../../office/types.js';

/**
 * Torovia: a pixel-art sprite as a crisp 3D texture (no blurring between
 * pixels). Empty pixels stay see-through unless a fill colour is given.
 */
export function spriteTexture(sprite: SpriteData, fill?: string): CanvasTexture {
  const height = sprite.length;
  const width = height > 0 ? sprite[0].length : 0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(width, 1);
  canvas.height = Math.max(height, 1);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const color = sprite[y][x] || fill;
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
