import { VALIDATION_LIMITS } from '../types/incidents';

const MAX_DIMENSION = 720;
const INITIAL_QUALITY = 0.72;
const FALLBACK_QUALITY = 0.52;

export async function compressImageToDataUrl(file: File): Promise<string> {
  const rawUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No fue posible procesar la fotografía.');
  }

  ctx.drawImage(img, 0, 0, width, height);

  let output = canvas.toDataURL('image/jpeg', INITIAL_QUALITY);
  if (output.length > VALIDATION_LIMITS.photoDataUrlMax) {
    output = canvas.toDataURL('image/jpeg', FALLBACK_QUALITY);
  }

  if (output.length > VALIDATION_LIMITS.photoDataUrlMax) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(1, Math.round(width * 0.65));
    smallerCanvas.height = Math.max(1, Math.round(height * 0.65));
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      output = smallerCanvas.toDataURL('image/jpeg', FALLBACK_QUALITY);
    }
  }

  if (output.length > VALIDATION_LIMITS.photoDataUrlMax) {
    throw new Error('La fotografía supera el límite permitido tras la compresión.');
  }

  return output;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
    img.src = src;
  });
}
