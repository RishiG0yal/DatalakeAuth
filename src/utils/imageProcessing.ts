export function cropFace(
  buf: Uint8Array, bx: number, by: number, bw: number, bh: number,
  frameW: number, frameH: number, padding = 0.2
): { pixels: Uint8Array; w: number; h: number } {
  const px = Math.max(0, Math.floor(bx - bw * padding));
  const py = Math.max(0, Math.floor(by - bh * padding));
  const pw = Math.min(frameW - px, Math.floor(bw * (1 + 2 * padding)));
  const ph = Math.min(frameH - py, Math.floor(bh * (1 + 2 * padding)));
  const out = new Uint8Array(pw * ph * 3);
  for (let row = 0; row < ph; row++) {
    for (let col = 0; col < pw; col++) {
      const si = ((py + row) * frameW + (px + col)) * 3;
      const di = (row * pw + col) * 3;
      out[di] = buf[si]; out[di + 1] = buf[si + 1]; out[di + 2] = buf[si + 2];
    }
  }
  return { pixels: out, w: pw, h: ph };
}

export function resizeTo(pixels: Uint8Array, srcW: number, srcH: number, dstW: number, dstH: number): Uint8Array {
  const out = new Uint8Array(dstW * dstH * 3);
  const xScale = srcW / dstW;
  const yScale = srcH / dstH;
  for (let y = 0; y < dstH; y++) {
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(srcW - 1, x * xScale);
      const sy = Math.min(srcH - 1, y * yScale);
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const x1 = Math.min(srcW - 1, x0 + 1), y1 = Math.min(srcH - 1, y0 + 1);
      const fx = sx - x0, fy = sy - y0;
      const di = (y * dstW + x) * 3;
      for (let c = 0; c < 3; c++) {
        const tl = pixels[(y0 * srcW + x0) * 3 + c];
        const tr = pixels[(y0 * srcW + x1) * 3 + c];
        const bl = pixels[(y1 * srcW + x0) * 3 + c];
        const br = pixels[(y1 * srcW + x1) * 3 + c];
        out[di + c] = Math.round(tl * (1 - fx) * (1 - fy) + tr * fx * (1 - fy) + bl * (1 - fx) * fy + br * fx * fy);
      }
    }
  }
  return out;
}

export function flipHorizontal(pixels: Uint8Array, width: number, height: number): Uint8Array {
  const out = new Uint8Array(pixels.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const si = (y * width + (width - 1 - x)) * 3;
      const di = (y * width + x) * 3;
      out[di] = pixels[si]; out[di + 1] = pixels[si + 1]; out[di + 2] = pixels[si + 2];
    }
  }
  return out;
}

export function rotateImage(
  pixels: Uint8Array, width: number, height: number,
  angleDeg: number, cx: number, cy: number
): Uint8Array {
  const out = new Uint8Array(pixels.length);
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(-rad), sin = Math.sin(-rad);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - cx, dy = y - cy;
      const sx = Math.round(cos * dx - sin * dy + cx);
      const sy = Math.round(sin * dx + cos * dy + cy);
      const di = (y * width + x) * 3;
      if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
        const si = (sy * width + sx) * 3;
        out[di] = pixels[si]; out[di + 1] = pixels[si + 1]; out[di + 2] = pixels[si + 2];
      }
    }
  }
  return out;
}

export function normalizeForEmbedding(pixels: Uint8Array): Float32Array {
  const out = new Float32Array(pixels.length);
  for (let i = 0; i < pixels.length; i++) out[i] = (pixels[i] - 127.5) / 128.0;
  return out;
}

export function getAvgBrightness(pixels: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < pixels.length; i++) sum += pixels[i];
  return sum / pixels.length / 255;
}

export function getLaplacianVariance(pixels: Uint8Array, width: number, height: number): number {
  // Convert to grayscale then apply 3x3 Laplacian kernel
  const kernel = [0, 1, 0, 1, -4, 1, 0, 1, 0];
  let sum = 0, sumSq = 0, count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let lap = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const idx = ((y + ky) * width + (x + kx)) * 3;
          const gray = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
          lap += gray * kernel[(ky + 1) * 3 + (kx + 1)];
        }
      }
      sum += lap; sumSq += lap * lap; count++;
    }
  }
  const mean = sum / count;
  return sumSq / count - mean * mean;
}
