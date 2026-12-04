import { useEffect, useState } from 'react';
import lumiereLogoAsset from '../WhatsApp_Image_2026-11-01_at_10.32.55_AM_484270c7.jpeg';

export const LUMIERE_LOGO_SRC = lumiereLogoAsset;

let cachedCroppedLogoDataUrl: string | null = null;

/**
 * Extracts the centered circular white logo emblem from the uploaded screenshot
 * so it displays cleanly without any surrounding phone UI.
 */
export function extractCleanLogoDataUrl(): Promise<string> {
  if (cachedCroppedLogoDataUrl) {
    return Promise.resolve(cachedCroppedLogoDataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const probeCanvas = document.createElement('canvas');
        probeCanvas.width = w;
        probeCanvas.height = h;
        const pCtx = probeCanvas.getContext('2d');
        if (!pCtx) {
          resolve(LUMIERE_LOGO_SRC);
          return;
        }
        pCtx.drawImage(img, 0, 0);
        const data = pCtx.getImageData(0, 0, w, h).data;

        let minX = w;
        let maxX = 0;
        let minY = h;
        let maxY = 0;

        const yStart = Math.floor(h * 0.25);
        const yEnd = Math.floor(h * 0.75);
        const xStart = Math.floor(w * 0.1);
        const xEnd = Math.floor(w * 0.9);

        for (let y = yStart; y < yEnd; y += 2) {
          for (let x = xStart; x < xEnd; x += 2) {
            const idx = (y * w + x) * 4;
            if (data[idx] > 238 && data[idx + 1] > 238 && data[idx + 2] > 238) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX <= minX || maxY <= minY) {
          resolve(LUMIERE_LOGO_SRC);
          return;
        }

        // Inset slightly by 2% to avoid anti-aliased gray rim
        const rawSize = Math.min(maxX - minX, maxY - minY);
        const inset = Math.round(rawSize * 0.02);
        const cropSize = Math.max(64, rawSize - inset * 2);
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;

        const outCanvas = document.createElement('canvas');
        const outDim = 512;
        outCanvas.width = outDim;
        outCanvas.height = outDim;
        const oCtx = outCanvas.getContext('2d');
        if (!oCtx) {
          resolve(LUMIERE_LOGO_SRC);
          return;
        }

        oCtx.beginPath();
        oCtx.arc(outDim / 2, outDim / 2, outDim / 2, 0, Math.PI * 2);
        oCtx.closePath();
        oCtx.clip();

        oCtx.drawImage(
          img,
          cx - cropSize / 2,
          cy - cropSize / 2,
          cropSize,
          cropSize,
          0,
          0,
          outDim,
          outDim,
        );

        const dataUrl = outCanvas.toDataURL('image/png');
        cachedCroppedLogoDataUrl = dataUrl;
        resolve(dataUrl);
      } catch {
        resolve(LUMIERE_LOGO_SRC);
      }
    };
    img.onerror = () => resolve(LUMIERE_LOGO_SRC);
    img.src = LUMIERE_LOGO_SRC;
  });
}

interface BrandLogoProps {
  sizeClass?: string;
  className?: string;
}

export function BrandLogo({
  sizeClass = 'w-10 h-10',
  className = '',
}: BrandLogoProps) {
  const [cleanSrc, setCleanSrc] = useState<string>(
    cachedCroppedLogoDataUrl || LUMIERE_LOGO_SRC,
  );
  const [isCropped, setIsCropped] = useState<boolean>(
    Boolean(cachedCroppedLogoDataUrl),
  );

  useEffect(() => {
    let active = true;
    void extractCleanLogoDataUrl().then((url) => {
      if (active && url !== LUMIERE_LOGO_SRC) {
        setCleanSrc(url);
        setIsCropped(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <span
      className={`inline-block rounded-full overflow-hidden border border-[#E5B869]/45 bg-white shrink-0 ${sizeClass} ${className}`}
    >
      <img
        src={cleanSrc}
        alt="Lumière Twinkle Events Logo"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover ${
          isCropped ? 'scale-100' : 'scale-[2.55] object-center'
        }`}
      />
    </span>
  );
}
