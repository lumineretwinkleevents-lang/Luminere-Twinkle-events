import * as THREE from 'three';

export function createMarbleFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep dark obsidian marble base for Night Mood stage
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      40,
      size / 2,
      size / 2,
      size * 0.55,
    );
    grad.addColorStop(0, '#181920');
    grad.addColorStop(0.55, '#0D0E13');
    grad.addColorStop(1, '#060609');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle silver & pearl mineral veining
    for (let i = 0; i < 32; i++) {
      ctx.beginPath();
      let x = (i * 97) % size;
      let y = (i * 53) % size;
      ctx.moveTo(x, y);
      ctx.strokeStyle =
        i % 3 === 0
          ? 'rgba(235, 235, 245, 0.12)'
          : 'rgba(150, 155, 170, 0.08)';
      ctx.lineWidth = 0.8 + (i % 3) * 0.55;
      for (let step = 0; step < 8; step++) {
        x += Math.sin(i * 1.7 + step * 0.9) * 85;
        y += Math.cos(i * 1.1 + step * 1.3) * 85;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Concentric subtle silver & charcoal inlay rings
    const rings = [140, 265, 390, 475];
    for (const r of rings) {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        r === 475 ? 'rgba(220, 220, 230, 0.28)' : 'rgba(180, 185, 195, 0.14)';
      ctx.lineWidth = r === 475 ? 3.5 : 1.4;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export type SkyBackdropVariant = 'pearl' | 'champagne' | 'midnight';

export function createLumiereSkyBackdropTexture(
  variant: SkyBackdropVariant,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Pure Black & White / Monochrome studio backdrop gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (variant === 'midnight') {
      skyGrad.addColorStop(0, '#020203');
      skyGrad.addColorStop(0.42, '#0A0A0D');
      skyGrad.addColorStop(0.68, '#141418');
      skyGrad.addColorStop(1, '#040405');
    } else if (variant === 'champagne') {
      skyGrad.addColorStop(0, '#BDBDBD');
      skyGrad.addColorStop(0.38, '#E0E0E0');
      skyGrad.addColorStop(0.65, '#D4D4D4');
      skyGrad.addColorStop(1, '#B8B8B8');
    } else {
      // 'pearl' -> Crisp gallery white & soft silver-charcoal studio gradient
      skyGrad.addColorStop(0, '#DCDCDC');
      skyGrad.addColorStop(0.28, '#F2F2F2');
      skyGrad.addColorStop(0.55, '#FFFFFF');
      skyGrad.addColorStop(0.78, '#EAEAEA');
      skyGrad.addColorStop(1, '#D2D2D2');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Monochrome radial starburst halo behind center
    const auraCenters = [width * 0.25, width * 0.75];
    for (const cx of auraCenters) {
      const cy = height * 0.44;
      const haloGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 380);
      if (variant === 'midnight') {
        haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        haloGrad.addColorStop(0.5, 'rgba(180, 180, 195, 0.08)');
        haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        haloGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        haloGrad.addColorStop(0.55, 'rgba(210, 210, 210, 0.22)');
        haloGrad.addColorStop(1, 'rgba(210, 210, 210, 0)');
      }
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // Monochrome twinkle stardust specks across upper sky
    const starCount = variant === 'midnight' ? 360 : 240;
    for (let i = 0; i < starCount; i++) {
      const sx = (i * 397) % width;
      const sy = (i * 173) % Math.floor(height * 0.64);
      const r = i % 7 === 0 ? 2.4 : i % 3 === 0 ? 1.4 : 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      if (variant === 'midnight') {
        ctx.fillStyle =
          i % 4 === 0
            ? 'rgba(255, 255, 255, 0.92)'
            : 'rgba(200, 200, 210, 0.58)';
      } else {
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(20, 20, 20, 0.35)'
            : 'rgba(255, 255, 255, 0.85)';
      }
      ctx.fill();

      // Add crisp 4-point twinkle stars in night mood
      if (variant === 'midnight' && i % 23 === 0) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.quadraticCurveTo(1.1, -1.1, 7, 0);
        ctx.quadraticCurveTo(1.1, 1.1, 0, 7);
        ctx.quadraticCurveTo(-1.1, 1.1, -7, 0);
        ctx.quadraticCurveTo(-1.1, -1.1, 0, -7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function drawLumiereBrandCrestCanvas(canvas: HTMLCanvasElement): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep dark night obsidian plaque so the full-color Lumière Twinkle logo glows vividly
  const bgGrad = ctx.createRadialGradient(
    w / 2,
    h * 0.34,
    30,
    w / 2,
    h * 0.46,
    w * 0.64,
  );
  bgGrad.addColorStop(0, '#131624');
  bgGrad.addColorStop(0.55, '#090A10');
  bgGrad.addColorStop(1, '#040407');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle metallic gold & charcoal architectural frame border
  ctx.strokeStyle = 'rgba(216, 177, 84, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Full-color 4-point starburst emblem glowing on the dark backdrop
  const starX = w * 0.5;
  const starY = h * 0.245;

  // Coral-peach aura on left
  const leftAura = ctx.createRadialGradient(
    starX - 46,
    starY + 10,
    6,
    starX - 38,
    starY + 6,
    145,
  );
  leftAura.addColorStop(0, 'rgba(255, 138, 102, 0.72)');
  leftAura.addColorStop(0.45, 'rgba(244, 152, 110, 0.28)');
  leftAura.addColorStop(1, 'rgba(244, 152, 110, 0)');
  ctx.fillStyle = leftAura;
  ctx.beginPath();
  ctx.arc(starX - 38, starY + 6, 145, 0, Math.PI * 2);
  ctx.fill();

  // Sky-blue aura on right
  const rightAura = ctx.createRadialGradient(
    starX + 48,
    starY - 6,
    6,
    starX + 40,
    starY - 4,
    148,
  );
  rightAura.addColorStop(0, 'rgba(116, 184, 255, 0.70)');
  rightAura.addColorStop(0.45, 'rgba(138, 196, 255, 0.28)');
  rightAura.addColorStop(1, 'rgba(138, 196, 255, 0)');
  ctx.fillStyle = rightAura;
  ctx.beginPath();
  ctx.arc(starX + 40, starY - 4, 148, 0, Math.PI * 2);
  ctx.fill();

  // Golden-amber core glow
  const coreGlow = ctx.createRadialGradient(starX, starY, 4, starX, starY, 118);
  coreGlow.addColorStop(0, 'rgba(255, 252, 232, 1)');
  coreGlow.addColorStop(0.32, 'rgba(255, 218, 112, 0.85)');
  coreGlow.addColorStop(0.65, 'rgba(244, 169, 80, 0.28)');
  coreGlow.addColorStop(1, 'rgba(244, 169, 80, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(starX, starY, 118, 0, Math.PI * 2);
  ctx.fill();

  // Sharp multi-layered starburst rays + diagonal sparkle streaks
  ctx.save();
  ctx.translate(starX, starY);
  const drawSpike = (rx: number, ry: number, color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.quadraticCurveTo(rx * 0.08, -ry * 0.08, rx, 0);
    ctx.quadraticCurveTo(rx * 0.08, ry * 0.08, 0, ry);
    ctx.quadraticCurveTo(-rx * 0.08, ry * 0.08, -rx, 0);
    ctx.quadraticCurveTo(-rx * 0.08, -ry * 0.08, 0, -ry);
    ctx.closePath();
    ctx.fill();
  };

  // Horizontal coral-to-blue gradient flare
  const horizGrad = ctx.createLinearGradient(-205, 0, 205, 0);
  horizGrad.addColorStop(0, 'rgba(240, 128, 96, 0)');
  horizGrad.addColorStop(0.32, 'rgba(255, 160, 112, 0.85)');
  horizGrad.addColorStop(0.5, '#FFF8D6');
  horizGrad.addColorStop(0.68, 'rgba(122, 186, 255, 0.85)');
  horizGrad.addColorStop(1, 'rgba(122, 186, 255, 0)');
  drawSpike(205, 152, horizGrad);

  // Diagonal shimmer cross-rays
  ctx.save();
  ctx.rotate(Math.PI / 4);
  drawSpike(100, 100, 'rgba(255, 224, 132, 0.72)');
  ctx.restore();

  // Crisp bright white-gold center star
  drawSpike(144, 114, 'rgba(255, 245, 200, 0.95)');
  drawSpike(78, 64, '#FFFFFF');
  ctx.restore();

  // Luminous stardust specks trailing to the right (glowing against dark backdrop)
  for (let i = 0; i < 42; i++) {
    const dx = starX + 46 + ((i * 37) % 205);
    const dy = starY - 70 + ((i * 53) % 124);
    const r = i % 5 === 0 ? 3.2 : i % 2 === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    if (i % 4 === 0) {
      ctx.fillStyle = 'rgba(248, 208, 112, 0.95)';
    } else if (i % 3 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    } else {
      ctx.fillStyle = 'rgba(138, 198, 255, 0.85)';
    }
    ctx.fill();
  }

  // Full-color glowing typography on dark night backdrop
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Luminous warm ivory-white LUMIÈRE
  ctx.fillStyle = '#F7F4EC';
  ctx.font = '600 132px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('LUMIÈRE', w / 2, h * 0.56);

  // Radiant metallic gold cursive Twinkle
  const goldGrad = ctx.createLinearGradient(w * 0.34, h * 0.6, w * 0.66, h * 0.74);
  goldGrad.addColorStop(0, '#D4A843');
  goldGrad.addColorStop(0.5, '#FBE29A');
  goldGrad.addColorStop(1, '#CCA03E');
  ctx.fillStyle = goldGrad;
  ctx.font = '400 124px "Great Vibes", "Cormorant Garamond", cursive';
  ctx.fillText('Twinkle', w / 2, h * 0.725);

  // Crisp luminous silver-white EVENTS
  ctx.fillStyle = '#EAE6DC';
  ctx.font = '600 38px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('E   V   E   N   T   S', w / 2, h * 0.84);

  ctx.strokeStyle = 'rgba(229, 184, 105, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.28, h * 0.885);
  ctx.lineTo(w * 0.72, h * 0.885);
  ctx.stroke();

  ctx.fillStyle = '#A8ABB8';
  ctx.font = '500 20px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('BESPOKE CELEBRATION STYLING & 3D PAVILION', w / 2, h * 0.93);
}

export function createLumiereBrandCrestTexture(
  maxAnisotropy: number,
  onReadyRedraw?: () => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  drawLumiereBrandCrestCanvas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      drawLumiereBrandCrestCanvas(canvas);
      texture.needsUpdate = true;
      onReadyRedraw?.();
    });
  }

  return texture;
}

function drawDarkPlinthLogoCanvas(canvas: HTMLCanvasElement): void {
  const s = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep dark obsidian medallion base
  const bgGrad = ctx.createRadialGradient(
    s / 2,
    s * 0.38,
    18,
    s / 2,
    s / 2,
    s * 0.52,
  );
  bgGrad.addColorStop(0, '#141726');
  bgGrad.addColorStop(0.65, '#090A10');
  bgGrad.addColorStop(1, '#040407');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, s, s);

  // Inner metallic gold circular hairline ring
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.45, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(229, 184, 105, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Glowing coral-gold-blue starburst emblem
  const starX = s * 0.5;
  const starY = s * 0.31;

  const leftAura = ctx.createRadialGradient(starX - 24, starY + 4, 4, starX - 20, starY + 4, 72);
  leftAura.addColorStop(0, 'rgba(255, 138, 102, 0.72)');
  leftAura.addColorStop(1, 'rgba(255, 138, 102, 0)');
  ctx.fillStyle = leftAura;
  ctx.beginPath();
  ctx.arc(starX - 20, starY + 4, 72, 0, Math.PI * 2);
  ctx.fill();

  const rightAura = ctx.createRadialGradient(starX + 24, starY - 4, 4, starX + 20, starY - 2, 74);
  rightAura.addColorStop(0, 'rgba(116, 184, 255, 0.70)');
  rightAura.addColorStop(1, 'rgba(116, 184, 255, 0)');
  ctx.fillStyle = rightAura;
  ctx.beginPath();
  ctx.arc(starX + 20, starY - 2, 74, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(starX, starY);
  const drawSpike = (rx: number, ry: number, color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.quadraticCurveTo(rx * 0.08, -ry * 0.08, rx, 0);
    ctx.quadraticCurveTo(rx * 0.08, ry * 0.08, 0, ry);
    ctx.quadraticCurveTo(-rx * 0.08, ry * 0.08, -rx, 0);
    ctx.quadraticCurveTo(-rx * 0.08, -ry * 0.08, 0, -ry);
    ctx.closePath();
    ctx.fill();
  };
  const horizGrad = ctx.createLinearGradient(-105, 0, 105, 0);
  horizGrad.addColorStop(0, 'rgba(240, 128, 96, 0)');
  horizGrad.addColorStop(0.32, 'rgba(255, 160, 112, 0.85)');
  horizGrad.addColorStop(0.5, '#FFF8D6');
  horizGrad.addColorStop(0.68, 'rgba(122, 186, 255, 0.85)');
  horizGrad.addColorStop(1, 'rgba(122, 186, 255, 0)');
  drawSpike(105, 78, horizGrad);
  drawSpike(72, 58, 'rgba(255, 245, 200, 0.95)');
  drawSpike(38, 32, '#FFFFFF');
  ctx.restore();

  // Stardust specks trailing right
  for (let i = 0; i < 20; i++) {
    const dx = starX + 22 + ((i * 23) % 90);
    const dy = starY - 34 + ((i * 31) % 64);
    const r = i % 4 === 0 ? 2.1 : 1.2;
    ctx.beginPath();
    ctx.arc(dx, dy, r, 0, Math.PI * 2);
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(248, 208, 112, 0.92)' : 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
  }

  // Dark medallion typography
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#F7F4EC';
  ctx.font = '600 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('LUMIÈRE', s / 2, s * 0.59);

  const goldGrad = ctx.createLinearGradient(s * 0.25, s * 0.63, s * 0.75, s * 0.77);
  goldGrad.addColorStop(0, '#D4A843');
  goldGrad.addColorStop(0.5, '#FBE29A');
  goldGrad.addColorStop(1, '#CCA03E');
  ctx.fillStyle = goldGrad;
  ctx.font = '400 66px "Great Vibes", "Cormorant Garamond", cursive';
  ctx.fillText('Twinkle', s / 2, s * 0.745);

  ctx.fillStyle = '#EAE6DC';
  ctx.font = '600 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('E  V  E  N  T  S', s / 2, s * 0.845);
}

export function createDarkPlinthLogoTexture(
  maxAnisotropy: number,
  onReadyRedraw?: () => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  drawDarkPlinthLogoCanvas(canvas);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      drawDarkPlinthLogoCanvas(canvas);
      texture.needsUpdate = true;
      onReadyRedraw?.();
    });
  }

  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      10,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.24)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function createBrushedRoughnessTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const shade = 44 + ((y * 17) % 30);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createFallbackFrameTexture(title: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 384);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#E6E6E6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 384);

    ctx.strokeStyle = 'rgba(15, 15, 15, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 464, 336);

    ctx.fillStyle = '#404040';
    ctx.font = '600 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('LUMIÈRE TWINKLE EVENTS', 256, 175);

    ctx.fillStyle = '#0A0A0A';
    ctx.font = '400 22px Georgia, serif';
    ctx.fillText(title.slice(0, 34), 256, 215);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
