import React, { useEffect, useRef, useState } from 'react';
import { Button, Note } from './ui';

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The photo could not be opened.'));
    img.src = src;
  });

/** Draws the photo no bigger than `max` pixels on its long side, so uploads stay small. */
function drawShrunk(img: HTMLImageElement, max: number): HTMLCanvasElement {
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The API takes photos up to 1.5 MB; base64 adds a third, so stay under about 1.9 million characters. */
const MAX_DATA_URL = 1_900_000;

/** A JPEG data URL of the photo, shrunk to at most 1280 px (smaller again if still too big to send). */
export async function shrinkToJpeg(src: string): Promise<string> {
  const img = await loadImage(src);
  for (const [max, quality] of [[1280, 0.82], [1024, 0.7], [800, 0.6]] as const) {
    const url = drawShrunk(img, max).toDataURL('image/jpeg', quality);
    if (url.length <= MAX_DATA_URL) return url;
  }
  return drawShrunk(img, 640).toDataURL('image/jpeg', 0.5);
}

/** Pixelates a square around (x, y) so a face or number plate can no longer be read. */
function pixelate(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const half = Math.round(size / 2);
  const left = Math.max(0, Math.round(x - half));
  const top = Math.max(0, Math.round(y - half));
  const w = Math.min(ctx.canvas.width - left, size);
  const h = Math.min(ctx.canvas.height - top, size);
  if (w <= 0 || h <= 0) return;
  const block = Math.max(6, Math.round(size / 7));
  const data = ctx.getImageData(left, top, w, h);
  for (let by = 0; by < h; by += block) {
    for (let bx = 0; bx < w; bx += block) {
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let yy = by; yy < Math.min(by + block, h); yy += 1) {
        for (let xx = bx; xx < Math.min(bx + block, w); xx += 1) {
          const i = (yy * w + xx) * 4;
          r += data.data[i];
          g += data.data[i + 1];
          b += data.data[i + 2];
          n += 1;
        }
      }
      ctx.fillStyle = `rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`;
      ctx.fillRect(left + bx, top + by, Math.min(block, w - bx), Math.min(block, h - by));
    }
  }
}

/**
 * Lets the resident hide faces and number plates before the photo is sent: each tap pixelates a
 * square there. Only the edited photo leaves the device. Nothing is found or blurred automatically.
 */
export function BlurEditor({ src, onDone, onCancel }: { src: string; onDone: (dataUrl: string) => void; onCancel: () => void }): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const history = useRef<ImageData[]>([]);
  const [taps, setTaps] = useState(0);
  const [size, setSize] = useState<'small' | 'large'>('small');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadImage(src)
      .then((img) => {
        const canvas = canvasRef.current;
        if (!live || !canvas) return;
        const shrunk = drawShrunk(img, 1280);
        canvas.width = shrunk.width;
        canvas.height = shrunk.height;
        canvas.getContext('2d')?.drawImage(shrunk, 0, 0);
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      live = false;
    };
  }, [src]);

  const tap = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * canvas.width;
    const y = ((e.clientY - box.top) / box.height) * canvas.height;
    history.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    const side = Math.round(Math.min(canvas.width, canvas.height) * (size === 'small' ? 0.12 : 0.24));
    pixelate(ctx, x, y, side);
    setTaps((n) => n + 1);
  };

  const undo = (): void => {
    const canvas = canvasRef.current;
    const last = history.current.pop();
    if (canvas && last) {
      canvas.getContext('2d')?.putImageData(last, 0, 0);
      setTaps((n) => Math.max(0, n - 1));
    }
  };

  const done = (): void => {
    const canvas = canvasRef.current;
    if (canvas) onDone(canvas.toDataURL('image/jpeg', 0.82));
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Blur faces and number plates">
      <p className="text-[15px] font-medium">Tap each face or number plate to hide it</p>
      {error ? <Note>{error}</Note> : null}
      <canvas
        ref={canvasRef}
        onPointerDown={tap}
        aria-label="Your photo. Tap a spot to blur it."
        className="w-full cursor-crosshair touch-none rounded-card bg-[#14141F]"
      />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Blur size">
        {(['small', 'large'] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={size === s}
            onClick={() => setSize(s)}
            className={`rounded-full border px-3.5 py-2 text-sm ${size === s ? 'border-brand bg-brand-tint font-medium text-brand-dark' : 'border-line text-ink hover:bg-raised'}`}
          >
            {s === 'small' ? 'Small patch' : 'Big patch'}
          </button>
        ))}
        <button type="button" className="ml-auto text-sm font-medium text-brand-dark disabled:text-muted" onClick={undo} disabled={!taps}>
          Undo
        </button>
      </div>
      <Note>{taps ? `${taps} spot${taps === 1 ? '' : 's'} hidden.` : 'Nothing hidden yet.'} Only this edited photo is sent.</Note>
      <div className="flex gap-2.5">
        <Button className="h-12 flex-1" onClick={done}>Use this photo</Button>
        <Button variant="secondary" className="h-12 flex-1" onClick={onCancel}>Cancel</Button>
      </div>
    </section>
  );
}
