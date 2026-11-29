import * as THREE from 'three';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbStr(r: number, g: number, b: number, a = 1): string {
  return a >= 1
    ? `rgb(${clampByte(r)},${clampByte(g)},${clampByte(b)})`
    : `rgba(${clampByte(r)},${clampByte(g)},${clampByte(b)},${a.toFixed(2)})`;
}

function createVoxelTexture(
  w: number,
  h: number,
  drawFn: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  options: {
    repeatX?: number;
    repeatY?: number;
    maxAniso?: number;
    isBump?: boolean;
    smooth?: boolean;
  } = {}
): THREE.CanvasTexture {
  const { repeatX = 1, repeatY = 1, maxAniso = 4, isBump = false, smooth = false } = options;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = smooth;
  drawFn(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isBump ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.magFilter = smooth ? THREE.LinearFilter : THREE.NearestFilter;
  tex.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.NearestMipmapNearestFilter;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function fillVoxelNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  variance: number,
  seed: number
): void {
  const rng = createRng(seed);
  const [br, bg, bb] = hexToRgb(baseHex);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = (rng() - 0.5) * 2 * variance;
      ctx.fillStyle = rgbStr(br + d, bg + d, bb + d);
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function fillHeightPixels(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  base: number,
  variance: number,
  seed: number
): void {
  const rng = createRng(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = clampByte(base + (rng() - 0.5) * 2 * variance);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function noisePixel(ctx: CanvasRenderingContext2D, w: number, h: number, colors: string[], seed = 7): void {
  const rng = createRng(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

export interface MaterialBank {
  grassGround: THREE.MeshLambertMaterial;
  forestGround: THREE.MeshLambertMaterial;
  alpineRockGround: THREE.MeshLambertMaterial;
  autumnForestGround: THREE.MeshLambertMaterial;
  ashForestGround: THREE.MeshLambertMaterial;
  meadowGrass: THREE.MeshLambertMaterial;
  grassBlock: THREE.MeshLambertMaterial[];
  dirt: THREE.MeshLambertMaterial;
  stone: THREE.MeshLambertMaterial;
  mossyStoneBrick: THREE.MeshLambertMaterial;
  asphalt: THREE.MeshLambertMaterial;
  roadStripe: THREE.MeshLambertMaterial;
  crosswalk: THREE.MeshLambertMaterial;
  sidewalk: THREE.MeshLambertMaterial;
  nycSidewalk: THREE.MeshLambertMaterial;
  plazaMarble: THREE.MeshLambertMaterial;
  curb: THREE.MeshLambertMaterial;
  tileFloor: THREE.MeshLambertMaterial;
  parquetFloor: THREE.MeshLambertMaterial;
  kitchenTile: THREE.MeshLambertMaterial;
  brick: THREE.MeshLambertMaterial;
  darkBrick: THREE.MeshLambertMaterial;
  terracottaBrick: THREE.MeshLambertMaterial;
  brickCream: THREE.MeshLambertMaterial;
  brownstoneBrick: THREE.MeshLambertMaterial;
  limestoneBlock: THREE.MeshLambertMaterial;
  nycGlassFacade: THREE.MeshLambertMaterial;
  billboardNeon: THREE.MeshLambertMaterial;
  stuccoBeige: THREE.MeshLambertMaterial;
  stuccoSage: THREE.MeshLambertMaterial;
  stuccoBlue: THREE.MeshLambertMaterial;
  woodSiding: THREE.MeshLambertMaterial;
  officePanel: THREE.MeshLambertMaterial;
  awningRed: THREE.MeshLambertMaterial;
  wood: THREE.MeshLambertMaterial;
  darkWood: THREE.MeshLambertMaterial;
  boardedWood: THREE.MeshLambertMaterial;
  whiteConcrete: THREE.MeshLambertMaterial;
  beigeConcrete: THREE.MeshLambertMaterial;
  grimeConcrete: THREE.MeshLambertMaterial;
  blueWall: THREE.MeshLambertMaterial;
  barrierStripe: THREE.MeshLambertMaterial;
  cobble: THREE.MeshLambertMaterial;
  roof: THREE.MeshLambertMaterial;
  slateRoof: THREE.MeshLambertMaterial;
  window: THREE.MeshLambertMaterial;
  brokenWindow: THREE.MeshLambertMaterial;
  modernGlass: THREE.MeshLambertMaterial;
  groceryShelf: THREE.MeshLambertMaterial;
  log: THREE.MeshLambertMaterial;
  sequoiaBark: THREE.MeshLambertMaterial;
  leaves: THREE.MeshLambertMaterial;
  pineLeaves: THREE.MeshLambertMaterial;
  sequoiaLeaves: THREE.MeshLambertMaterial;
  flowerGrass: THREE.MeshLambertMaterial;
  moss: THREE.MeshLambertMaterial;
  vine: THREE.MeshLambertMaterial;
  weedTuft: THREE.MeshLambertMaterial;
  tallGrassTuft: THREE.MeshLambertMaterial;
  riverBed: THREE.MeshLambertMaterial;
  forestDirt: THREE.MeshLambertMaterial;
  creekWater: THREE.MeshLambertMaterial;
  chainFence: THREE.MeshLambertMaterial;
  biohazardBanner: THREE.MeshLambertMaterial;
  highwaySign: THREE.MeshLambertMaterial;
  stopSign: THREE.MeshLambertMaterial;
  warningSign: THREE.MeshLambertMaterial;
  policeSign: THREE.MeshLambertMaterial;
  marketSign: THREE.MeshLambertMaterial;
  trafficLight: THREE.MeshLambertMaterial;
  manhole: THREE.MeshLambertMaterial;
  trashBin: THREE.MeshLambertMaterial;
  dumpsterGreen: THREE.MeshLambertMaterial;
  rust: THREE.MeshLambertMaterial;
  schoolBusRust: THREE.MeshLambertMaterial;
  rustedRedCar: THREE.MeshLambertMaterial;
  policeCar: THREE.MeshLambertMaterial;
  silverCar: THREE.MeshLambertMaterial;
  whiteVan: THREE.MeshLambertMaterial;
  corrugatedMetal: THREE.MeshLambertMaterial;
  ruin: THREE.MeshLambertMaterial;
  crate: THREE.MeshLambertMaterial;
  bookshelf: THREE.MeshLambertMaterial;
  metal: THREE.MeshLambertMaterial;
  redMetal: THREE.MeshLambertMaterial;
  blueMetal: THREE.MeshLambertMaterial;
  yellowMetal: THREE.MeshLambertMaterial;
  militaryGreen: THREE.MeshLambertMaterial;
  water: THREE.MeshLambertMaterial;
  bedRed: THREE.MeshLambertMaterial;
  sofaBlue: THREE.MeshLambertMaterial;
  pillowWhite: THREE.MeshLambertMaterial;
  lampGlow: THREE.MeshLambertMaterial;
  neonSignGlow: THREE.MeshLambertMaterial;
  redNeonGlow: THREE.MeshLambertMaterial;
  headlightGlow: THREE.MeshLambertMaterial;
  emberGlow: THREE.MeshLambertMaterial;
  toxicGlow: THREE.MeshLambertMaterial;
  sandbag: THREE.MeshLambertMaterial;
  gasSign: THREE.MeshLambertMaterial;
  metroSign: THREE.MeshLambertMaterial;
  busSign: THREE.MeshLambertMaterial;
  newsstandSign: THREE.MeshLambertMaterial;
  oliveCanvas: THREE.MeshLambertMaterial;
  trafficCone: THREE.MeshLambertMaterial;
  explosiveBarrel: THREE.MeshLambertMaterial;
  steelSafe: THREE.MeshLambertMaterial;
  quarantineFabric: THREE.MeshLambertMaterial;
  graffitiDanger: THREE.MeshLambertMaterial;
  graffitiShelter: THREE.MeshLambertMaterial;
  graffitiArmory: THREE.MeshLambertMaterial;
  graffitiMetro: THREE.MeshLambertMaterial;
  windUniforms: { uTime: { value: number } };
}

export type ZombieHatType = 'none' | 'riot_helmet' | 'toxic_cysts' | 'police_cap' | 'hardhat' | 'med_mask';

export interface ZombieAppearance {
  headMats: THREE.MeshLambertMaterial[];
  skinMat: THREE.MeshLambertMaterial;
  shirtMat: THREE.MeshLambertMaterial;
  pantsMat: THREE.MeshLambertMaterial;
  eyeColor: number;
  hatType: ZombieHatType;
}

export function createMaterialBank(renderer: THREE.WebGLRenderer): {
  materials: MaterialBank;
  zombieAppearances: Record<'walker' | 'runner' | 'brute' | 'spitter', ZombieAppearance[]>;
} {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const windUniforms = { uTime: { value: 0 } };

  // Crisp 32x32 voxel masonry with chiseled pixel bevels, deep mortar & optional moss overgrowth
  function makeVoxelMasonry(
    size: number,
    rows: number,
    cols: number,
    mortarHex: string,
    palette: string[],
    seed: number,
    mossClusters = 0
  ): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const map = createVoxelTexture(
      size,
      size,
      (ctx) => {
        const rng = createRng(seed);
        fillVoxelNoise(ctx, size, size, mortarHex, 10, seed + 1);
        const rowH = Math.floor(size / rows);
        const colW = Math.floor(size / cols);
        for (let r = 0; r < rows; r++) {
          const y = r * rowH;
          const shift = (r % 2) * Math.floor(colW * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * colW + shift;
            const [br, bg, bb] = hexToRgb(palette[(r * 3 + c + 12) % palette.length]);
            const v = (rng() - 0.5) * 26;
            for (let py = 1; py < rowH; py++) {
              for (let px = 1; px < colW; px++) {
                const micro = (rng() - 0.5) * 22;
                const bevel = py === 1 ? 18 : py === rowH - 1 ? -22 : px === 1 ? 10 : 0;
                ctx.fillStyle = rgbStr(br + v + micro + bevel, bg + v + micro + bevel, bb + v + micro + bevel);
                ctx.fillRect(x + px, y + py, 1, 1);
              }
            }
          }
        }
        // Pixel weathering cracks & dark soot pits
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = 'rgba(20,22,26,0.45)';
          ctx.fillRect(Math.floor(rng() * size), Math.floor(rng() * size), 1 + Math.floor(rng() * 3), 1);
        }
        if (mossClusters > 0) {
          for (let m = 0; m < mossClusters; m++) {
            const mx = Math.floor(rng() * size);
            const my = Math.floor(rng() * size);
            for (let dy = -1; dy <= 2; dy++) {
              for (let dx = -1; dx <= 2; dx++) {
                if (rng() > 0.35) {
                  ctx.fillStyle = rng() > 0.48 ? '#4c7329' : '#37541c';
                  ctx.fillRect((mx + dx + size) % size, (my + dy + size) % size, 1, 1);
                }
              }
            }
          }
        }
      },
      { maxAniso }
    );

    const bump = createVoxelTexture(
      size,
      size,
      (ctx) => {
        const rng = createRng(seed + 55);
        fillHeightPixels(ctx, size, size, 42, 12, seed + 56);
        const rowH = Math.floor(size / rows);
        const colW = Math.floor(size / cols);
        for (let r = 0; r < rows; r++) {
          const y = r * rowH;
          const shift = (r % 2) * Math.floor(colW * 0.5);
          for (let c = -1; c <= cols; c++) {
            const x = c * colW + shift;
            const hVal = 185 + rng() * 50;
            for (let py = 1; py < rowH; py++) {
              for (let px = 1; px < colW; px++) {
                const pv = clampByte(hVal + (rng() - 0.5) * 35);
                ctx.fillStyle = `rgb(${pv},${pv},${pv})`;
                ctx.fillRect(x + px, y + py, 1, 1);
              }
            }
          }
        }
      },
      { maxAniso, isBump: true }
    );

    return { map, bump };
  }

  function makeVoxelStucco(
    baseHex: string,
    seed: number,
    panelGrid = false,
    grime = false
  ): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const map = createVoxelTexture(
      32,
      32,
      (ctx) => {
        const rng = createRng(seed);
        fillVoxelNoise(ctx, 32, 32, baseHex, 15, seed + 1);
        if (grime) {
          for (let x = 0; x < 32; x++) {
            const streak = Math.floor(rng() * 8);
            for (let y = 0; y < streak; y++) {
              ctx.fillStyle = 'rgba(28,32,30,0.22)';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
        if (panelGrid) {
          ctx.fillStyle = 'rgba(24,28,34,0.45)';
          ctx.fillRect(0, 0, 32, 1);
          ctx.fillRect(0, 16, 32, 1);
          ctx.fillRect(0, 0, 1, 32);
          ctx.fillRect(16, 0, 1, 32);
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(1, 1, 31, 1);
          ctx.fillRect(1, 17, 31, 1);
        }
      },
      { maxAniso }
    );
    const bump = createVoxelTexture(
      32,
      32,
      (ctx) => {
        fillHeightPixels(ctx, 32, 32, 160, 26, seed + 19);
        if (panelGrid) {
          ctx.fillStyle = 'rgb(55,55,55)';
          ctx.fillRect(0, 0, 32, 1);
          ctx.fillRect(0, 16, 32, 1);
          ctx.fillRect(0, 0, 1, 32);
          ctx.fillRect(16, 0, 1, 32);
        }
      },
      { maxAniso, isBump: true }
    );
    return { map, bump };
  }

  function makeVoxelWood(baseHex: string, darkHex: string, planks: number, seed: number) {
    const map = createVoxelTexture(
      32,
      32,
      (ctx) => {
        const rng = createRng(seed);
        fillVoxelNoise(ctx, 32, 32, baseHex, 14, seed + 1);
        const rowH = Math.floor(32 / planks);
        for (let r = 0; r < planks; r++) {
          const y = r * rowH;
          for (let g = 0; g < 6; g++) {
            const gy = y + 1 + Math.floor(rng() * (rowH - 1));
            ctx.fillStyle = 'rgba(40,24,10,0.28)';
            ctx.fillRect(Math.floor(rng() * 12), gy, 8 + Math.floor(rng() * 18), 1);
          }
          ctx.fillStyle = darkHex;
          ctx.fillRect(0, y, 32, 1);
          ctx.fillRect(((r * 13 + 7) % 24) + 4, y, 1, rowH);
        }
      },
      { maxAniso }
    );
    const bump = createVoxelTexture(
      32,
      32,
      (ctx) => {
        fillHeightPixels(ctx, 32, 32, 175, 22, seed + 44);
        const rowH = Math.floor(32 / planks);
        ctx.fillStyle = 'rgb(45,45,45)';
        for (let r = 0; r < planks; r++) {
          ctx.fillRect(0, r * rowH, 32, 1);
        }
      },
      { maxAniso, isBump: true }
    );
    return { map, bump };
  }

  function makeVoxelVehicle(
    baseHex: string,
    rustAmt: number,
    seed: number,
    stripeHex?: string
  ): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
    const map = createVoxelTexture(
      32,
      32,
      (ctx) => {
        const rng = createRng(seed);
        fillVoxelNoise(ctx, 32, 32, baseHex, 14, seed + 1);
        if (stripeHex) {
          ctx.fillStyle = stripeHex;
          ctx.fillRect(0, 12, 32, 8);
        }
        // Panel seam lines
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fillRect(0, 15, 32, 1);
        ctx.fillRect(15, 0, 1, 32);
        // Heavy pixel rust & chipped paint spots like reference bus & red car
        for (let r = 0; r < Math.round(38 * rustAmt); r++) {
          const rx = Math.floor(rng() * 32);
          const ry = Math.floor(rng() * 32);
          const rw = 1 + Math.floor(rng() * 3);
          const rh = 1 + Math.floor(rng() * 3);
          ctx.fillStyle = rng() > 0.45 ? '#6e381c' : rng() > 0.5 ? '#8c4820' : '#4a2614';
          ctx.fillRect(rx, ry, rw, rh);
        }
        // Scratches
        for (let s = 0; s < 8; s++) {
          ctx.fillStyle = 'rgba(225,230,235,0.28)';
          ctx.fillRect(Math.floor(rng() * 24), Math.floor(rng() * 32), 2 + Math.floor(rng() * 5), 1);
        }
      },
      { maxAniso }
    );
    const bump = createVoxelTexture(
      32,
      32,
      (ctx) => {
        fillHeightPixels(ctx, 32, 32, 185, 18, seed + 17);
        ctx.fillStyle = 'rgb(70,70,70)';
        ctx.fillRect(0, 15, 32, 1);
        ctx.fillRect(15, 0, 1, 32);
      },
      { maxAniso, isBump: true }
    );
    return { map, bump };
  }

  // ==================== CRISP 64x64 VOXEL TERRAIN, FOREST FLOOR & STREETS ====================
  const grassTopTex = createVoxelTexture(
    64,
    64,
    (ctx) => {
      const rng = createRng(101);
      noisePixel(ctx, 64, 64, ['#588735', '#63963d', '#4d782d', '#6fa347', '#5d8338'], 102);
      // Varied grass tufts & clover clusters
      for (let i = 0; i < 64; i++) {
        const x = Math.floor(rng() * 64);
        const y = Math.floor(rng() * 64);
        ctx.fillStyle = i % 3 === 0 ? '#87b552' : '#76a646';
        ctx.fillRect(x, y, 1, 2 + Math.floor(rng() * 2));
      }
      // Subtle soil pebbles & dried blades
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 4 === 0 ? '#6e5c3e' : i % 2 === 0 ? '#798566' : '#859c4a';
        ctx.fillRect(Math.floor(rng() * 64), Math.floor(rng() * 64), 1 + (i % 2), 1);
      }
    },
    { repeatX: 1, repeatY: 1, maxAniso }
  );

  // Rich 64x64 woodland forest floor: dark humus soil, moss cushions, pine needles, twigs & pebbles
  const forestGroundTex = createVoxelTexture(
    64,
    64,
    (ctx) => {
      const rng = createRng(119);
      noisePixel(ctx, 64, 64, ['#3f5226', '#4a5e2c', '#364521', '#444d29', '#52472d'], 120);
      // Organic dark woodland loam & moss patches
      for (let m = 0; m < 18; m++) {
        const mx = Math.floor(rng() * 64);
        const my = Math.floor(rng() * 64);
        const isMoss = m % 3 !== 0;
        const radius = 2 + Math.floor(rng() * 3);
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx * dx + dy * dy <= radius * radius && rng() > 0.25) {
              ctx.fillStyle = isMoss
                ? rng() > 0.45
                  ? '#537a32'
                  : '#426625'
                : rng() > 0.5
                  ? '#4d3a24'
                  : '#3d2e1c';
              ctx.fillRect((mx + dx + 64) % 64, (my + dy + 64) % 64, 1, 1);
            }
          }
        }
      }
      // Crisp pine needles & fallen autumn leaf litter
      for (let i = 0; i < 85; i++) {
        const nx = Math.floor(rng() * 62);
        const ny = Math.floor(rng() * 62);
        const kind = i % 5;
        ctx.fillStyle =
          kind === 0
            ? '#7c5832'
            : kind === 1
              ? '#664829'
              : kind === 2
                ? '#8c693a'
                : kind === 3
                  ? '#688f3b'
                  : '#5a5f4c';
        if (i % 2 === 0) {
          ctx.fillRect(nx, ny, 2 + (i % 2), 1);
        } else {
          ctx.fillRect(nx, ny, 1, 2 + (i % 2));
        }
      }
      // Small forest stones & root flecks
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#696e67' : '#545852';
        ctx.fillRect(Math.floor(rng() * 63), Math.floor(rng() * 63), 2, 1);
      }
    },
    { repeatX: 1, repeatY: 1, maxAniso }
  );

  // Alpine granite rock & gravel ridge ground (for high peaks & mesa plateaus)
  const alpineRockGroundTex = createVoxelTexture(
    64,
    64,
    (ctx) => {
      const rng = createRng(131);
      noisePixel(ctx, 64, 64, ['#686e75', '#5a6068', '#757b82', '#4f555e', '#6f7368'], 132);
      // Granite fracture seams
      ctx.fillStyle = '#3b4047';
      for (let i = 0; i < 14; i++) {
        const x = Math.floor(rng() * 54);
        const y = Math.floor(rng() * 62);
        ctx.fillRect(x, y, 5 + Math.floor(rng() * 8), 1);
      }
      // Highland moss & pale lichen flecks
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#5c7542' : i % 2 === 0 ? '#8a9186' : '#808791';
        ctx.fillRect(Math.floor(rng() * 63), Math.floor(rng() * 63), 1 + (i % 2), 1 + (i % 2));
      }
    },
    { repeatX: 1, repeatY: 1, maxAniso }
  );

  // Warm autumn oak woodland floor (oak leaf litter, russet soil, amber/red fallen leaves)
  const autumnForestGroundTex = createVoxelTexture(
    64,
    64,
    (ctx) => {
      const rng = createRng(141);
      noisePixel(ctx, 64, 64, ['#5c4e28', '#6b552a', '#4d4423', '#665b2d', '#544023'], 142);
      for (let m = 0; m < 16; m++) {
        const mx = Math.floor(rng() * 64);
        const my = Math.floor(rng() * 64);
        const r = 2 + Math.floor(rng() * 3);
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r && rng() > 0.3) {
              ctx.fillStyle = m % 2 === 0 ? '#5c7a32' : '#7a5228';
              ctx.fillRect((mx + dx + 64) % 64, (my + dy + 64) % 64, 1, 1);
            }
          }
        }
      }
      for (let i = 0; i < 95; i++) {
        const lx = Math.floor(rng() * 62);
        const ly = Math.floor(rng() * 62);
        ctx.fillStyle = i % 4 === 0 ? '#b35a24' : i % 4 === 1 ? '#c7892c' : i % 4 === 2 ? '#8f3f1d' : '#738c38';
        ctx.fillRect(lx, ly, 2, 1 + (i % 2));
      }
    },
    { repeatX: 1, repeatY: 1, maxAniso }
  );

  // Charred ash woodland soil (scorched roots, charcoal gravel, sparse moss)
  const ashForestGroundTex = createVoxelTexture(
    64,
    64,
    (ctx) => {
      const rng = createRng(151);
      noisePixel(ctx, 64, 64, ['#3a3936', '#302f2d', '#45423d', '#292826', '#4a4339'], 152);
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#1f1e1c' : i % 2 === 0 ? '#5e564a' : '#4f5e3b';
        ctx.fillRect(Math.floor(rng() * 62), Math.floor(rng() * 62), 2 + (i % 3), 1);
      }
    },
    { repeatX: 1, repeatY: 1, maxAniso }
  );

  // Central Park vibrant meadow turf with wildflower flecks
  const meadowGrassTex = createVoxelTexture(
    64,
    64,
    (ctx) => {
      const rng = createRng(161);
      noisePixel(ctx, 64, 64, ['#5c9436', '#67a13e', '#528730', '#71ab46'], 162);
      for (let i = 0; i < 46; i++) {
        ctx.fillStyle = i % 4 === 0 ? '#eab308' : i % 4 === 1 ? '#f1f5f9' : '#84bf54';
        ctx.fillRect(Math.floor(rng() * 63), Math.floor(rng() * 63), 1, 1);
      }
    },
    { repeatX: 1, repeatY: 1, maxAniso }
  );

  const grassBumpTex = createVoxelTexture(
    32,
    32,
    (ctx) => fillHeightPixels(ctx, 32, 32, 145, 50, 103),
    { repeatX: 1, repeatY: 1, maxAniso, isBump: true }
  );

  const grassSideTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(106);
      fillVoxelNoise(ctx, 32, 32, '#78583c', 16, 107);
      for (let x = 0; x < 32; x++) {
        const gh = 6 + Math.floor(rng() * 6);
        for (let y = 0; y < gh; y++) {
          ctx.fillStyle = rng() > 0.4 ? '#63943c' : '#527d31';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    },
    { maxAniso }
  );

  const dirtTex = createVoxelTexture(32, 32, (ctx) => fillVoxelNoise(ctx, 32, 32, '#7a5a3c', 18, 111), { maxAniso });
  const dirtBumpTex = createVoxelTexture(32, 32, (ctx) => fillHeightPixels(ctx, 32, 32, 135, 50, 112), {
    maxAniso,
    isBump: true,
  });

  // Deep cracked voxel asphalt with stone paver patches & olive moss seams
  const asphaltTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(201);
      noisePixel(ctx, 32, 32, ['#353942', '#2d3139', '#3e434d', '#262930'], 202);
      // Cracked stone paver patches mixed into worn asphalt
      for (let i = 0; i < 7; i++) {
        const px = Math.floor(rng() * 26);
        const py = Math.floor(rng() * 26);
        ctx.fillStyle = rng() > 0.5 ? '#4c525c' : '#424752';
        ctx.fillRect(px, py, 3, 2);
      }
      // Sharp jagged asphalt fractures
      ctx.fillStyle = '#181a20';
      ctx.fillRect(2, 6, 11, 1);
      ctx.fillRect(12, 7, 6, 1);
      ctx.fillRect(17, 21, 12, 1);
      ctx.fillRect(9, 14, 1, 9);
      ctx.fillRect(23, 4, 1, 8);
      // Subtle aggregate grit
      for (let i = 0; i < 20; i++) {
        ctx.fillStyle = '#535966';
        ctx.fillRect(Math.floor(rng() * 32), Math.floor(rng() * 32), 1, 1);
      }
      // Earthy moss sprouting directly from asphalt cracks
      ctx.fillStyle = '#476926';
      ctx.fillRect(4, 7, 4, 1);
      ctx.fillRect(19, 22, 4, 1);
      ctx.fillRect(10, 18, 1, 3);
      ctx.fillRect(24, 9, 2, 1);
    },
    { maxAniso }
  );

  const asphaltBumpTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      fillHeightPixels(ctx, 32, 32, 175, 36, 203);
      ctx.fillStyle = 'rgb(30,30,30)';
      ctx.fillRect(2, 6, 11, 1);
      ctx.fillRect(12, 7, 6, 1);
      ctx.fillRect(17, 21, 12, 1);
      ctx.fillRect(9, 14, 1, 9);
      ctx.fillRect(23, 4, 1, 8);
    },
    { maxAniso, isBump: true }
  );

  const roadStripeTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#484d57', '#3f444d', '#535964'], 204);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(10, 2, 12, 28);
      ctx.fillStyle = '#484d57';
      ctx.fillRect(13, 10, 4, 5);
      ctx.fillRect(16, 21, 3, 4);
    },
    { maxAniso }
  );

  const crosswalkTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#484d57', '#3f444d', '#535964'], 205);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(3, 2, 26, 10);
      ctx.fillRect(3, 20, 26, 10);
      ctx.fillStyle = '#484d57';
      ctx.fillRect(9, 5, 4, 3);
      ctx.fillRect(20, 23, 4, 3);
    },
    { maxAniso }
  );

  const sidewalkTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#535963', '#494e57', '#5d636e', '#3e434c'], 210);
      ctx.fillStyle = '#242830';
      ctx.fillRect(0, 0, 32, 1);
      ctx.fillRect(0, 16, 32, 1);
      ctx.fillRect(0, 0, 1, 32);
      ctx.fillRect(16, 0, 1, 32);
      ctx.fillStyle = '#6c727d';
      ctx.fillRect(1, 1, 31, 1);
      ctx.fillRect(1, 17, 31, 1);
      ctx.fillStyle = '#486927';
      ctx.fillRect(0, 15, 3, 2);
      ctx.fillRect(15, 30, 3, 2);
    },
    { maxAniso }
  );

  const sidewalkBumpTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      fillHeightPixels(ctx, 32, 32, 185, 22, 211);
      ctx.fillStyle = 'rgb(38,38,38)';
      ctx.fillRect(0, 0, 32, 1);
      ctx.fillRect(0, 16, 32, 1);
      ctx.fillRect(0, 0, 1, 32);
      ctx.fillRect(16, 0, 1, 32);
    },
    { maxAniso, isBump: true }
  );

  const curbTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#626873', '#565c66', '#6e7480'], 214);
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(0, 0, 1, 32);
      ctx.fillRect(16, 0, 1, 32);
      ctx.fillStyle = '#b58a24';
      ctx.fillRect(0, 1, 32, 4);
    },
    { maxAniso }
  );

  const nycSidewalkTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#6f7580', '#646a75', '#787e8a', '#5a606b'], 218);
      ctx.fillStyle = '#333842';
      ctx.fillRect(0, 0, 32, 1);
      ctx.fillRect(0, 16, 32, 1);
      ctx.fillRect(0, 0, 1, 32);
      ctx.fillRect(16, 0, 1, 32);
      ctx.fillStyle = '#8b929e';
      ctx.fillRect(1, 1, 14, 1);
      ctx.fillRect(17, 17, 14, 1);
      // Manhattan sidewalk grate accent
      ctx.fillStyle = '#242933';
      ctx.fillRect(20, 4, 9, 8);
      ctx.fillStyle = '#4c5463';
      for (let gx = 21; gx <= 27; gx += 2) ctx.fillRect(gx, 5, 1, 6);
    },
    { maxAniso }
  );

  const plazaMarbleTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let y = 0; y < 32; y += 8) {
        for (let x = 0; x < 32; x += 8) {
          ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#9aa0a8' : '#747a82';
          ctx.fillRect(x, y, 8, 8);
        }
      }
      ctx.fillStyle = '#535861';
      for (let p = 0; p < 32; p += 8) {
        ctx.fillRect(0, p, 32, 1);
        ctx.fillRect(p, 0, 1, 32);
      }
      ctx.fillStyle = '#47662a';
      ctx.fillRect(7, 15, 2, 2);
      ctx.fillRect(23, 23, 2, 2);
    },
    { maxAniso }
  );

  // ==================== VOXEL MASONRY, STUCCO & WOOD ====================
  const brickPair = makeVoxelMasonry(32, 4, 2, '#4d4842', ['#7d3a2d', '#6b3125', '#8c4234', '#5c281e'], 301, 4);
  const darkBrickPair = makeVoxelMasonry(32, 4, 2, '#3b3732', ['#612e25', '#52251d', '#6e362b'], 302, 5);
  const terracottaPair = makeVoxelMasonry(32, 4, 2, '#6e6356', ['#a35938', '#914c2e', '#b06340', '#804126'], 303, 3);
  const brickCreamPair = makeVoxelMasonry(32, 4, 2, '#6e685e', ['#b8aa8f', '#a6987e', '#c4b69b', '#94876f'], 308, 2);
  const brownstonePair = makeVoxelMasonry(32, 4, 2, '#3d2a22', ['#6b3e2e', '#5c3325', '#784735', '#4f2b1f'], 309, 2);
  const limestonePair = makeVoxelMasonry(32, 4, 2, '#8b867d', ['#c9c2b2', '#bab3a3', '#d4cdbd', '#ada696'], 310, 1);
  const mossyStonePair = makeVoxelMasonry(32, 4, 2, '#22252b', ['#5c616b', '#4d525c', '#686e78', '#434750'], 304, 15);
  const cobblePair = makeVoxelMasonry(32, 4, 4, '#202329', ['#555a63', '#484d55', '#616770', '#3d414a'], 305, 10);

  const nycGlassFacadeTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#19222e';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#2d4b63';
      ctx.fillRect(2, 2, 13, 28);
      ctx.fillRect(17, 2, 13, 28);
      ctx.fillStyle = '#487699';
      ctx.fillRect(3, 4, 11, 5);
      ctx.fillRect(18, 4, 11, 5);
      ctx.fillStyle = '#7bb4db';
      ctx.fillRect(4, 5, 4, 2);
      ctx.fillRect(19, 5, 4, 2);
      ctx.fillStyle = '#243a4d';
      ctx.fillRect(2, 18, 28, 2);
    },
    { maxAniso }
  );

  const billboardNeonTex = createVoxelTexture(
    64,
    32,
    (ctx) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 64, 32);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, 60, 28);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(5, 5, 54, 10);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MIDTOWN NY', 32, 13);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 7px monospace';
      ctx.fillText('METRO · ZONA 01', 32, 25);
    },
    { maxAniso }
  );

  const stoneTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#5b6069', '#4f545c', '#666b75', '#42464d'], 306);
      ctx.fillStyle = '#446326';
      ctx.fillRect(2, 26, 7, 4);
      ctx.fillRect(20, 24, 8, 5);
    },
    { maxAniso }
  );
  const stoneBump = createVoxelTexture(32, 32, (ctx) => fillHeightPixels(ctx, 32, 32, 145, 55, 307), {
    maxAniso,
    isBump: true,
  });

  const stuccoBeigePair = makeVoxelStucco('#b5a384', 320, false, true);
  const stuccoSagePair = makeVoxelStucco('#6f8a6d', 321, false, true);
  const stuccoBluePair = makeVoxelStucco('#5b738c', 322, false, true);
  const whiteConcretePair = makeVoxelStucco('#8c9199', 323, true, true);
  const beigeConcretePair = makeVoxelStucco('#998e7a', 324, true, true);
  const grimeConcretePair = makeVoxelStucco('#585e66', 325, true, true);
  const officePanelPair = makeVoxelStucco('#636e7d', 326, true, false);
  const blueWallPair = makeVoxelStucco('#1e3866', 327, false, true);

  const woodPair = makeVoxelWood('#9a7547', '#593f21', 4, 340);
  const woodSidingPair = makeVoxelWood('#87968e', '#515e57', 8, 343);
  const darkWoodPair = makeVoxelWood('#63462a', '#362312', 4, 341);
  const parquetPair = makeVoxelWood('#b38856', '#6e4c29', 8, 342);

  const tileFloorTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let y = 0; y < 32; y += 8) {
        for (let x = 0; x < 32; x += 8) {
          ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#b8bec7' : '#858c96';
          ctx.fillRect(x, y, 8, 8);
        }
      }
      ctx.fillStyle = '#5a6069';
      for (let p = 0; p < 32; p += 8) {
        ctx.fillRect(0, p, 32, 1);
        ctx.fillRect(p, 0, 1, 32);
      }
    },
    { maxAniso }
  );

  const tileFloorBump = createVoxelTexture(
    32,
    32,
    (ctx) => {
      fillHeightPixels(ctx, 32, 32, 200, 10, 345);
      ctx.fillStyle = 'rgb(60,60,60)';
      for (let p = 0; p < 32; p += 8) {
        ctx.fillRect(0, p, 32, 1);
        ctx.fillRect(p, 0, 1, 32);
      }
    },
    { maxAniso, isBump: true }
  );

  const kitchenTileTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let y = 0; y < 32; y += 8) {
        for (let x = 0; x < 32; x += 8) {
          ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#e2e8f0' : '#4d8a8a';
          ctx.fillRect(x, y, 8, 8);
        }
      }
    },
    { maxAniso }
  );

  const boardedWoodTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#181b21';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#876338';
      ctx.fillRect(0, 4, 32, 9);
      ctx.fillRect(0, 18, 32, 9);
      ctx.fillStyle = '#5e4323';
      ctx.fillRect(0, 11, 32, 2);
      ctx.fillRect(0, 25, 32, 2);
    },
    { maxAniso }
  );

  // ==================== ROOFS & WINDOWS ====================
  function makeVoxelRoof(palette: string[], lineHex: string, seed: number) {
    const map = createVoxelTexture(
      32,
      32,
      (ctx) => {
        noisePixel(ctx, 32, 32, palette, seed);
        ctx.fillStyle = lineHex;
        for (let y = 0; y < 32; y += 4) ctx.fillRect(0, y, 32, 1);
      },
      { maxAniso }
    );
    const bump = createVoxelTexture(
      32,
      32,
      (ctx) => {
        fillHeightPixels(ctx, 32, 32, 180, 20, seed + 12);
        ctx.fillStyle = 'rgb(55,55,55)';
        for (let y = 0; y < 32; y += 4) ctx.fillRect(0, y, 32, 1);
      },
      { maxAniso, isBump: true }
    );
    return { map, bump };
  }

  const roofPair = makeVoxelRoof(['#7d392a', '#692f22', '#8f4332'], '#4a1e14', 401);
  const slateRoofPair = makeVoxelRoof(['#3c4859', '#2e3847', '#4a586b'], '#1b222b', 402);

  const windowTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#4d3623';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#4e7387';
      ctx.fillRect(3, 3, 26, 26);
      ctx.fillStyle = '#253945';
      ctx.fillRect(6, 6, 20, 20);
      ctx.fillStyle = '#89bdd6';
      ctx.fillRect(6, 6, 7, 4);
      ctx.fillStyle = '#4d3623';
      ctx.fillRect(15, 3, 2, 26);
      ctx.fillRect(3, 15, 26, 2);
    },
    { maxAniso }
  );

  const windowBump = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = 'rgb(225,225,225)';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = 'rgb(80,80,80)';
      ctx.fillRect(3, 3, 26, 26);
      ctx.fillStyle = 'rgb(200,200,200)';
      ctx.fillRect(15, 3, 2, 26);
      ctx.fillRect(3, 15, 26, 2);
    },
    { maxAniso, isBump: true }
  );

  const brokenWindowTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#3d3735';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#141920';
      ctx.fillRect(3, 3, 26, 26);
      ctx.fillStyle = '#6c8d9e';
      ctx.fillRect(3, 3, 8, 6);
      ctx.fillRect(21, 21, 8, 8);
      ctx.fillStyle = '#855f35';
      ctx.fillRect(3, 13, 26, 6);
    },
    { maxAniso }
  );

  const modernGlassTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, 0, 32, 32);
      ctx.fillStyle = '#335269';
      ctx.fillRect(2, 2, 28, 28);
      ctx.fillStyle = '#476d87';
      ctx.fillRect(3, 3, 26, 2);
      ctx.fillStyle = '#8cc2de';
      ctx.fillRect(4, 5, 5, 2);
      ctx.fillRect(4, 7, 2, 3);
      ctx.fillStyle = '#253c4d';
      ctx.fillRect(3, 27, 26, 2);
    },
    { maxAniso }
  );

  // ==================== NATURE, CROSSED GRASS TUFTS & VINES ====================
  const logPair = {
    map: createVoxelTexture(
      32,
      32,
      (ctx) => {
        const rng = createRng(450);
        fillVoxelNoise(ctx, 32, 32, '#5c4329', 14, 450);
        for (let c = 0; c < 32; c += 4) {
          ctx.fillStyle = c % 8 === 0 ? '#3a2817' : '#4a341f';
          ctx.fillRect(c, 0, 1, 32);
          ctx.fillStyle = '#705234';
          ctx.fillRect(c + 1, Math.floor(rng() * 12), 1, 14 + Math.floor(rng() * 10));
        }
      },
      { maxAniso }
    ),
    bump: createVoxelTexture(
      32,
      32,
      (ctx) => {
        fillHeightPixels(ctx, 32, 32, 165, 28, 451);
        ctx.fillStyle = 'rgb(45,45,45)';
        for (let c = 0; c < 32; c += 4) ctx.fillRect(c, 0, 1, 32);
      },
      { maxAniso, isBump: true }
    ),
  };

  const sequoiaBarkPair = {
    map: createVoxelTexture(
      32,
      32,
      (ctx) => {
        const rng = createRng(449);
        fillVoxelNoise(ctx, 32, 32, '#6d2d1d', 15, 449);
        for (let c = 0; c < 32; c += 3) {
          ctx.fillStyle = c % 6 === 0 ? '#471a10' : '#592316';
          ctx.fillRect(c, 0, 1, 32);
          ctx.fillStyle = '#8b3e28';
          ctx.fillRect(c + 1, Math.floor(rng() * 10), 1, 16 + Math.floor(rng() * 12));
        }
      },
      { maxAniso }
    ),
    bump: createVoxelTexture(
      32,
      32,
      (ctx) => {
        fillHeightPixels(ctx, 32, 32, 168, 34, 448);
        ctx.fillStyle = 'rgb(34,34,34)';
        for (let c = 0; c < 32; c += 3) ctx.fillRect(c, 0, 1, 32);
      },
      { maxAniso, isBump: true }
    ),
  };

  const leavesTex = createVoxelTexture(
    32,
    32,
    (ctx) => noisePixel(ctx, 32, 32, ['#4c8a2f', '#3d7324', '#5ca13a', '#6b8733', '#35661f'], 451),
    { maxAniso }
  );
  const leavesBump = createVoxelTexture(32, 32, (ctx) => fillHeightPixels(ctx, 32, 32, 145, 65, 452), {
    maxAniso,
    isBump: true,
  });

  const pineLeavesTex = createVoxelTexture(
    32,
    32,
    (ctx) => noisePixel(ctx, 32, 32, ['#2d633a', '#234f2d', '#387848', '#1e4226'], 453),
    { maxAniso }
  );

  const sequoiaLeavesTex = createVoxelTexture(
    32,
    32,
    (ctx) => noisePixel(ctx, 32, 32, ['#1e5229', '#163e1f', '#286834', '#2e753b', '#1b4724'], 4531),
    { maxAniso }
  );

  const flowerGrassTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#4d8c30', '#3f7526', '#5ea33b'], 454);
      const flowers = ['#facc15', '#f87171', '#f472b6', '#fef08a'];
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = flowers[i % flowers.length];
        ctx.fillRect((i * 7 + 3) % 29, (i * 11 + 2) % 29, 2, 2);
      }
    },
    { maxAniso }
  );

  const mossTex = createVoxelTexture(
    32,
    32,
    (ctx) => noisePixel(ctx, 32, 32, ['#5b8738', '#4d752e', '#6c9943', '#7d9445'], 455),
    { maxAniso }
  );

  const riverBedTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(457);
      noisePixel(ctx, 32, 32, ['#394240', '#2d3533', '#464f4b', '#323a37'], 457);
      for (let i = 0; i < 28; i++) {
        const px = Math.floor(rng() * 28);
        const py = Math.floor(rng() * 28);
        ctx.fillStyle = i % 3 === 0 ? '#5c6662' : i % 2 === 0 ? '#4d544f' : '#262d2b';
        ctx.fillRect(px, py, 3, 2);
      }
    },
    { maxAniso }
  );

  const forestDirtTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(458);
      noisePixel(ctx, 32, 32, ['#4f3a26', '#42301f', '#5c452d', '#493725'], 458);
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#435e28' : '#3a2818';
        ctx.fillRect(Math.floor(rng() * 30), Math.floor(rng() * 30), 2, 2);
      }
    },
    { maxAniso }
  );

  const creekWaterTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(462);
      noisePixel(ctx, 32, 32, ['#1e6e82', '#268096', '#185b6e', '#2c8ea6'], 462);
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#7dd3fc' : '#38bdf8';
        ctx.fillRect(Math.floor(rng() * 26), Math.floor(rng() * 30), 5 + Math.floor(rng() * 4), 1);
      }
    },
    { repeatX: 2, repeatY: 2, maxAniso }
  );

  const vineTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(456);
      ctx.clearRect(0, 0, 32, 32);
      for (let x = 2; x < 32; x += 5) {
        let vx = x;
        const len = 18 + Math.floor(rng() * 14);
        for (let y = 0; y < len; y++) {
          ctx.fillStyle = y % 2 === 0 ? '#45732a' : '#5a9438';
          ctx.fillRect(vx, y, 2, 1);
          if (rng() > 0.42) {
            ctx.fillStyle = '#6da845';
            ctx.fillRect(vx + (rng() > 0.5 ? 2 : -2), y, 2, 2);
          }
          if (rng() > 0.72) vx += rng() > 0.5 ? 1 : -1;
        }
      }
    },
    { maxAniso }
  );

  // Dense alpha-tested crossed tall grass blades matching the reference screenshot
  const weedTuftTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(459);
      ctx.clearRect(0, 0, 32, 32);
      const blades = [2, 4, 7, 10, 13, 15, 18, 21, 24, 27, 29];
      blades.forEach((bx, i) => {
        const h = 16 + Math.floor(rng() * 14);
        let x = bx;
        for (let y = 31; y >= 32 - h; y--) {
          const isTip = y <= 35 - h;
          ctx.fillStyle = isTip ? '#8eb848' : i % 2 === 0 ? '#5b8730' : '#436922';
          ctx.fillRect(x, y, y > 22 ? 2 : 1, 1);
          if (rng() > 0.72) x += i % 2 === 0 ? 1 : -1;
        }
      });
    },
    { maxAniso }
  );

  // Dense wild forest tall grass reaching full height with richer meadow & reed hues
  const tallGrassTuftTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      const rng = createRng(463);
      ctx.clearRect(0, 0, 32, 32);
      const blades = [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 27, 29, 30];
      blades.forEach((bx, i) => {
        const h = 23 + Math.floor(rng() * 9);
        let x = bx;
        for (let y = 31; y >= 32 - h; y--) {
          const isTip = y <= 36 - h;
          ctx.fillStyle = isTip ? '#a3c94f' : i % 3 === 0 ? '#4e7d2a' : i % 2 === 0 ? '#3f6b22' : '#5e8c33';
          ctx.fillRect(Math.max(0, Math.min(31, x)), y, y > 18 ? 2 : 1, 1);
          if (rng() > 0.76) x += i % 2 === 0 ? 1 : -1;
        }
      });
    },
    { maxAniso }
  );

  const chainFenceTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.clearRect(0, 0, 32, 32);
      ctx.fillStyle = '#9ca3af';
      ctx.fillRect(0, 0, 32, 2);
      for (let y = 2; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          if ((x + y) % 6 === 0 || (x - y + 32) % 6 === 0) {
            ctx.fillStyle = (x + y) % 12 === 0 ? '#c4cbd4' : '#858d99';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    },
    { repeatX: 2, repeatY: 1, maxAniso }
  );

  const biohazardBannerTex = createVoxelTexture(
    32,
    48,
    (ctx, w, h) => {
      noisePixel(ctx, w, h, ['#991b1b', '#7f1d1d', '#b91c1c', '#691414'], 460);
      ctx.clearRect(0, h - 4, 4, 4);
      ctx.clearRect(10, h - 3, 5, 3);
      ctx.clearRect(22, h - 5, 4, 5);
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 2;
      const cx = w / 2;
      const cy = h * 0.44;
      ctx.beginPath();
      ctx.arc(cx, cy - 5, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 4.5, cy + 3, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 4.5, cy + 3, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
      ctx.strokeStyle = '#e7e5e4';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.stroke();
    },
    { maxAniso }
  );

  // ==================== RUSTED VEHICLES & METAL ====================
  const rustPair = makeVoxelVehicle('#663b29', 1.4, 501);
  const schoolBusPair = makeVoxelVehicle('#c2841d', 1.35, 502);
  const redCarPair = makeVoxelVehicle('#992d26', 1.15, 503);
  const policeCarPair = makeVoxelVehicle('#1a2029', 0.5, 504, '#b8c2cc');
  const silverCarPair = makeVoxelVehicle('#7d848f', 0.65, 505);
  const whiteVanPair = makeVoxelVehicle('#aeb4bd', 0.65, 506, '#871818');

  const corrugatedTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let x = 0; x < 32; x += 2) {
        ctx.fillStyle = x % 4 === 0 ? '#626870' : '#43484f';
        ctx.fillRect(x, 0, 2, 32);
      }
    },
    { maxAniso }
  );
  const corrugatedBump = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let x = 0; x < 32; x += 2) {
        ctx.fillStyle = x % 4 === 0 ? 'rgb(220,220,220)' : 'rgb(65,65,65)';
        ctx.fillRect(x, 0, 2, 32);
      }
    },
    { maxAniso, isBump: true }
  );

  // ==================== SIGNS & STREET PROPS ====================
  const awningRedTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let x = 0; x < 32; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? '#b91c1c' : '#e7e5e4';
        ctx.fillRect(x, 0, 8, 32);
      }
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(0, 28, 32, 4);
    },
    { maxAniso }
  );

  const barrierStripeTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const s = ((x + y) >> 3) % 2 === 0;
          ctx.fillStyle = s ? '#df5d28' : '#d1d5db';
          ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.fillStyle = '#5b6068';
      ctx.fillRect(0, 26, 32, 6);
    },
    { maxAniso }
  );

  const groceryShelfTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      ctx.fillStyle = '#323e4f';
      ctx.fillRect(0, 0, 32, 32);
      const colors = ['#b91c1c', '#ca8a04', '#15803d', '#2563eb'];
      [2, 12, 22].forEach((rowY) => {
        ctx.fillStyle = '#7b899c';
        ctx.fillRect(0, rowY + 6, 32, 2);
        for (let x = 2; x < 30; x += 5) {
          if ((x + rowY) % 3 !== 0) {
            ctx.fillStyle = colors[(x + rowY) % colors.length];
            ctx.fillRect(x, rowY, 4, 6);
          }
        }
      });
    },
    { maxAniso }
  );

  const crateTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#9e7745', '#876438'], 530);
      ctx.fillStyle = '#5c4223';
      ctx.fillRect(0, 0, 32, 4);
      ctx.fillRect(0, 28, 32, 4);
      ctx.fillRect(0, 0, 4, 32);
      ctx.fillRect(28, 0, 4, 32);
      for (let i = 4; i < 28; i++) ctx.fillRect(i, i, 3, 2);
    },
    { maxAniso }
  );

  const bookshelfTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#87643b', '#735430'], 531);
      ctx.fillStyle = '#291e14';
      ctx.fillRect(2, 4, 28, 10);
      ctx.fillRect(2, 18, 28, 10);
      const bc = ['#991b1b', '#1d4ed8', '#15803d', '#92400e'];
      for (let x = 4; x < 28; x += 3) {
        ctx.fillStyle = bc[(x * 3) % bc.length];
        ctx.fillRect(x, 6, 2, 8);
        ctx.fillStyle = bc[(x * 5 + 1) % bc.length];
        ctx.fillRect(x, 20, 2, 8);
      }
    },
    { maxAniso }
  );

  const highwaySignTex = createVoxelTexture(
    128,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#1f5935';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('Centro', 14, 22);
      ctx.fillText('Hospital', 14, 39);
      ctx.fillText('Abrigo', 14, 55);
      ctx.fillText('→', 100, 22);
      ctx.fillText('→', 100, 39);
      ctx.fillText('→', 100, 55);
    },
    { maxAniso, smooth: true }
  );

  const stopSignTex = createVoxelTexture(
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#454c57';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(7, 7, w - 14, h - 14);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.strokeRect(9, 9, w - 18, h - 18);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PARE', w / 2, 38);
    },
    { maxAniso, smooth: true }
  );

  const warningSignTex = createVoxelTexture(
    32,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#18181b';
      ctx.fillRect(14, 6, 4, 12);
      ctx.fillRect(14, 21, 4, 4);
    },
    { maxAniso }
  );

  const policeSignTex = createVoxelTexture(
    128,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#172554';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('POLÍCIA', w / 2, 27);
    },
    { maxAniso, smooth: true }
  );

  const marketSignTex = createVoxelTexture(
    128,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MERCADO', w / 2, 27);
    },
    { maxAniso, smooth: true }
  );

  const trafficLightTex = createVoxelTexture(
    16,
    32,
    (ctx) => {
      ctx.fillStyle = '#18202c';
      ctx.fillRect(0, 0, 16, 32);
      ctx.strokeStyle = '#293548';
      ctx.strokeRect(1, 1, 14, 30);
      // Unpowered dead traffic light lenses (no electricity)
      ctx.fillStyle = '#3f1d1d';
      ctx.fillRect(4, 3, 8, 7);
      ctx.fillStyle = '#423616';
      ctx.fillRect(4, 12, 8, 7);
      ctx.fillStyle = '#163322';
      ctx.fillRect(4, 21, 8, 7);
    },
    { maxAniso }
  );

  const manholeTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#484d57', '#3f444d'], 540);
      ctx.fillStyle = '#262a32';
      ctx.fillRect(6, 6, 20, 20);
      ctx.fillStyle = '#474e59';
      ctx.fillRect(8, 10, 16, 2);
      ctx.fillRect(8, 15, 16, 2);
      ctx.fillRect(8, 20, 16, 2);
      ctx.fillRect(14, 8, 4, 16);
    },
    { maxAniso }
  );

  const trashBinTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#3a5e44', '#2e4c36', '#457051'], 541);
      ctx.fillStyle = '#1f3324';
      ctx.fillRect(0, 0, 32, 6);
      ctx.fillStyle = '#5c7864';
      for (let x = 4; x < 30; x += 6) ctx.fillRect(x, 8, 2, 20);
    },
    { maxAniso }
  );

  const dumpsterGreenTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#2c5938', '#23472d', '#376e45'], 542);
      ctx.fillStyle = '#1b2026';
      ctx.fillRect(0, 0, 32, 6);
      ctx.fillStyle = '#6e4526';
      ctx.fillRect(2, 22, 10, 8);
      ctx.fillRect(20, 16, 8, 6);
    },
    { maxAniso }
  );

  const gasSignTex = createVoxelTexture(
    128,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h - 6, w, 6);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('POSTO 24H', w / 2, 24);
    },
    { maxAniso, smooth: true }
  );

  const metroSignTex = createVoxelTexture(
    128,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(10, 9, 22, 22);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('M', 21, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText('METRÔ', 78, 26);
    },
    { maxAniso, smooth: true }
  );

  const busSignTex = createVoxelTexture(
    64,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ÔNIBUS', w / 2, 25);
    },
    { maxAniso, smooth: true }
  );

  const newsstandSignTex = createVoxelTexture(
    128,
    40,
    (ctx, w, h) => {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('JORNAIS', w / 2, 26);
    },
    { maxAniso, smooth: true }
  );

  const oliveCanvasTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#4e5d38', '#42502f', '#5a6b41', '#3b472a'], 560);
      ctx.fillStyle = '#2d3620';
      ctx.fillRect(0, 15, 32, 1);
      ctx.fillRect(15, 0, 1, 32);
    },
    { maxAniso }
  );

  const sandbagTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#a3906b', '#94815e', '#b09d78'], 561);
    },
    { maxAniso }
  );

  const trafficConeTex = createVoxelTexture(
    16,
    16,
    (ctx) => {
      noisePixel(ctx, 16, 16, ['#ea580c', '#f97316', '#c2410c'], 562);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 5, 16, 4);
    },
    { maxAniso }
  );

  const grassTopBlockTex = createVoxelTexture(
    32,
    32,
    (ctx) => noisePixel(ctx, 32, 32, ['#5e8f38', '#6ca144', '#79ab4d'], 565),
    { maxAniso }
  );

  const explosiveBarrelTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#b91c1c', '#991b1b', '#dc2626'], 570);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 11, 32, 8);
      ctx.fillStyle = '#1f2937';
      for (let x = 2; x < 30; x += 6) {
        ctx.fillRect(x, 12, 3, 6);
      }
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(0, 0, 32, 2);
      ctx.fillRect(0, 30, 32, 2);
    },
    { maxAniso }
  );

  const steelSafeTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#334155', '#3f4d61', '#273242'], 572);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, 28, 28);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(19, 13, 6, 6);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(21, 15, 2, 2);
    },
    { maxAniso }
  );

  const quarantineFabricTex = createVoxelTexture(
    32,
    32,
    (ctx) => {
      noisePixel(ctx, 32, 32, ['#ca8a04', '#b47805', '#d49a1a'], 575);
      ctx.fillStyle = '#18181b';
      for (let x = 0; x < 32; x += 8) {
        ctx.fillRect(x, 26, 4, 4);
      }
    },
    { maxAniso }
  );

  const makeGraffitiTex = (bgText: string, subText: string, accent: string): THREE.CanvasTexture =>
    createVoxelTexture(
      128,
      64,
      (ctx) => {
        ctx.clearRect(0, 0, 128, 64);
        ctx.fillStyle = 'rgba(15, 18, 22, 0.58)';
        ctx.fillRect(6, 10, 116, 44);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.strokeRect(8, 12, 112, 40);
        ctx.fillStyle = accent;
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(bgText, 64, 31);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(subText, 64, 46);
      },
      { maxAniso }
    );

  const graffitiDangerTex = makeGraffitiTex('PERIGO!', 'INFECTADOS ADIANTE', '#ef4444');
  const graffitiShelterTex = makeGraffitiTex('ABRIGO', 'FOGUEIRA & AGUA', '#f59e0b');
  const graffitiArmoryTex = makeGraffitiTex('ARSENAL', 'CHAVE REQUERIDA', '#38bdf8');
  const graffitiMetroTex = makeGraffitiTex('METRO ->', 'ESCURO · LANTERNA', '#a3e635');

  // Vertex colors enabled on batched world geometry for instant zero-cost contact AO!
  const materials: MaterialBank = {
    grassGround: new THREE.MeshLambertMaterial({ map: grassTopTex, vertexColors: true }),
    forestGround: new THREE.MeshLambertMaterial({ map: forestGroundTex, vertexColors: true }),
    alpineRockGround: new THREE.MeshLambertMaterial({ map: alpineRockGroundTex, vertexColors: true }),
    autumnForestGround: new THREE.MeshLambertMaterial({ map: autumnForestGroundTex, vertexColors: true }),
    ashForestGround: new THREE.MeshLambertMaterial({ map: ashForestGroundTex, vertexColors: true }),
    meadowGrass: new THREE.MeshLambertMaterial({ map: meadowGrassTex, vertexColors: true }),
    grassBlock: [
      new THREE.MeshLambertMaterial({ map: grassSideTex }),
      new THREE.MeshLambertMaterial({ map: grassSideTex }),
      new THREE.MeshLambertMaterial({ map: grassTopBlockTex }),
      new THREE.MeshLambertMaterial({ map: dirtTex }),
      new THREE.MeshLambertMaterial({ map: grassSideTex }),
      new THREE.MeshLambertMaterial({ map: grassSideTex }),
    ],
    dirt: new THREE.MeshLambertMaterial({ map: dirtTex, vertexColors: true }),
    stone: new THREE.MeshLambertMaterial({ map: stoneTex, vertexColors: true }),
    mossyStoneBrick: new THREE.MeshLambertMaterial({ map: mossyStonePair.map, vertexColors: true }),
    asphalt: new THREE.MeshLambertMaterial({ map: asphaltTex, vertexColors: true }),
    roadStripe: new THREE.MeshLambertMaterial({
      map: roadStripeTex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    crosswalk: new THREE.MeshLambertMaterial({
      map: crosswalkTex,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexColors: true,
    }),
    sidewalk: new THREE.MeshLambertMaterial({ map: sidewalkTex, vertexColors: true }),
    nycSidewalk: new THREE.MeshLambertMaterial({ map: nycSidewalkTex, vertexColors: true }),
    plazaMarble: new THREE.MeshLambertMaterial({ map: plazaMarbleTex, vertexColors: true }),
    curb: new THREE.MeshLambertMaterial({ map: curbTex, vertexColors: true }),
    tileFloor: new THREE.MeshLambertMaterial({ map: tileFloorTex, vertexColors: true }),
    parquetFloor: new THREE.MeshLambertMaterial({ map: parquetPair.map, vertexColors: true }),
    kitchenTile: new THREE.MeshLambertMaterial({ map: kitchenTileTex, vertexColors: true }),
    brick: new THREE.MeshLambertMaterial({ map: brickPair.map, vertexColors: true }),
    darkBrick: new THREE.MeshLambertMaterial({ map: darkBrickPair.map, vertexColors: true }),
    terracottaBrick: new THREE.MeshLambertMaterial({ map: terracottaPair.map, vertexColors: true }),
    brickCream: new THREE.MeshLambertMaterial({ map: brickCreamPair.map, vertexColors: true }),
    brownstoneBrick: new THREE.MeshLambertMaterial({ map: brownstonePair.map, vertexColors: true }),
    limestoneBlock: new THREE.MeshLambertMaterial({ map: limestonePair.map, vertexColors: true }),
    nycGlassFacade: new THREE.MeshLambertMaterial({ map: nycGlassFacadeTex, vertexColors: true }),
    billboardNeon: new THREE.MeshLambertMaterial({ map: billboardNeonTex, vertexColors: true }),
    stuccoBeige: new THREE.MeshLambertMaterial({ map: stuccoBeigePair.map, vertexColors: true }),
    stuccoSage: new THREE.MeshLambertMaterial({ map: stuccoSagePair.map, vertexColors: true }),
    stuccoBlue: new THREE.MeshLambertMaterial({ map: stuccoBluePair.map, vertexColors: true }),
    woodSiding: new THREE.MeshLambertMaterial({ map: woodSidingPair.map, vertexColors: true }),
    officePanel: new THREE.MeshLambertMaterial({ map: officePanelPair.map, vertexColors: true }),
    awningRed: new THREE.MeshLambertMaterial({ map: awningRedTex, vertexColors: true }),
    wood: new THREE.MeshLambertMaterial({ map: woodPair.map, vertexColors: true }),
    darkWood: new THREE.MeshLambertMaterial({ map: darkWoodPair.map, vertexColors: true }),
    boardedWood: new THREE.MeshLambertMaterial({ map: boardedWoodTex, vertexColors: true }),
    whiteConcrete: new THREE.MeshLambertMaterial({ map: whiteConcretePair.map, vertexColors: true }),
    beigeConcrete: new THREE.MeshLambertMaterial({ map: beigeConcretePair.map, vertexColors: true }),
    grimeConcrete: new THREE.MeshLambertMaterial({ map: grimeConcretePair.map, vertexColors: true }),
    blueWall: new THREE.MeshLambertMaterial({ map: blueWallPair.map, vertexColors: true }),
    barrierStripe: new THREE.MeshLambertMaterial({ map: barrierStripeTex, vertexColors: true }),
    cobble: new THREE.MeshLambertMaterial({ map: cobblePair.map, vertexColors: true }),
    roof: new THREE.MeshLambertMaterial({ map: roofPair.map, vertexColors: true }),
    slateRoof: new THREE.MeshLambertMaterial({ map: slateRoofPair.map, vertexColors: true }),
    window: new THREE.MeshLambertMaterial({ map: windowTex, vertexColors: true }),
    brokenWindow: new THREE.MeshLambertMaterial({ map: brokenWindowTex, vertexColors: true }),
    modernGlass: new THREE.MeshLambertMaterial({ map: modernGlassTex, vertexColors: true }),
    groceryShelf: new THREE.MeshLambertMaterial({ map: groceryShelfTex, vertexColors: true }),
    log: new THREE.MeshLambertMaterial({ map: logPair.map, vertexColors: true }),
    sequoiaBark: new THREE.MeshLambertMaterial({ map: sequoiaBarkPair.map, vertexColors: true }),
    leaves: new THREE.MeshLambertMaterial({ map: leavesTex, vertexColors: true }),
    pineLeaves: new THREE.MeshLambertMaterial({ map: pineLeavesTex, vertexColors: true }),
    sequoiaLeaves: new THREE.MeshLambertMaterial({ map: sequoiaLeavesTex, vertexColors: true }),
    flowerGrass: new THREE.MeshLambertMaterial({ map: flowerGrassTex, vertexColors: true }),
    moss: new THREE.MeshLambertMaterial({ map: mossTex, vertexColors: true }),
    riverBed: new THREE.MeshLambertMaterial({ map: riverBedTex, vertexColors: true }),
    forestDirt: new THREE.MeshLambertMaterial({ map: forestDirtTex, vertexColors: true }),
    creekWater: new THREE.MeshLambertMaterial({
      map: creekWaterTex,
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
    vine: new THREE.MeshLambertMaterial({
      map: vineTex,
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    weedTuft: new THREE.MeshLambertMaterial({
      map: weedTuftTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    }),
    tallGrassTuft: new THREE.MeshLambertMaterial({
      map: tallGrassTuftTex,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
    }),
    chainFence: new THREE.MeshLambertMaterial({
      map: chainFenceTex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      vertexColors: true,
    }),
    biohazardBanner: new THREE.MeshLambertMaterial({
      map: biohazardBannerTex,
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    highwaySign: new THREE.MeshLambertMaterial({
      map: highwaySignTex,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    stopSign: new THREE.MeshLambertMaterial({ map: stopSignTex, side: THREE.DoubleSide, vertexColors: true }),
    warningSign: new THREE.MeshLambertMaterial({ map: warningSignTex, side: THREE.DoubleSide, vertexColors: true }),
    policeSign: new THREE.MeshLambertMaterial({ map: policeSignTex, emissive: 0x000000, emissiveIntensity: 0, vertexColors: true }),
    marketSign: new THREE.MeshLambertMaterial({ map: marketSignTex, emissive: 0x000000, emissiveIntensity: 0, vertexColors: true }),
    trafficLight: new THREE.MeshLambertMaterial({ map: trafficLightTex, emissive: 0x000000, emissiveIntensity: 0, vertexColors: true }),
    manhole: new THREE.MeshLambertMaterial({
      map: manholeTex,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexColors: true,
    }),
    trashBin: new THREE.MeshLambertMaterial({ map: trashBinTex, vertexColors: true }),
    dumpsterGreen: new THREE.MeshLambertMaterial({ map: dumpsterGreenTex, vertexColors: true }),
    rust: new THREE.MeshLambertMaterial({ map: rustPair.map, vertexColors: true }),
    schoolBusRust: new THREE.MeshLambertMaterial({ map: schoolBusPair.map, vertexColors: true }),
    rustedRedCar: new THREE.MeshLambertMaterial({ map: redCarPair.map, vertexColors: true }),
    policeCar: new THREE.MeshLambertMaterial({ map: policeCarPair.map, vertexColors: true }),
    silverCar: new THREE.MeshLambertMaterial({ map: silverCarPair.map, vertexColors: true }),
    whiteVan: new THREE.MeshLambertMaterial({ map: whiteVanPair.map, vertexColors: true }),
    corrugatedMetal: new THREE.MeshLambertMaterial({ map: corrugatedTex, vertexColors: true }),
    ruin: new THREE.MeshLambertMaterial({ map: mossyStonePair.map, color: 0xb8b3aa, vertexColors: true }),
    crate: new THREE.MeshLambertMaterial({ map: crateTex, vertexColors: true }),
    bookshelf: new THREE.MeshLambertMaterial({ map: bookshelfTex, vertexColors: true }),
    metal: new THREE.MeshLambertMaterial({ color: 0x454c57, vertexColors: true }),
    redMetal: new THREE.MeshLambertMaterial({ color: 0xb5342c, vertexColors: true }),
    blueMetal: new THREE.MeshLambertMaterial({ color: 0x2f538a, vertexColors: true }),
    yellowMetal: new THREE.MeshLambertMaterial({ color: 0xb89328, vertexColors: true }),
    militaryGreen: new THREE.MeshLambertMaterial({ color: 0x4b5e36, vertexColors: true }),
    water: new THREE.MeshLambertMaterial({ color: 0x284e5c, emissive: 0x000000, emissiveIntensity: 0, vertexColors: true }),
    bedRed: new THREE.MeshLambertMaterial({ color: 0x8f2929, vertexColors: true }),
    sofaBlue: new THREE.MeshLambertMaterial({ color: 0x2d4870, vertexColors: true }),
    pillowWhite: new THREE.MeshLambertMaterial({ color: 0xd1cec5, vertexColors: true }),
    lampGlow: new THREE.MeshLambertMaterial({ color: 0x525866, emissive: 0x000000, emissiveIntensity: 0 }),
    neonSignGlow: new THREE.MeshLambertMaterial({ color: 0x2c4738, emissive: 0x000000, emissiveIntensity: 0 }),
    redNeonGlow: new THREE.MeshLambertMaterial({ color: 0x5c2626, emissive: 0x000000, emissiveIntensity: 0 }),
    headlightGlow: new THREE.MeshLambertMaterial({ color: 0x64748b, emissive: 0x000000, emissiveIntensity: 0 }),
    emberGlow: new THREE.MeshLambertMaterial({ color: 0xfb923c, emissive: 0xff6b1a, emissiveIntensity: 3.4 }),
    toxicGlow: new THREE.MeshLambertMaterial({ color: 0x84cc16, emissive: 0x65a30d, emissiveIntensity: 2.0 }),
    sandbag: new THREE.MeshLambertMaterial({ map: sandbagTex, vertexColors: true }),
    gasSign: new THREE.MeshLambertMaterial({ map: gasSignTex, emissive: 0x000000, emissiveIntensity: 0, vertexColors: true }),
    metroSign: new THREE.MeshLambertMaterial({ map: metroSignTex, emissive: 0x000000, emissiveIntensity: 0, vertexColors: true }),
    busSign: new THREE.MeshLambertMaterial({ map: busSignTex, side: THREE.DoubleSide, vertexColors: true }),
    newsstandSign: new THREE.MeshLambertMaterial({ map: newsstandSignTex, vertexColors: true }),
    oliveCanvas: new THREE.MeshLambertMaterial({ map: oliveCanvasTex, vertexColors: true }),
    trafficCone: new THREE.MeshLambertMaterial({ map: trafficConeTex, vertexColors: true }),
    explosiveBarrel: new THREE.MeshLambertMaterial({ map: explosiveBarrelTex }),
    steelSafe: new THREE.MeshLambertMaterial({ map: steelSafeTex, vertexColors: true }),
    quarantineFabric: new THREE.MeshLambertMaterial({ map: quarantineFabricTex, vertexColors: true }),
    graffitiDanger: new THREE.MeshLambertMaterial({
      map: graffitiDangerTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    graffitiShelter: new THREE.MeshLambertMaterial({
      map: graffitiShelterTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    graffitiArmory: new THREE.MeshLambertMaterial({
      map: graffitiArmoryTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    graffitiMetro: new THREE.MeshLambertMaterial({
      map: graffitiMetroTex,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      vertexColors: true,
    }),
    windUniforms,
  };

  function makeZombieFace(skinPalette: string[], eyeColorHex: string): THREE.CanvasTexture {
    return createVoxelTexture(
      16,
      16,
      (ctx) => {
        noisePixel(ctx, 16, 16, skinPalette, 610);
        ctx.fillStyle = eyeColorHex;
        ctx.fillRect(2, 6, 4, 2);
        ctx.fillRect(10, 6, 4, 2);
        ctx.fillStyle = '#1b2914';
        ctx.fillRect(6, 9, 4, 2);
        ctx.fillRect(4, 12, 8, 2);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(5, 13, 6, 3);
      },
      { maxAniso }
    );
  }

  function buildHeadMaterials(skinPalette: string[], faceTex: THREE.CanvasTexture, hatColor: number | null = null): THREE.MeshLambertMaterial[] {
    const skinMat = new THREE.MeshLambertMaterial({
      map: createVoxelTexture(16, 16, (c) => noisePixel(c, 16, 16, skinPalette, 611), { maxAniso }),
    });
    const topMat = hatColor ? new THREE.MeshLambertMaterial({ color: hatColor }) : skinMat;
    return [skinMat, skinMat, topMat, skinMat, new THREE.MeshLambertMaterial({ map: faceTex }), skinMat];
  }

  function makeOutfitMat(
    palette: string[],
    seed: number,
    overlay?: (ctx: CanvasRenderingContext2D) => void,
    _opts?: { roughness?: number; metalness?: number }
  ): THREE.MeshLambertMaterial {
    return new THREE.MeshLambertMaterial({
      map: createVoxelTexture(
        16,
        16,
        (ctx) => {
          noisePixel(ctx, 16, 16, palette, seed);
          if (overlay) overlay(ctx);
        },
        { maxAniso }
      ),
    });
  }

  const greenSkin = ['#588742', '#4c7538', '#66994d', '#416630'];
  const paleGreenSkin = ['#6d8c5a', '#5e784e', '#7b9c66', '#4d6340'];
  const feralSkin = ['#737867', '#65695b', '#827366'];
  const charredSkin = ['#574b47', '#473d39', '#665650'];
  const bruteSkin = ['#485e3d', '#3b4f32', '#526b46'];
  const toxicSkin = ['#548738', '#68a33b', '#47752e'];

  const greenSkinMat = makeOutfitMat(greenSkin, 620, undefined, { roughness: 0.82 });
  const paleSkinMat = makeOutfitMat(paleGreenSkin, 621, undefined, { roughness: 0.82 });
  const feralSkinMat = makeOutfitMat(feralSkin, 623, undefined, { roughness: 0.82 });
  const charredSkinMat = makeOutfitMat(charredSkin, 624, undefined, { roughness: 0.84 });
  const bruteSkinMat = makeOutfitMat(bruteSkin, 626, undefined, { roughness: 0.82 });
  const toxicSkinMat = makeOutfitMat(toxicSkin, 629, undefined, { roughness: 0.78 });

  const greenHead = buildHeadMaterials(greenSkin, makeZombieFace(greenSkin, '#1a2414'));
  const paleHead = buildHeadMaterials(paleGreenSkin, makeZombieFace(paleGreenSkin, '#1e293b'));
  const feralHead = buildHeadMaterials(feralSkin, makeZombieFace(feralSkin, '#dc2626'));
  const charredHead = buildHeadMaterials(charredSkin, makeZombieFace(charredSkin, '#f97316'));
  const bruteHead = buildHeadMaterials(bruteSkin, makeZombieFace(bruteSkin, '#f59e0b'), 0x334155);
  const toxicHead = buildHeadMaterials(toxicSkin, makeZombieFace(toxicSkin, '#a3e635'));

  const zombieAppearances: Record<'walker' | 'runner' | 'brute' | 'spitter', ZombieAppearance[]> = {
    walker: [
      // 1. Classic teal survivor shirt
      {
        headMats: greenHead,
        skinMat: greenSkinMat,
        shirtMat: makeOutfitMat(['#328fa3', '#29778a', '#3ca3ba'], 701, (c) => {
          c.fillStyle = '#538a3b';
          c.fillRect(3, 10, 4, 4);
        }),
        pantsMat: makeOutfitMat(['#463c8a', '#382f70'], 702),
        eyeColor: 0xef4444,
        hatType: 'none',
      },
      // 2. Hospital scrubs + medical mask
      {
        headMats: paleHead,
        skinMat: paleSkinMat,
        shirtMat: makeOutfitMat(['#0ea5a4', '#0d9488', '#14b8a6'], 703, (c) => {
          c.fillStyle = '#991b1b';
          c.fillRect(9, 4, 4, 5);
          c.fillStyle = '#e2e8f0';
          c.fillRect(2, 10, 4, 3);
        }),
        pantsMat: makeOutfitMat(['#0f766e', '#115e59'], 704),
        eyeColor: 0xfef08a,
        hatType: 'med_mask',
      },
      // 3. Police officer uniform + cap
      {
        headMats: greenHead,
        skinMat: greenSkinMat,
        shirtMat: makeOutfitMat(['#1e3a5f', '#172e4d', '#24456e'], 705, (c) => {
          c.fillStyle = '#facc15';
          c.fillRect(10, 4, 3, 3);
          c.fillStyle = '#0f172a';
          c.fillRect(0, 12, 16, 2);
        }),
        pantsMat: makeOutfitMat(['#172554', '#0f172a'], 706),
        eyeColor: 0xef4444,
        hatType: 'police_cap',
      },
      // 4. Red plaid flannel civilian
      {
        headMats: greenHead,
        skinMat: greenSkinMat,
        shirtMat: makeOutfitMat(['#991b1b', '#7f1d1d'], 707, (c) => {
          c.fillStyle = '#1f2937';
          c.fillRect(0, 4, 16, 2);
          c.fillRect(0, 10, 16, 2);
          c.fillRect(4, 0, 2, 16);
          c.fillRect(10, 0, 2, 16);
        }),
        pantsMat: makeOutfitMat(['#374151', '#1f2937'], 708),
        eyeColor: 0xef4444,
        hatType: 'none',
      },
      // 5. Construction hi-vis vest + yellow hardhat
      {
        headMats: paleHead,
        skinMat: paleSkinMat,
        shirtMat: makeOutfitMat(['#ea580c', '#c2410c', '#f97316'], 709, (c) => {
          c.fillStyle = '#eab308';
          c.fillRect(0, 6, 16, 2);
          c.fillRect(0, 11, 16, 2);
          c.fillStyle = '#334155';
          c.fillRect(6, 0, 4, 5);
        }),
        pantsMat: makeOutfitMat(['#334155', '#1e293b'], 710),
        eyeColor: 0xf97316,
        hatType: 'hardhat',
      },
      // 6. Tattered business suit & tie
      {
        headMats: paleHead,
        skinMat: paleSkinMat,
        shirtMat: makeOutfitMat(['#3f3f46', '#27272a', '#52525b'], 711, (c) => {
          c.fillStyle = '#e5e7eb';
          c.fillRect(6, 0, 4, 7);
          c.fillStyle = '#991b1b';
          c.fillRect(7, 2, 2, 9);
        }),
        pantsMat: makeOutfitMat(['#27272a', '#18181b'], 712),
        eyeColor: 0xef4444,
        hatType: 'none',
      },
    ],
    runner: [
      // 1. Bloodied crimson hoodie
      {
        headMats: feralHead,
        skinMat: feralSkinMat,
        shirtMat: makeOutfitMat(['#633636', '#4f2828'], 720, (c) => {
          c.fillStyle = '#991b1b';
          c.fillRect(4, 3, 8, 7);
        }),
        pantsMat: makeOutfitMat(['#332f2e', '#262322'], 721),
        eyeColor: 0xff2222,
        hatType: 'none',
      },
      // 2. Athletic track jacket
      {
        headMats: charredHead,
        skinMat: charredSkinMat,
        shirtMat: makeOutfitMat(['#1d4ed8', '#1e40af'], 722, (c) => {
          c.fillStyle = '#f8fafc';
          c.fillRect(1, 0, 2, 16);
          c.fillRect(13, 0, 2, 16);
          c.fillStyle = '#7f1d1d';
          c.fillRect(5, 6, 5, 5);
        }),
        pantsMat: makeOutfitMat(['#0f172a', '#1e293b'], 723),
        eyeColor: 0xff3b30,
        hatType: 'none',
      },
      // 3. Torn hazmat jumpsuit
      {
        headMats: feralHead,
        skinMat: feralSkinMat,
        shirtMat: makeOutfitMat(['#ca8a04', '#a16207'], 724, (c) => {
          c.fillStyle = '#1c1917';
          c.fillRect(2, 5, 5, 4);
          c.fillStyle = '#7f1d1d';
          c.fillRect(8, 8, 6, 5);
        }),
        pantsMat: makeOutfitMat(['#a16207', '#854d0e'], 725),
        eyeColor: 0xfef08a,
        hatType: 'med_mask',
      },
    ],
    brute: [
      // 1. Tactical SWAT riot armor
      {
        headMats: bruteHead,
        skinMat: bruteSkinMat,
        shirtMat: makeOutfitMat(
          ['#283548', '#1e293b', '#3b4a61'],
          730,
          (c) => {
            c.fillStyle = '#eab308';
            c.fillRect(2, 2, 12, 2);
          },
          { roughness: 0.6, metalness: 0.25 }
        ),
        pantsMat: makeOutfitMat(['#273245', '#1b2433'], 731, undefined, { roughness: 0.82 }),
        eyeColor: 0xf59e0b,
        hatType: 'riot_helmet',
      },
      // 2. Heavy construction foreman
      {
        headMats: bruteHead,
        skinMat: bruteSkinMat,
        shirtMat: makeOutfitMat(['#78350f', '#451a03'], 732, (c) => {
          c.fillStyle = '#facc15';
          c.fillRect(0, 4, 16, 3);
          c.fillRect(0, 10, 16, 3);
        }),
        pantsMat: makeOutfitMat(['#292524', '#1c1917'], 733),
        eyeColor: 0xf59e0b,
        hatType: 'hardhat',
      },
      // 3. Military camo juggernaut
      {
        headMats: bruteHead,
        skinMat: bruteSkinMat,
        shirtMat: makeOutfitMat(['#3f4f2f', '#2f3d23', '#52633e'], 734, (c) => {
          c.fillStyle = '#1c1917';
          c.fillRect(3, 4, 10, 8);
        }),
        pantsMat: makeOutfitMat(['#364229', '#252e1c'], 735),
        eyeColor: 0xfbbf24,
        hatType: 'riot_helmet',
      },
    ],
    spitter: [
      // 1. Toxic lab researcher
      {
        headMats: toxicHead,
        skinMat: toxicSkinMat,
        shirtMat: makeOutfitMat(['#4e5e36', '#3d4a29'], 740, (c) => {
          c.fillStyle = '#84cc16';
          c.fillRect(3, 4, 4, 4);
          c.fillRect(9, 8, 4, 5);
        }),
        pantsMat: makeOutfitMat(['#3a402f', '#2c3023'], 741),
        eyeColor: 0xa3e635,
        hatType: 'toxic_cysts',
      },
      // 2. Biohazard containment suit
      {
        headMats: toxicHead,
        skinMat: toxicSkinMat,
        shirtMat: makeOutfitMat(['#a3b142', '#7d8a2d'], 742, (c) => {
          c.fillStyle = '#365314';
          c.fillRect(2, 2, 6, 5);
          c.fillStyle = '#bef264';
          c.fillRect(7, 7, 6, 6);
        }),
        pantsMat: makeOutfitMat(['#657022', '#4d5717'], 743),
        eyeColor: 0xbef264,
        hatType: 'toxic_cysts',
      },
    ],
  };

  return { materials, zombieAppearances };
}
