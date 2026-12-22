import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export interface PBRTextureSet {
  map: THREE.Texture;
  roughnessMap: THREE.Texture;
  normalMap: THREE.Texture;
}

class AssetManager {
  private textureLoader = new THREE.TextureLoader();
  private hdrLoader = new HDRLoader();
  private hdriCache = new Map<string, THREE.Texture>();
  private pbrCache = new Map<string, Promise<PBRTextureSet>>();

  public async loadHDRI(name: string, renderer: THREE.WebGLRenderer): Promise<THREE.Texture> {
    const key = name;
    if (this.hdriCache.has(key)) {
      return this.hdriCache.get(key)!;
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const raw = await this.hdrLoader.loadAsync(`./assets/hdri/${name}.hdr`);
    raw.mapping = THREE.EquirectangularReflectionMapping;
    const envRT = pmrem.fromEquirectangular(raw);
    raw.dispose();
    pmrem.dispose();
    this.hdriCache.set(key, envRT.texture);
    return envRT.texture;
  }

  public async loadPBRSet(name: string, repeatX = 1, repeatY = 1): Promise<PBRTextureSet> {
    const basePromise = this.loadBasePBR(name);
    const base = await basePromise;
    if (repeatX === 1 && repeatY === 1) return base;

    const cloneWithRepeat = (tex: THREE.Texture): THREE.Texture => {
      const c = tex.clone();
      c.wrapS = THREE.RepeatWrapping;
      c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(repeatX, repeatY);
      c.anisotropy = 8;
      c.needsUpdate = true;
      return c;
    };

    return {
      map: cloneWithRepeat(base.map),
      roughnessMap: cloneWithRepeat(base.roughnessMap),
      normalMap: cloneWithRepeat(base.normalMap),
    };
  }

  private loadBasePBR(name: string): Promise<PBRTextureSet> {
    if (this.pbrCache.has(name)) return this.pbrCache.get(name)!;
    const p = (async () => {
      const [map, roughnessMap, normalMap] = await Promise.all([
        this.textureLoader.loadAsync(`./assets/textures/${name}/diffuse.jpg`),
        this.textureLoader.loadAsync(`./assets/textures/${name}/rough.jpg`),
        this.textureLoader.loadAsync(`./assets/textures/${name}/nor_gl.jpg`),
      ]);
      map.colorSpace = THREE.SRGBColorSpace;
      for (const t of [map, roughnessMap, normalMap]) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 8;
      }
      return { map, roughnessMap, normalMap };
    })();
    this.pbrCache.set(name, p);
    return p;
  }

  public createCanvasTexture(
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
    srgb = true
  ): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
}

export const assets = new AssetManager();

export function createCodeScreenTexture(options: {
  title: string;
  accent: string;
  lines: string[];
  badge?: string;
  unsavedDot?: boolean;
  errorMode?: boolean;
}): THREE.CanvasTexture {
  return assets.createCanvasTexture(768, 480, (ctx, w, h) => {
    ctx.fillStyle = options.errorMode ? '#1c0b10' : '#0b1220';
    ctx.fillRect(0, 0, w, h);

    // Top bar
    ctx.fillStyle = options.errorMode ? '#33121b' : '#162033';
    ctx.fillRect(0, 0, w, 46);

    // Window dots
    const dotColors = ['#ff5f56', '#ffbd2e', '#27c93f'];
    dotColors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(24 + i * 22, 23, 7, 0, Math.PI * 2);
      ctx.fill();
    });

    // Tab title
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px "JetBrains Mono", monospace';
    ctx.fillText(options.title, 108, 30);

    if (options.unsavedDot) {
      const tw = ctx.measureText(options.title).width;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(108 + tw + 18, 22, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.fillText('UNSAVED', 108 + tw + 34, 28);
    }

    // Sidebar stripe
    ctx.fillStyle = '#11192a';
    ctx.fillRect(0, 46, 52, h - 46);

    // Code lines
    options.lines.forEach((line, idx) => {
      const y = 92 + idx * 36;
      ctx.fillStyle = '#475569';
      ctx.font = '18px "JetBrains Mono", monospace';
      ctx.fillText(String(idx + 1).padStart(2, ' '), 12, y);

      if (line.startsWith('ERR') || line.startsWith('401') || line.startsWith('TypeError') || line.startsWith('ReferenceError')) {
        ctx.fillStyle = '#fb7185';
      } else if (line.startsWith('//') || line.startsWith('#')) {
        ctx.fillStyle = '#64748b';
      } else if (line.startsWith('✓') || line.includes('200 OK') || line.includes('GREEN')) {
        ctx.fillStyle = '#34d399';
      } else if (line.includes('export') || line.includes('const') || line.includes('import')) {
        ctx.fillStyle = options.accent;
      } else {
        ctx.fillStyle = '#e2e8f0';
      }
      ctx.font = 'bold 21px "JetBrains Mono", monospace';
      ctx.fillText(line, 68, y);
    });

    if (options.badge) {
      ctx.fillStyle = options.errorMode ? '#f43f5e' : options.accent;
      ctx.fillRect(w - 220, h - 66, 196, 44);
      ctx.fillStyle = '#07111a';
      ctx.font = 'bold 19px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(options.badge, w - 122, h - 37);
      ctx.textAlign = 'left';
    }
  });
}

export function createPosterTexture(
  bg: string,
  accent: string,
  heading: string,
  sub: string,
  footer: string
): THREE.CanvasTexture {
  return assets.createCanvasTexture(512, 680, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle diagonal motif
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.14;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.55);
    ctx.lineTo(w, h * 0.3);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Border frame
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(22, 22, w - 44, h - 44);

    // Big emblem circle
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(w / 2, 200, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.font = 'bold 64px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(heading.slice(0, 2), w / 2, 222);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 46px "Outfit", sans-serif';
    const words = heading.split(' ');
    words.forEach((word, i) => {
      ctx.fillText(word, w / 2, 345 + i * 54);
    });

    ctx.fillStyle = accent;
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(sub, w / 2, 515);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '22px "Outfit", sans-serif';
    ctx.fillText(footer, w / 2, 595);
    ctx.textAlign = 'left';
  });
}

export function createGridCircuitTexture(primary: string, bg: string): THREE.CanvasTexture {
  const tex = assets.createCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Fine grid
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }

    // Circuit traces
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(192, 128);
    ctx.lineTo(256, 192);
    ctx.lineTo(512, 192);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(128, 512);
    ctx.lineTo(128, 320);
    ctx.lineTo(192, 256);
    ctx.lineTo(192, 0);
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.85;
    for (const [cx, cy] of [
      [192, 128],
      [256, 192],
      [128, 320],
      [192, 256],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}
