const SAFE_LOGO_DATA_RE =
  /^data:image\/(svg\+xml|png|webp|jpeg|jpg|gif)(;[a-z0-9=+-]+)*(;base64)?,/i;

export function isLogoDataUrl(url?: string): boolean {
  return Boolean(url && SAFE_LOGO_DATA_RE.test(url.trim()));
}

export function sanitizeLogoUrl(url?: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';

  if (SAFE_LOGO_DATA_RE.test(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('data:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:')
  ) {
    return '';
  }

  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  return `https://${trimmed}`;
}

export function describeLogoDataUri(dataUri: string): string {
  const match = dataUri.match(/^data:image\/([a-z0-9.+-]+)/i);
  const subtype = match ? match[1].toUpperCase().replace('+XML', '') : 'IMAGE';
  const approxBytes = Math.round((dataUri.length * 3) / 4);
  const sizeLabel =
    approxBytes >= 1024 ? `${Math.max(1, Math.round(approxBytes / 1024))} KB` : `${approxBytes} B`;
  return `${subtype} · ${sizeLabel}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected logo file.'));
    reader.readAsDataURL(file);
  });
}

function downscaleLogoRaster(sourceDataUrl: string, maxWidth = 320, maxHeight = 112): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
      const drawW = Math.max(1, Math.round(img.width * scale));
      const drawH = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = drawW;
      canvas.height = drawH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas rendering unavailable in this browser.'));
        return;
      }

      ctx.clearRect(0, 0, drawW, drawH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, drawW, drawH);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Could not decode the uploaded logo image.'));
    img.src = sourceDataUrl;
  });
}

export async function encodeLogoFile(file: File): Promise<string> {
  const maxUploadBytes = 3 * 1024 * 1024;
  if (file.size > maxUploadBytes) {
    throw new Error('Please choose a logo image smaller than 3 MB.');
  }

  const nameLower = file.name.toLowerCase();
  const ext = nameLower.includes('.') ? nameLower.split('.').pop() || '' : '';
  const mime = file.type.toLowerCase();

  const isSvg = mime === 'image/svg+xml' || ext === 'svg';
  const isRaster =
    mime === 'image/png' ||
    mime === 'image/webp' ||
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    ext === 'png' ||
    ext === 'webp' ||
    ext === 'jpg' ||
    ext === 'jpeg';

  if (!isSvg && !isRaster) {
    throw new Error('Supported logo formats: .svg, .png, .webp, or .jpg.');
  }

  if (isSvg) {
    const rawText = await file.text();
    const cleanedSvg = rawText.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '').trim();
    if (!/<svg[\s>]/i.test(cleanedSvg)) {
      throw new Error('The selected SVG file does not contain a valid <svg> element.');
    }
    const bytes = new TextEncoder().encode(cleanedSvg);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    const encoded = `data:image/svg+xml;base64,${btoa(binary)}`;
    if (encoded.length > 350_000) {
      throw new Error('SVG logo is too large to embed cleanly (keep under 250 KB).');
    }
    return encoded;
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (rawDataUrl.length <= 160_000 && SAFE_LOGO_DATA_RE.test(rawDataUrl)) {
    return rawDataUrl;
  }

  return downscaleLogoRaster(rawDataUrl, 320, 112);
}
