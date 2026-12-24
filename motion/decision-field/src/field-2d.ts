import { logit, ramp, sigmoid } from './model';
import type { FieldFrame, FieldRenderer } from './field';

const RES = 160;

export function createCanvasField(canvas: HTMLCanvasElement): FieldRenderer {
  const ctx = canvas.getContext('2d')!;
  const buffer = document.createElement('canvas');
  buffer.width = RES;
  buffer.height = RES;
  const bctx = buffer.getContext('2d')!;
  const image = bctx.createImageData(RES, RES);
  const rgb: [number, number, number] = [0, 0, 0];
  let width = 0;
  let height = 0;
  let scale = 1;

  return {
    resize(nextWidth, nextHeight, nextScale) {
      width = nextWidth;
      height = nextHeight;
      scale = nextScale;
      const pixelWidth = Math.max(1, Math.round(width * scale));
      const pixelHeight = Math.max(1, Math.round(height * scale));
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    },
    draw(frame: FieldFrame) {
      const data = image.data;
      for (let j = 0; j < RES; j++) {
        for (let i = 0; i < RES; i++) {
          const u = (i + 0.5) / RES;
          const v = 1 - (j + 0.5) / RES;
          const l = logit(u, v);
          ramp(sigmoid(l), rgb);
          const g = l / 0.75;
          const dl = 0.5 - Math.abs((g - Math.floor(g)) - 0.5);
          const line = dl < 0.06 ? 0.14 : 0;
          const dt = Math.abs(l - frame.logitThreshold);
          const band = dt < 0.05 ? 1 : 0;
          const halo = Math.exp(-dt / 0.5) * 0.4;
          let r = rgb[0] * 255;
          let gg = rgb[1] * 255;
          let b = rgb[2] * 255;
          r += (255 - r) * line;
          gg += (255 - gg) * line;
          b += (255 - b) * line;
          r += (255 - r) * band;
          gg += (242 - gg) * band;
          b += (217 - b) * band;
          r += (255 - r) * halo;
          gg += (184 - gg) * halo;
          b += (92 - b) * halo;
          const o = (j * RES + i) * 4;
          data[o] = r;
          data[o + 1] = gg;
          data[o + 2] = b;
          data[o + 3] = 255;
        }
      }
      bctx.putImageData(image, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#05040c';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = frame.intro;
      ctx.drawImage(buffer, frame.x, frame.y, frame.w, frame.h);
      ctx.globalAlpha = 1;
    },
  };
}
