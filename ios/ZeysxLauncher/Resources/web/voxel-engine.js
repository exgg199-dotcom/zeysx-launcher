// Zeysx Launcher — Self-Contained WebGL 3D Voxel Engine (Zero External Dependencies)
// Supports Towny, Skyblock, Minigame (Parkour + Arena), and Faction (TNT Raid + PvP)

(function () {
  const BLOCKS = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    STONE: 3,
    COBBLE: 4,
    WOOD: 5,
    LEAVES: 6,
    PLANKS: 7,
    SAND: 8,
    WATER: 9,
    LAVA: 10,
    OBSIDIAN: 11,
    BEDROCK: 12,
    GOLD_ORE: 13,
    DIAMOND_ORE: 14,
    TNT: 15,
    BRICK: 16,
    GLASS: 17,
    GLOWSTONE: 18,
    WOOL_RED: 19,
    WOOL_BLUE: 20,
    CHEST: 21,
    EMERALD_BLOCK: 22,
    GOLD_BLOCK: 23,
    STONE_BRICK: 24
  };

  // Tile indices in 16x16 atlas (tile index -> [top, bottom, side])
  const BLOCK_META = {
    [BLOCKS.GRASS]:        { name: 'Çimen',         tiles: [0, 2, 1],    solid: true,  blastRes: 1,  value: 1 },
    [BLOCKS.DIRT]:         { name: 'Toprak',        tiles: [2, 2, 2],    solid: true,  blastRes: 1,  value: 1 },
    [BLOCKS.STONE]:        { name: 'Taş',           tiles: [3, 3, 3],    solid: true,  blastRes: 2,  value: 2 },
    [BLOCKS.COBBLE]:       { name: 'Kırıktaş',      tiles: [4, 4, 4],    solid: true,  blastRes: 2,  value: 2 },
    [BLOCKS.WOOD]:         { name: 'Meşe Kütüğü',   tiles: [6, 6, 5],    solid: true,  blastRes: 1,  value: 3 },
    [BLOCKS.LEAVES]:       { name: 'Yaprak',        tiles: [7, 7, 7],    solid: true,  blastRes: 1,  value: 1, transparent: true },
    [BLOCKS.PLANKS]:       { name: 'Tahta',         tiles: [8, 8, 8],    solid: true,  blastRes: 1,  value: 3 },
    [BLOCKS.SAND]:         { name: 'Kum',           tiles: [9, 9, 9],    solid: true,  blastRes: 1,  value: 2 },
    [BLOCKS.WATER]:        { name: 'Su',            tiles: [10, 10, 10], solid: false, blastRes: 99, value: 0, liquid: true, transparent: true },
    [BLOCKS.LAVA]:         { name: 'Lav',           tiles: [11, 11, 11], solid: false, blastRes: 99, value: 0, liquid: true, transparent: true },
    [BLOCKS.OBSIDIAN]:     { name: 'Obsidyen',      tiles: [12, 12, 12], solid: true,  blastRes: 99, value: 15 },
    [BLOCKS.BEDROCK]:      { name: 'Katman Kayası', tiles: [13, 13, 13], solid: true,  blastRes: 99, value: 0, unbreakable: true },
    [BLOCKS.GOLD_ORE]:     { name: 'Altın Cevheri', tiles: [14, 14, 14], solid: true,  blastRes: 2,  value: 12, coins: 25 },
    [BLOCKS.DIAMOND_ORE]:  { name: 'Elmas Cevheri', tiles: [15, 15, 15], solid: true,  blastRes: 3,  value: 25, coins: 60 },
    [BLOCKS.TNT]:          { name: 'TNT',           tiles: [17, 17, 16], solid: true,  blastRes: 1,  value: 8 },
    [BLOCKS.BRICK]:        { name: 'Tuğla',         tiles: [18, 18, 18], solid: true,  blastRes: 3,  value: 5 },
    [BLOCKS.GLASS]:        { name: 'Cam',           tiles: [19, 19, 19], solid: true,  blastRes: 1,  value: 4, transparent: true },
    [BLOCKS.GLOWSTONE]:    { name: 'Işıktaşı',      tiles: [20, 20, 20], solid: true,  blastRes: 1,  value: 10 },
    [BLOCKS.WOOL_RED]:     { name: 'Kırmızı Yün',   tiles: [21, 21, 21], solid: true,  blastRes: 1,  value: 4 },
    [BLOCKS.WOOL_BLUE]:    { name: 'Mavi Yün',      tiles: [22, 22, 22], solid: true,  blastRes: 1,  value: 4 },
    [BLOCKS.CHEST]:        { name: 'Ganimet Sandığı', tiles: [24, 24, 23], solid: true, blastRes: 2, value: 10 },
    [BLOCKS.EMERALD_BLOCK]:{ name: 'Zümrüt Bloğu',  tiles: [25, 25, 25], solid: true,  blastRes: 4,  value: 30 },
    [BLOCKS.GOLD_BLOCK]:   { name: 'Altın Bloğu',   tiles: [26, 26, 26], solid: true,  blastRes: 3,  value: 20 },
    [BLOCKS.STONE_BRICK]:  { name: 'Taş Tuğla',     tiles: [27, 27, 27], solid: true,  blastRes: 3,  value: 5 }
  };

  // Procedural 16x16 pixel-art texture atlas (16x16 tiles = 256x256)
  function createTextureAtlas() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    function rand(seed) {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    }

    function drawTile(idx, fn) {
      const tx = (idx % 16) * 16;
      const ty = Math.floor(idx / 16) * 16;
      const r = rand((idx + 1) * 9187);
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          ctx.fillStyle = fn(x, y, r());
          ctx.fillRect(tx + x, ty + y, 1, 1);
        }
      }
    }

    const shade = (r, g, b, n, amt = 26) => {
      const d = Math.floor((n - 0.5) * amt);
      const c = (v) => Math.max(0, Math.min(255, v + d));
      return `rgb(${c(r)},${c(g)},${c(b)})`;
    };

    // 0: Grass top
    drawTile(0, (x, y, n) => shade(78, 178, 68, n, 32));
    // 1: Grass side
    drawTile(1, (x, y, n) => {
      const drip = y < 4 || (y === 4 && (x % 3 === 0)) || (y === 5 && (x % 5 === 1));
      return drip ? shade(74, 172, 64, n, 26) : shade(134, 92, 58, n, 30);
    });
    // 2: Dirt
    drawTile(2, (x, y, n) => shade(132, 90, 56, n, 32));
    // 3: Stone
    drawTile(3, (x, y, n) => shade(128, 132, 138, n, 30));
    // 4: Cobble
    drawTile(4, (x, y, n) => {
      const mortar = (y % 4 === 0) || ((x + (Math.floor(y / 4) % 2) * 3) % 6 === 0);
      return mortar ? shade(78, 82, 88, n, 18) : shade(136, 140, 146, n, 34);
    });
    // 5: Wood bark
    drawTile(5, (x, y, n) => shade(104, 72, 42, (x % 3 === 0 ? n * 0.5 : n), 28));
    // 6: Wood top
    drawTile(6, (x, y, n) => {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      if (d > 6) return shade(94, 64, 36, n, 18);
      return (Math.floor(d) % 2 === 0) ? shade(176, 136, 86, n, 22) : shade(152, 112, 66, n, 22);
    });
    // 7: Leaves
    drawTile(7, (x, y, n) => (n < 0.18 ? '#184e26' : shade(46, 138, 52, n, 38)));
    // 8: Planks
    drawTile(8, (x, y, n) => (y % 4 === 0 ? shade(132, 96, 54, n, 14) : shade(178, 138, 84, n, 24)));
    // 9: Sand
    drawTile(9, (x, y, n) => shade(224, 208, 152, n, 24));
    // 10: Water
    drawTile(10, (x, y, n) => ((x + y) % 5 === 0 ? 'rgba(92,190,255,0.88)' : 'rgba(34,126,216,0.84)'));
    // 11: Lava
    drawTile(11, (x, y, n) => (n > 0.72 ? '#fde047' : n > 0.35 ? '#f97316' : '#dc2626'));
    // 12: Obsidian
    drawTile(12, (x, y, n) => (n > 0.86 ? '#6b21a8' : shade(22, 16, 36, n, 22)));
    // 13: Bedrock
    drawTile(13, (x, y, n) => shade(52, 54, 60, n, 58));
    // 14: Gold ore
    drawTile(14, (x, y, n) => {
      const ore = ((x === 4 || x === 5) && (y === 4 || y === 5)) || ((x === 10 || x === 11) && (y === 9 || y === 10)) || (x === 6 && y === 12);
      return ore ? shade(248, 204, 34, n, 24) : shade(128, 132, 138, n, 28);
    });
    // 15: Diamond ore
    drawTile(15, (x, y, n) => {
      const ore = ((x === 3 || x === 4) && (y === 5 || y === 6)) || ((x === 10 || x === 11) && (y === 4 || y === 5)) || ((x === 7 || x === 8) && (y === 11 || y === 12));
      return ore ? shade(56, 232, 248, n, 26) : shade(128, 132, 138, n, 28);
    });
    // 16: TNT side
    drawTile(16, (x, y, n) => {
      if (y >= 5 && y <= 10) {
        if (y === 5 || y === 10) return '#e2e8f0';
        const letter = ((y === 6 || y === 7 || y === 8 || y === 9) && (x === 3 || x === 8 || x === 12)) || (y === 6 && (x >= 2 && x <= 4 || x >= 11 && x <= 13)) || (x === 7 && y === 7) || (x === 9 && y === 8);
        return letter ? '#111827' : '#f8fafc';
      }
      return (x % 3 === 0) ? '#b91c1c' : shade(220, 38, 38, n, 24);
    });
    // 17: TNT top
    drawTile(17, (x, y, n) => (x > 5 && x < 10 && y > 5 && y < 10 ? '#1f2937' : shade(190, 38, 38, n, 28)));
    // 18: Brick
    drawTile(18, (x, y, n) => {
      const mortar = (y % 4 === 0) || ((x + (Math.floor(y / 4) % 2) * 4) % 8 === 0);
      return mortar ? '#cbd5e1' : shade(168, 66, 52, n, 24);
    });
    // 19: Glass
    drawTile(19, (x, y) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return 'rgba(203,238,255,0.92)';
      if (x + y === 6 || x + y === 22) return 'rgba(255,255,255,0.65)';
      return 'rgba(186,230,253,0.28)';
    });
    // 20: Glowstone
    drawTile(20, (x, y, n) => (n > 0.65 ? '#fef08a' : n > 0.25 ? '#eab308' : '#a16207'));
    // 21: Wool Red
    drawTile(21, (x, y, n) => shade(210, 46, 54, n, 26));
    // 22: Wool Blue
    drawTile(22, (x, y, n) => shade(46, 108, 224, n, 26));
    // 23: Chest front
    drawTile(23, (x, y, n) => {
      if (x === 0 || x === 15 || y === 0 || y === 15) return '#3b2412';
      if (y === 6) return '#1f140a';
      if (x >= 7 && x <= 8 && y >= 5 && y <= 8) return '#facc15';
      return shade(176, 118, 46, n, 22);
    });
    // 24: Chest top
    drawTile(24, (x, y, n) => (x === 0 || x === 15 || y === 0 || y === 15 ? '#3b2412' : shade(168, 112, 42, n, 20)));
    // 25: Emerald block
    drawTile(25, (x, y, n) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return '#047857';
      if (x === 2 || y === 2 || x === 13 || y === 13) return '#6ee7b7';
      return shade(16, 185, 129, n, 24);
    });
    // 26: Gold block
    drawTile(26, (x, y, n) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return '#b45309';
      if (x === 2 || y === 2 || x === 13 || y === 13) return '#fef08a';
      return shade(245, 188, 22, n, 24);
    });
    // 27: Stone brick
    drawTile(27, (x, y, n) => {
      const m = (y % 8 === 0) || ((x + (Math.floor(y / 8) % 2) * 8) % 16 === 0);
      return m ? '#525866' : shade(132, 138, 148, n, 22);
    });

    return canvas;
  }

  // Minimal 4x4 matrix math
  const Mat4 = {
    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad / 2);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ]);
    },
    lookAt(ex, ey, ez, cx, cy, cz) {
      let fx = cx - ex, fy = cy - ey, fz = cz - ez;
      let fl = Math.hypot(fx, fy, fz) || 1;
      fx /= fl; fy /= fl; fz /= fl;
      // right = normalize(cross(f, up(0,1,0)))
      let rx = -fz, ry = 0, rz = fx;
      let rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl; rz /= rl;
      // u = cross(r, f)
      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;
      return new Float32Array([
        rx, ux, -fx, 0,
        ry, uy, -fy, 0,
        rz, uz, -fz, 0,
        -(rx * ex + ry * ey + rz * ez),
        -(ux * ex + uy * ey + uz * ez),
        (fx * ex + fy * ey + fz * ez),
        1
      ]);
    },
    multiply(a, b) {
      const out = new Float32Array(16);
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          out[j * 4 + i] =
            a[0 * 4 + i] * b[j * 4 + 0] +
            a[1 * 4 + i] * b[j * 4 + 1] +
            a[2 * 4 + i] * b[j * 4 + 2] +
            a[3 * 4 + i] * b[j * 4 + 3];
        }
      }
      return out;
    }
  };

  class VoxelEngine {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.cb = callbacks || {};
      this.WX = 64;
      this.WY = 32;
      this.WZ = 64;
      this.CS = 16; // chunk size X/Z
      this.world = new Uint8Array(this.WX * this.WY * this.WZ);
      this.chunks = new Map();
      this.dirtyChunks = new Set();

      this.running = false;
      this.rafId = null;
      this.mode = 'towny';
      this.fov = 75;
      this.sensitivity = 1.0;
      this.timeOfDay = 0.25; // 0..1
      this.dayCycle = true;

      this.player = {
        x: 32.5, y: 12, z: 32.5,
        vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: -0.1,
        onGround: false,
        hp: 20,
        stepTimer: 0
      };

      this.keys = {};
      this.joy = { x: 0, y: 0 };
      this.entities = []; // mobs / targets / primed TNT
      this.claimedChunks = new Set();
      this.openedChests = new Set();
      this.cobbleRegenTimers = [];

      // Mode state
      this.modeState = {};
      this.hotbar = [
        BLOCKS.COBBLE, BLOCKS.PLANKS, BLOCKS.STONE_BRICK,
        BLOCKS.GRASS, BLOCKS.GLASS, BLOCKS.GLOWSTONE,
        BLOCKS.OBSIDIAN, BLOCKS.TNT, BLOCKS.EMERALD_BLOCK
      ];
      this.selectedSlot = 0;
      this.fps = 60;
      this._frames = 0;
      this._fpsTimer = 0;

      this.atlasCanvas = createTextureAtlas();
      this.initGL();
    }

    initGL() {
      const gl = this.canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' });
      if (!gl) {
        alert('Tarayıcınız WebGL desteklemiyor.');
        return;
      }
      this.gl = gl;

      // Block shader (textured + face shade + fog)
      const vsSrc = `
        attribute vec3 aPos;
        attribute vec2 aUv;
        attribute float aShade;
        uniform mat4 uMVP;
        varying vec2 vUv;
        varying float vShade;
        varying float vDist;
        void main() {
          gl_Position = uMVP * vec4(aPos, 1.0);
          vUv = aUv;
          vShade = aShade;
          vDist = gl_Position.w;
        }
      `;
      const fsSrc = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform vec3 uFogColor;
        uniform float uSun;
        varying vec2 vUv;
        varying float vShade;
        varying float vDist;
        void main() {
          vec4 c = texture2D(uTex, vUv);
          if (c.a < 0.15) discard;
          vec3 lit = c.rgb * vShade * uSun;
          float fog = clamp((vDist - 26.0) / 38.0, 0.0, 1.0);
          gl_FragColor = vec4(mix(lit, uFogColor, fog), c.a);
        }
      `;
      this.prog = this.createProgram(vsSrc, fsSrc);

      // Colored box / wireframe shader (for entities & block highlight)
      const cvs = `
        attribute vec3 aPos;
        uniform mat4 uMVP;
        void main() { gl_Position = uMVP * vec4(aPos, 1.0); }
      `;
      const cfs = `
        precision mediump float;
        uniform vec4 uColor;
        void main() { gl_FragColor = uColor; }
      `;
      this.colorProg = this.createProgram(cvs, cfs);

      // Upload texture atlas
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.atlasCanvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      // Reusable dynamic buffer for entities/wireframe
      this.dynBuf = gl.createBuffer();

      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error(gl.getShaderInfoLog(s));
        }
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(p);
      return p;
    }

    getBlockIconCanvas(blockId) {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const meta = BLOCK_META[blockId];
      if (!meta) return c;
      const tile = meta.tiles[2];
      const sx = (tile % 16) * 16;
      const sy = Math.floor(tile / 16) * 16;
      c.getContext('2d').drawImage(this.atlasCanvas, sx, sy, 16, 16, 0, 0, 16, 16);
      return c;
    }

    idx(x, y, z) {
      return (y * this.WZ + z) * this.WX + x;
    }

    inBounds(x, y, z) {
      return x >= 0 && x < this.WX && y >= 0 && y < this.WY && z >= 0 && z < this.WZ;
    }

    getBlock(x, y, z) {
      if (!this.inBounds(x, y, z)) return BLOCKS.AIR;
      return this.world[this.idx(x, y, z)];
    }

    setBlock(x, y, z, id, markDirty = true) {
      if (!this.inBounds(x, y, z)) return;
      this.world[this.idx(x, y, z)] = id;
      if (markDirty) {
        const cx = Math.floor(x / this.CS);
        const cz = Math.floor(z / this.CS);
        this.dirtyChunks.add(`${cx},${cz}`);
        if (x % this.CS === 0) this.dirtyChunks.add(`${cx - 1},${cz}`);
        if (x % this.CS === this.CS - 1) this.dirtyChunks.add(`${cx + 1},${cz}`);
        if (z % this.CS === 0) this.dirtyChunks.add(`${cx},${cz - 1}`);
        if (z % this.CS === this.CS - 1) this.dirtyChunks.add(`${cx},${cz + 1}`);
      }
    }

    fill(x1, y1, z1, x2, y2, z2, id) {
      for (let x = x1; x <= x2; x++) {
        for (let y = y1; y <= y2; y++) {
          for (let z = z1; z <= z2; z++) {
            this.setBlock(x, y, z, id, false);
          }
        }
      }
    }

    buildTree(x, y, z) {
      for (let i = 0; i < 4; i++) this.setBlock(x, y + i, z, BLOCKS.WOOD, false);
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = 3; dy <= 5; dy++) {
            if (Math.abs(dx) + Math.abs(dz) + (dy === 5 ? 2 : 0) <= 3) {
              if (this.getBlock(x + dx, y + dy, z + dz) === BLOCKS.AIR) {
                this.setBlock(x + dx, y + dy, z + dz, BLOCKS.LEAVES, false);
              }
            }
          }
        }
      }
    }

    loadMode(mode) {
      this.mode = mode;
      this.world.fill(BLOCKS.AIR);
      this.entities = [];
      this.claimedChunks.clear();
      this.openedChests.clear();
      this.cobbleRegenTimers = [];
      this.player.hp = 20;
      this.player.vx = this.player.vy = this.player.vz = 0;
      this.timeOfDay = 0.25;
      this.dayCycle = true;

      if (mode === 'towny') this.generateTowny();
      else if (mode === 'skyblock') this.generateSkyblock();
      else if (mode === 'minigame') this.generateMinigame();
      else if (mode === 'faction') this.generateFaction();

      this.markAllChunksDirty();
      this.rebuildDirtyChunks();
      if (this.cb.onModeLoaded) this.cb.onModeLoaded(mode, this.modeState);
    }

    generateTowny() {
      this.modeState = {
        townName: 'ZeysxKasaba',
        claims: 1,
        taxTimer: 0,
        spawn: [32.5, 11, 37.5]
      };
      this.claimedChunks.add('2,2');
      this.hotbar = [
        BLOCKS.STONE_BRICK, BLOCKS.PLANKS, BLOCKS.BRICK,
        BLOCKS.GLASS, BLOCKS.GLOWSTONE, BLOCKS.GRASS,
        BLOCKS.COBBLE, BLOCKS.GOLD_BLOCK, BLOCKS.WOOD
      ];

      for (let x = 0; x < this.WX; x++) {
        for (let z = 0; z < this.WZ; z++) {
          const distCenter = Math.hypot(x - 32, z - 32);
          let h = 8 + Math.round(Math.sin(x * 0.14) * 2.2 + Math.cos(z * 0.13) * 2.2 + Math.sin((x + z) * 0.08) * 1.4);
          if (distCenter < 12) h = 8; // Flat town plaza
          // River along x ~ 15
          const river = Math.abs(x - (14 + Math.sin(z * 0.15) * 3)) < 2.2;
          if (river) h = 5;

          this.setBlock(x, 0, z, BLOCKS.BEDROCK, false);
          for (let y = 1; y < h; y++) {
            let b = y < h - 2 ? BLOCKS.STONE : BLOCKS.DIRT;
            if (b === BLOCKS.STONE && y <= 4) {
              const r = (x * 73856093 ^ y * 19349663 ^ z * 83492791) & 31;
              if (r === 1) b = BLOCKS.DIAMOND_ORE;
              else if (r === 2 || r === 3) b = BLOCKS.GOLD_ORE;
            }
            this.setBlock(x, y, z, b, false);
          }
          if (river) {
            this.setBlock(x, h, z, BLOCKS.SAND, false);
            this.setBlock(x, 6, z, BLOCKS.WATER, false);
            this.setBlock(x, 7, z, BLOCKS.WATER, false);
          } else {
            this.setBlock(x, h, z, BLOCKS.GRASS, false);
          }
        }
      }

      // Town Plaza & Town Hall
      this.fill(26, 8, 26, 38, 8, 38, BLOCKS.STONE_BRICK);
      // Town Hall walls
      this.fill(28, 9, 27, 36, 13, 27, BLOCKS.PLANKS);
      this.fill(28, 9, 27, 28, 13, 33, BLOCKS.PLANKS);
      this.fill(36, 9, 27, 36, 13, 33, BLOCKS.PLANKS);
      this.fill(28, 9, 33, 36, 13, 33, BLOCKS.PLANKS);
      // Doorway & windows
      this.fill(31, 9, 33, 33, 11, 33, BLOCKS.AIR);
      this.fill(29, 10, 33, 30, 11, 33, BLOCKS.GLASS);
      this.fill(34, 10, 33, 35, 11, 33, BLOCKS.GLASS);
      // Roof
      this.fill(27, 14, 26, 37, 14, 34, BLOCKS.BRICK);
      this.fill(29, 15, 28, 35, 15, 32, BLOCKS.BRICK);
      // Lamps & Treasury Chest
      this.setBlock(30, 11, 34, BLOCKS.GLOWSTONE, false);
      this.setBlock(34, 11, 34, BLOCKS.GLOWSTONE, false);
      this.setBlock(32, 9, 29, BLOCKS.CHEST, false);
      this.setBlock(31, 9, 29, BLOCKS.GOLD_BLOCK, false);
      this.setBlock(33, 9, 29, BLOCKS.EMERALD_BLOCK, false);

      // Trees around town
      const treeCoords = [[21, 22], [44, 24], [47, 39], [22, 46], [39, 49], [51, 17], [10, 40], [8, 18]];
      for (const [tx, tz] of treeCoords) {
        let topY = 20;
        while (topY > 1 && this.getBlock(tx, topY, tz) === BLOCKS.AIR) topY--;
        if (this.getBlock(tx, topY, tz) === BLOCKS.GRASS) this.buildTree(tx, topY + 1, tz);
      }

      this.spawnPlayer(32.5, 10.5, 37.5, 0);
    }

    generateSkyblock() {
      this.modeState = {
        islandLevel: 1,
        cobbleMined: 0,
        questsDone: 0,
        spawn: [32.5, 15.5, 33.5]
      };
      this.hotbar = [
        BLOCKS.COBBLE, BLOCKS.PLANKS, BLOCKS.DIRT,
        BLOCKS.GRASS, BLOCKS.WOOD, BLOCKS.GLASS,
        BLOCKS.GLOWSTONE, BLOCKS.STONE_BRICK, BLOCKS.GOLD_BLOCK
      ];

      // Main Starter Island (centered around 32, 12, 32)
      this.fill(29, 11, 29, 35, 12, 35, BLOCKS.DIRT);
      this.fill(29, 13, 29, 35, 13, 35, BLOCKS.GRASS);
      this.fill(30, 10, 30, 34, 10, 34, BLOCKS.STONE);
      this.setBlock(32, 9, 32, BLOCKS.BEDROCK, false);

      // Starter Oak Tree & Chest
      this.buildTree(30, 14, 30);
      this.setBlock(34, 14, 30, BLOCKS.CHEST, false);

      // Built-in Working Cobblestone Generator! (x=30..34, y=13, z=34)
      // Water at (30,13,34), Cobble at (32,13,34), Lava at (34,13,34)
      this.fill(29, 13, 33, 35, 13, 35, BLOCKS.STONE_BRICK);
      this.setBlock(30, 13, 34, BLOCKS.WATER, false);
      this.setBlock(31, 13, 34, BLOCKS.WATER, false);
      this.setBlock(32, 13, 34, BLOCKS.COBBLE, false);
      this.setBlock(33, 13, 34, BLOCKS.LAVA, false);
      this.setBlock(34, 13, 34, BLOCKS.LAVA, false);

      // Neighbor Island 1: Sand Oasis (East x=47, z=32)
      this.fill(45, 12, 30, 50, 13, 35, BLOCKS.SAND);
      this.fill(46, 11, 31, 49, 11, 34, BLOCKS.STONE);
      this.setBlock(48, 14, 32, BLOCKS.CHEST, false);
      this.setBlock(47, 14, 33, BLOCKS.GLOWSTONE, false);

      // Neighbor Island 2: Diamond Mine Island (North x=32, z=14)
      this.fill(29, 12, 11, 35, 13, 16, BLOCKS.STONE);
      this.setBlock(31, 14, 13, BLOCKS.DIAMOND_ORE, false);
      this.setBlock(33, 14, 13, BLOCKS.DIAMOND_ORE, false);
      this.setBlock(32, 14, 12, BLOCKS.GOLD_ORE, false);
      this.setBlock(32, 14, 14, BLOCKS.CHEST, false);

      // Neighbor Island 3: Nether/Obsidian Island (West x=15, z=32)
      this.fill(13, 12, 30, 18, 13, 35, BLOCKS.OBSIDIAN);
      this.setBlock(15, 14, 32, BLOCKS.GLOWSTONE, false);
      this.setBlock(16, 14, 32, BLOCKS.CHEST, false);
      this.setBlock(15, 14, 34, BLOCKS.EMERALD_BLOCK, false);

      this.recalcIslandLevel();
      this.spawnPlayer(32.5, 15.2, 32.5, 0);
    }

    generateMinigame() {
      this.modeState = {
        parkourActive: false,
        parkourTime: 0,
        bestTime: null,
        checkpoint: [14.5, 11.5, 32.5],
        arenaScore: 0,
        spawn: [14.5, 11.5, 32.5]
      };
      this.dayCycle = false;
      this.timeOfDay = 0.22;
      this.hotbar = [
        BLOCKS.WOOL_RED, BLOCKS.WOOL_BLUE, BLOCKS.GLOWSTONE,
        BLOCKS.PLANKS, BLOCKS.GLASS, BLOCKS.EMERALD_BLOCK,
        BLOCKS.GOLD_BLOCK, BLOCKS.STONE_BRICK, BLOCKS.TNT
      ];

      // Lava Lake Floor
      this.fill(4, 2, 16, 60, 2, 48, BLOCKS.BEDROCK);
      this.fill(4, 3, 16, 60, 4, 48, BLOCKS.LAVA);

      // Start Hub Platform (West)
      this.fill(10, 9, 28, 18, 10, 36, BLOCKS.STONE_BRICK);
      this.fill(12, 10, 30, 16, 10, 34, BLOCKS.EMERALD_BLOCK);
      this.setBlock(10, 11, 28, BLOCKS.GLOWSTONE, false);
      this.setBlock(18, 11, 28, BLOCKS.GLOWSTONE, false);
      this.setBlock(10, 11, 36, BLOCKS.GLOWSTONE, false);
      this.setBlock(18, 11, 36, BLOCKS.GLOWSTONE, false);

      // Parkour Stepping Stones (West -> East)
      const pads = [
        [21, 10, 32, BLOCKS.WOOL_BLUE],
        [24, 11, 30, BLOCKS.WOOL_RED],
        [27, 11, 33, BLOCKS.WOOL_BLUE],
        [30, 12, 31, BLOCKS.GOLD_BLOCK], // Checkpoint 1
        [34, 12, 33, BLOCKS.WOOL_RED],
        [37, 13, 30, BLOCKS.WOOL_BLUE],
        [40, 13, 34, BLOCKS.WOOL_RED],
        [43, 14, 32, BLOCKS.GOLD_BLOCK], // Checkpoint 2
        [47, 14, 32, BLOCKS.WOOL_BLUE]
      ];
      for (const [px, py, pz, b] of pads) {
        this.fill(px - 1, py, pz - 1, px + 1, py, pz + 1, b);
      }

      // Finish Victory Platform (East)
      this.fill(50, 14, 28, 57, 14, 36, BLOCKS.STONE_BRICK);
      this.fill(52, 14, 30, 55, 14, 34, BLOCKS.EMERALD_BLOCK);
      this.setBlock(54, 15, 32, BLOCKS.CHEST, false);
      this.setBlock(51, 15, 29, BLOCKS.GLOWSTONE, false);
      this.setBlock(56, 15, 35, BLOCKS.GLOWSTONE, false);

      // PvP Target Arena Platform (South of Hub)
      this.fill(10, 10, 39, 26, 10, 47, BLOCKS.PLANKS);
      this.fill(13, 10, 37, 15, 10, 38, BLOCKS.WOOL_RED); // Bridge to arena
      for (let i = 0; i < 4; i++) {
        this.spawnArenaTarget(13 + i * 3.5, 11.2, 43);
      }

      this.spawnPlayer(14.5, 11.5, 32.5, -Math.PI / 2);
    }

    generateFaction() {
      this.modeState = {
        factionName: 'ZEYSX',
        power: 10,
        maxPower: 10,
        raidsDone: 0,
        kills: 0,
        spawn: [16.5, 10.5, 32.5]
      };
      this.hotbar = [
        BLOCKS.TNT, BLOCKS.OBSIDIAN, BLOCKS.STONE_BRICK,
        BLOCKS.COBBLE, BLOCKS.PLANKS, BLOCKS.GLOWSTONE,
        BLOCKS.BRICK, BLOCKS.WOOL_RED, BLOCKS.GOLD_BLOCK
      ];

      // Warzone terrain
      for (let x = 0; x < this.WX; x++) {
        for (let z = 0; z < this.WZ; z++) {
          let h = 8;
          if (x > 24 && x < 40) {
            h = 8 + Math.round(Math.sin(x * 0.4) * Math.cos(z * 0.3));
          }
          this.setBlock(x, 0, z, BLOCKS.BEDROCK, false);
          for (let y = 1; y < h; y++) this.setBlock(x, y, z, BLOCKS.STONE, false);
          this.setBlock(x, h, z, (x > 25 && x < 39) ? BLOCKS.DIRT : BLOCKS.GRASS, false);
        }
      }

      // Friendly Faction Obsidian Outpost (West x=11..21, z=27..37)
      this.fill(11, 8, 27, 21, 8, 37, BLOCKS.OBSIDIAN);
      for (let y = 9; y <= 12; y++) {
        this.fill(11, y, 27, 21, y, 27, BLOCKS.OBSIDIAN);
        this.fill(11, y, 37, 21, y, 37, BLOCKS.OBSIDIAN);
        this.fill(11, y, 27, 11, y, 37, BLOCKS.OBSIDIAN);
        this.fill(21, y, 27, 21, y, 37, BLOCKS.STONE_BRICK);
      }
      this.fill(21, 9, 31, 21, 11, 33, BLOCKS.AIR); // East gate
      this.setBlock(14, 9, 32, BLOCKS.CHEST, false);
      this.setBlock(16, 13, 27, BLOCKS.GLOWSTONE, false);
      this.setBlock(16, 13, 37, BLOCKS.GLOWSTONE, false);

      // Enemy Raid Fortress (East x=41..53, z=26..38) — Blastable with TNT!
      this.fill(41, 8, 26, 53, 8, 38, BLOCKS.STONE_BRICK);
      for (let y = 9; y <= 14; y++) {
        this.fill(41, y, 26, 53, y, 26, BLOCKS.STONE_BRICK);
        this.fill(41, y, 38, 53, y, 38, BLOCKS.STONE_BRICK);
        this.fill(41, y, 26, 41, y, 38, BLOCKS.BRICK); // Front raid wall (TNT breaks this!)
        this.fill(53, y, 26, 53, y, 38, BLOCKS.STONE_BRICK);
      }
      // Roof & Red Banners
      this.fill(41, 15, 26, 53, 15, 38, BLOCKS.STONE_BRICK);
      this.fill(41, 16, 26, 41, 17, 26, BLOCKS.WOOL_RED);
      this.fill(41, 16, 38, 41, 17, 38, BLOCKS.WOOL_RED);
      // Vault Treasure Inside Enemy Base!
      this.setBlock(47, 9, 32, BLOCKS.CHEST, false);
      this.setBlock(48, 9, 31, BLOCKS.GOLD_BLOCK, false);
      this.setBlock(48, 9, 33, BLOCKS.EMERALD_BLOCK, false);
      this.setBlock(49, 9, 32, BLOCKS.DIAMOND_ORE, false);
      this.setBlock(47, 13, 32, BLOCKS.GLOWSTONE, false);

      // Defending Raider Bots in Warzone
      this.spawnArenaTarget(31, 10, 29, 'raider');
      this.spawnArenaTarget(34, 10, 35, 'raider');
      this.spawnArenaTarget(38, 10, 32, 'raider');

      this.spawnPlayer(16.5, 10.2, 32.5, -Math.PI / 2);
    }

    spawnArenaTarget(x, y, z, kind = 'target') {
      this.entities.push({
        type: 'mob',
        kind,
        x, y, z,
        homeX: x,
        homeZ: z,
        hp: 3,
        maxHp: 3,
        phase: Math.random() * Math.PI * 2,
        flash: 0
      });
    }

    spawnPlayer(x, y, z, yaw = 0) {
      this.player.x = x;
      this.player.y = y;
      this.player.z = z;
      this.player.vx = this.player.vy = this.player.vz = 0;
      this.player.yaw = yaw;
      this.player.pitch = -0.08;
    }

    recalcIslandLevel() {
      let score = 0;
      for (let i = 0; i < this.world.length; i++) {
        const b = this.world[i];
        if (b && BLOCK_META[b]) score += BLOCK_META[b].value || 0;
      }
      this.modeState.islandLevel = Math.max(1, Math.floor(score / 85));
    }

    markAllChunksDirty() {
      const ncx = this.WX / this.CS;
      const ncz = this.WZ / this.CS;
      for (let cx = 0; cx < ncx; cx++) {
        for (let cz = 0; cz < ncz; cz++) {
          this.dirtyChunks.add(`${cx},${cz}`);
        }
      }
    }

    rebuildDirtyChunks() {
      if (!this.gl || this.dirtyChunks.size === 0) return;
      const gl = this.gl;
      const ncx = this.WX / this.CS;
      const ncz = this.WZ / this.CS;

      for (const key of this.dirtyChunks) {
        const [cx, cz] = key.split(',').map(Number);
        if (cx < 0 || cz < 0 || cx >= ncx || cz >= ncz) continue;

        const verts = [];
        const x0 = cx * this.CS;
        const z0 = cz * this.CS;
        const tileStep = 1 / 16;
        const eps = 0.0015;

        const pushFace = (x, y, z, faceIdx, tileIdx, shade) => {
          const u0 = (tileIdx % 16) * tileStep + eps;
          const v0 = Math.floor(tileIdx / 16) * tileStep + eps;
          const u1 = u0 + tileStep - eps * 2;
          const v1 = v0 + tileStep - eps * 2;

          // 6 vertices (2 triangles) per face: [x,y,z, u,v, shade]
          let q;
          if (faceIdx === 0) { // +Y top
            q = [
              [x, y + 1, z, u0, v0], [x, y + 1, z + 1, u0, v1], [x + 1, y + 1, z + 1, u1, v1],
              [x, y + 1, z, u0, v0], [x + 1, y + 1, z + 1, u1, v1], [x + 1, y + 1, z, u1, v0]
            ];
          } else if (faceIdx === 1) { // -Y bottom
            q = [
              [x, y, z, u0, v0], [x + 1, y, z, u1, v0], [x + 1, y, z + 1, u1, v1],
              [x, y, z, u0, v0], [x + 1, y, z + 1, u1, v1], [x, y, z + 1, u0, v1]
            ];
          } else if (faceIdx === 2) { // +Z front
            q = [
              [x, y + 1, z + 1, u0, v0], [x, y, z + 1, u0, v1], [x + 1, y, z + 1, u1, v1],
              [x, y + 1, z + 1, u0, v0], [x + 1, y, z + 1, u1, v1], [x + 1, y + 1, z + 1, u1, v0]
            ];
          } else if (faceIdx === 3) { // -Z back
            q = [
              [x + 1, y + 1, z, u0, v0], [x + 1, y, z, u0, v1], [x, y, z, u1, v1],
              [x + 1, y + 1, z, u0, v0], [x, y, z, u1, v1], [x, y + 1, z, u1, v0]
            ];
          } else if (faceIdx === 4) { // +X right
            q = [
              [x + 1, y + 1, z + 1, u0, v0], [x + 1, y, z + 1, u0, v1], [x + 1, y, z, u1, v1],
              [x + 1, y + 1, z + 1, u0, v0], [x + 1, y, z, u1, v1], [x + 1, y + 1, z, u1, v0]
            ];
          } else { // -X left
            q = [
              [x, y + 1, z, u0, v0], [x, y, z, u0, v1], [x, y, z + 1, u1, v1],
              [x, y + 1, z, u0, v0], [x, y, z + 1, u1, v1], [x, y + 1, z + 1, u1, v0]
            ];
          }

          for (let i = 0; i < 6; i++) {
            verts.push(q[i][0], q[i][1], q[i][2], q[i][3], q[i][4], shade);
          }
        };

        const shouldDrawFace = (b, nb) => {
          if (nb === BLOCKS.AIR) return true;
          const m = BLOCK_META[b];
          const nm = BLOCK_META[nb];
          if (!nm) return true;
          if (m.transparent && nb === b) return false;
          return !!nm.transparent;
        };

        for (let x = x0; x < x0 + this.CS; x++) {
          for (let y = 0; y < this.WY; y++) {
            for (let z = z0; z < z0 + this.CS; z++) {
              const b = this.world[this.idx(x, y, z)];
              if (b === BLOCKS.AIR) continue;
              const meta = BLOCK_META[b];
              if (!meta) continue;
              const [tTop, tBot, tSide] = meta.tiles;

              if (shouldDrawFace(b, this.getBlock(x, y + 1, z))) pushFace(x, y, z, 0, tTop, 1.0);
              if (shouldDrawFace(b, this.getBlock(x, y - 1, z))) pushFace(x, y, z, 1, tBot, 0.55);
              if (shouldDrawFace(b, this.getBlock(x, y, z + 1))) pushFace(x, y, z, 2, tSide, 0.85);
              if (shouldDrawFace(b, this.getBlock(x, y, z - 1))) pushFace(x, y, z, 3, tSide, 0.78);
              if (shouldDrawFace(b, this.getBlock(x + 1, y, z))) pushFace(x, y, z, 4, tSide, 0.90);
              if (shouldDrawFace(b, this.getBlock(x - 1, y, z))) pushFace(x, y, z, 5, tSide, 0.72);
            }
          }
        }

        let chunk = this.chunks.get(key);
        if (!chunk) {
          chunk = { buf: gl.createBuffer(), count: 0 };
          this.chunks.set(key, chunk);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, chunk.buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
        chunk.count = verts.length / 6;
      }

      this.dirtyChunks.clear();
    }

    // DDA Raycast to find targeted voxel + placement face normal
    raycast(maxDist = 6.0) {
      const p = this.player;
      const ox = p.x, oy = p.y + 1.62, oz = p.z;
      const cp = Math.cos(p.pitch);
      const dx = -Math.sin(p.yaw) * cp;
      const dy = Math.sin(p.pitch);
      const dz = -Math.cos(p.yaw) * cp;

      let prevX = Math.floor(ox), prevY = Math.floor(oy), prevZ = Math.floor(oz);
      const step = 0.06;
      for (let t = 0.15; t <= maxDist; t += step) {
        const rx = ox + dx * t;
        const ry = oy + dy * t;
        const rz = oz + dz * t;
        const bx = Math.floor(rx), by = Math.floor(ry), bz = Math.floor(rz);
        if (bx !== prevX || by !== prevY || bz !== prevZ) {
          const b = this.getBlock(bx, by, bz);
          if (b !== BLOCKS.AIR && b !== BLOCKS.WATER && b !== BLOCKS.LAVA) {
            return { x: bx, y: by, z: bz, px: prevX, py: prevY, pz: prevZ, block: b };
          }
          prevX = bx; prevY = by; prevZ = bz;
        }
      }
      return null;
    }

    // Raycast against mobs
    raycastEntity(maxDist = 5.5) {
      const p = this.player;
      const ox = p.x, oy = p.y + 1.62, oz = p.z;
      const cp = Math.cos(p.pitch);
      const dx = -Math.sin(p.yaw) * cp;
      const dy = Math.sin(p.pitch);
      const dz = -Math.cos(p.yaw) * cp;

      let best = null;
      let bestD = maxDist;
      for (const e of this.entities) {
        if (e.type !== 'mob') continue;
        const ex = e.x - ox, ey = (e.y + 0.9) - oy, ez = e.z - oz;
        const proj = ex * dx + ey * dy + ez * dz;
        if (proj < 0.3 || proj > bestD) continue;
        const perp = Math.hypot(ex - dx * proj, ey - dy * proj, ez - dz * proj);
        if (perp < 0.75) {
          bestD = proj;
          best = e;
        }
      }
      return best;
    }

    actionBreak() {
      // First check if targeting a mob/target
      const mob = this.raycastEntity(5.5);
      if (mob) {
        mob.hp -= 1;
        mob.flash = 0.25;
        window.zeysxSound.hit();
        if (mob.hp <= 0) {
          const idx = this.entities.indexOf(mob);
          if (idx >= 0) this.entities.splice(idx, 1);
          window.zeysxSound.coin();
          if (this.mode === 'minigame') {
            this.modeState.arenaScore = (this.modeState.arenaScore || 0) + 100;
            this.notify(`🎯 Hedef Vuruldu! +100 Puan (+35 Altın)`);
            this.addCoins(35);
            setTimeout(() => {
              if (this.mode === 'minigame') {
                this.spawnArenaTarget(12 + Math.random() * 12, 11.2, 41 + Math.random() * 5);
              }
            }, 2200);
          } else {
            this.modeState.kills = (this.modeState.kills || 0) + 1;
            this.notify(`⚔️ Düşman Muhafız Yenildi! +50 Altın`);
            this.addCoins(50);
            setTimeout(() => {
              if (this.mode === 'faction') {
                this.spawnArenaTarget(30 + Math.random() * 9, 10, 28 + Math.random() * 9, 'raider');
              }
            }, 5000);
          }
        }
        return;
      }

      const hit = this.raycast(6.0);
      if (!hit) return;
      const meta = BLOCK_META[hit.block];
      if (!meta || meta.unbreakable) {
        this.notify('⛔ Katman Kayası kırılamaz!');
        return;
      }

      // If TNT broken? Ignite it instead!
      if (hit.block === BLOCKS.TNT) {
        this.igniteTNT(hit.x, hit.y, hit.z);
        return;
      }

      this.setBlock(hit.x, hit.y, hit.z, BLOCKS.AIR);
      window.zeysxSound.breakBlock();
      if (this.cb.onBlockMined) this.cb.onBlockMined(hit.block, meta);

      if (meta.coins) {
        this.addCoins(meta.coins);
        window.zeysxSound.coin();
        this.notify(`💎 ${meta.name} kazıldı! +${meta.coins} Altın`);
      }

      // Skyblock Cobblestone Generator Mechanic!
      if (this.mode === 'skyblock' && hit.block === BLOCKS.COBBLE) {
        const adjWater = this.hasNeighbor(hit.x, hit.y, hit.z, BLOCKS.WATER);
        const adjLava = this.hasNeighbor(hit.x, hit.y, hit.z, BLOCKS.LAVA);
        if (adjWater && adjLava) {
          this.modeState.cobbleMined = (this.modeState.cobbleMined || 0) + 1;
          this.addCoins(5);
          this.cobbleRegenTimers.push({ x: hit.x, y: hit.y, z: hit.z, t: 0.65 });
          if (this.modeState.cobbleMined === 1) {
            this.notify('⛏️ Kırıktaş Jeneratörü aktif! Otomatik yenileniyor...');
          }
        }
      }

      if (this.mode === 'skyblock') this.recalcIslandLevel();
    }

    actionPlace() {
      const hit = this.raycast(6.0);
      if (!hit) return;

      // Interact with Chest
      if (hit.block === BLOCKS.CHEST) {
        const key = `${hit.x},${hit.y},${hit.z}`;
        if (this.openedChests.has(key)) {
          this.notify('📦 Bu sandık zaten yağmalandı!');
        } else {
          this.openedChests.add(key);
          window.zeysxSound.coin();
          const reward = this.mode === 'faction' ? 250 : 150;
          this.addCoins(reward);
          this.notify(`🎁 Sandık Açıldı! +${reward} Zeysx Altın kazandın!`);
          if (this.mode === 'faction') this.modeState.raidsDone = (this.modeState.raidsDone || 0) + 1;
        }
        return;
      }

      // Interact with TNT -> Ignite!
      if (hit.block === BLOCKS.TNT) {
        this.igniteTNT(hit.x, hit.y, hit.z);
        return;
      }

      const bId = this.hotbar[this.selectedSlot];
      if (!bId) return;

      // Don't place inside player body
      const px = this.player.x, py = this.player.y, pz = this.player.z;
      const inPlayer =
        hit.px + 1 > px - 0.3 && hit.px < px + 0.3 &&
        hit.py + 1 > py && hit.py < py + 1.8 &&
        hit.pz + 1 > pz - 0.3 && hit.pz < pz + 0.3;
      if (inPlayer) return;

      if (this.inBounds(hit.px, hit.py, hit.pz)) {
        this.setBlock(hit.px, hit.py, hit.pz, bId);
        window.zeysxSound.placeBlock();
        if (this.mode === 'skyblock') this.recalcIslandLevel();
      }
    }

    igniteTNT(x, y, z) {
      this.setBlock(x, y, z, BLOCKS.AIR);
      this.entities.push({
        type: 'tnt',
        x: x + 0.5,
        y: y + 0.5,
        z: z + 0.5,
        fuse: 2.2
      });
      window.zeysxSound.fuse();
      this.notify('🧨 TNT ateşlendi! Uzaklaş!');
    }

    explodeTNT(cx, cy, cz) {
      window.zeysxSound.explode();
      const r = 3.6;
      const rx = Math.round(cx), ry = Math.round(cy), rz = Math.round(cz);
      for (let x = rx - 4; x <= rx + 4; x++) {
        for (let y = ry - 4; y <= ry + 4; y++) {
          for (let z = rz - 4; z <= rz + 4; z++) {
            const d = Math.hypot(x - cx, y - cy, z - cz);
            if (d <= r) {
              const b = this.getBlock(x, y, z);
              const m = BLOCK_META[b];
              if (b !== BLOCKS.AIR && m && m.blastRes < 50) {
                if (b === BLOCKS.TNT) {
                  this.igniteTNT(x, y, z);
                } else {
                  this.setBlock(x, y, z, BLOCKS.AIR);
                }
              }
            }
          }
        }
      }
      // Damage nearby mobs
      for (let i = this.entities.length - 1; i >= 0; i--) {
        const e = this.entities[i];
        if (e.type === 'mob' && Math.hypot(e.x - cx, e.y - cy, e.z - cz) < 5.5) {
          this.entities.splice(i, 1);
          this.addCoins(50);
        }
      }
    }

    hasNeighbor(x, y, z, blockId) {
      return (
        this.getBlock(x + 1, y, z) === blockId ||
        this.getBlock(x - 1, y, z) === blockId ||
        this.getBlock(x, y, z + 1) === blockId ||
        this.getBlock(x, y, z - 1) === blockId
      );
    }

    triggerModeQuickAction() {
      if (this.mode === 'towny') {
        const cx = Math.floor(this.player.x / this.CS);
        const cz = Math.floor(this.player.z / this.CS);
        const key = `${cx},${cz}`;
        if (this.claimedChunks.has(key)) {
          this.notify(`🏰 Bu bölge (${key}) zaten kasabana ait!`);
        } else {
          this.claimedChunks.add(key);
          this.modeState.claims = this.claimedChunks.size;
          // Place Emerald boundary marker
          const bx = Math.floor(this.player.x);
          const bz = Math.floor(this.player.z);
          const by = Math.floor(this.player.y);
          this.setBlock(bx, by, bz, BLOCKS.EMERALD_BLOCK);
          window.zeysxSound.coin();
          this.notify(`🏰 Yeni Arazi Sahiplenildi! Toplam Claim: ${this.modeState.claims}`);
        }
      } else if (this.mode === 'skyblock') {
        const [sx, sy, sz] = this.modeState.spawn;
        this.spawnPlayer(sx, sy, sz, 0);
        this.notify('🏝️ Ada merkezine ışınlandın! (/is)');
      } else if (this.mode === 'minigame') {
        const [sx, sy, sz] = this.modeState.spawn;
        this.modeState.checkpoint = [...this.modeState.spawn];
        this.modeState.parkourActive = false;
        this.modeState.parkourTime = 0;
        this.spawnPlayer(sx, sy, sz, -Math.PI / 2);
        this.notify('🏁 Parkur başlangıcına sıfırlandın!');
      } else if (this.mode === 'faction') {
        // Place & ignite a raiding TNT right in front of the player!
        const p = this.player;
        const tx = Math.floor(p.x - Math.sin(p.yaw) * 2.2);
        const tz = Math.floor(p.z - Math.cos(p.yaw) * 2.2);
        const ty = Math.floor(p.y);
        if (this.inBounds(tx, ty, tz)) {
          this.igniteTNT(tx, ty, tz);
        }
      }
    }

    runCommand(raw) {
      const cmd = raw.trim().toLowerCase();
      if (!cmd.startsWith('/')) {
        if (this.cb.onChat) this.cb.onChat(`${this.cb.getUsername ? this.cb.getUsername() : 'Oyuncu'}: ${raw}`);
        return;
      }
      if (cmd === '/help') {
        this.cb.onChat('Komutlar: /town claim, /is, /f tnt, /spawn, /time day, /time night');
      } else if (cmd.startsWith('/town claim') || cmd.startsWith('/f claim')) {
        this.triggerModeQuickAction();
      } else if (cmd === '/is' || cmd === '/spawn' || cmd === '/town spawn') {
        const [sx, sy, sz] = this.modeState.spawn || [32.5, 12, 32.5];
        this.spawnPlayer(sx, sy, sz, 0);
        this.notify('✨ Başlangıç noktasına ışınlandın!');
      } else if (cmd === '/f tnt') {
        this.selectedSlot = 0;
        this.hotbar[0] = BLOCKS.TNT;
        this.triggerModeQuickAction();
      } else if (cmd === '/time day') {
        this.timeOfDay = 0.25;
        this.notify('☀️ Zaman gündüz yapıldı!');
      } else if (cmd === '/time night') {
        this.timeOfDay = 0.78;
        this.notify('🌙 Zaman gece yapıldı!');
      } else {
        this.cb.onChat(`Bilinmeyen komut: ${cmd} (/help yaz)`);
      }
    }

    addCoins(amount) {
      if (this.cb.onAddCoins) this.cb.onAddCoins(amount);
    }

    notify(msg) {
      if (this.cb.onNotify) this.cb.onNotify(msg);
    }

    isSolidAt(x, y, z) {
      const b = this.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
      const m = BLOCK_META[b];
      return !!(m && m.solid);
    }

    collides(px, py, pz) {
      const r = 0.28;
      const h = 1.72;
      const xs = [px - r, px + r];
      const ys = [py + 0.02, py + 0.9, py + h];
      const zs = [pz - r, pz + r];
      for (const x of xs) {
        for (const y of ys) {
          for (const z of zs) {
            if (this.isSolidAt(x, y, z)) return true;
          }
        }
      }
      return false;
    }

    update(dt) {
      dt = Math.min(dt, 0.05);
      const p = this.player;

      if (this.dayCycle) {
        this.timeOfDay = (this.timeOfDay + dt * 0.004) % 1.0;
      }

      // Movement input (WASD + Touch Joystick)
      let fwd = 0, strafe = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) fwd += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) fwd -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) strafe += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) strafe -= 1;

      fwd += -this.joy.y;
      strafe += this.joy.x;
      const len = Math.hypot(fwd, strafe);
      if (len > 1) { fwd /= len; strafe /= len; }

      const inWater = this.getBlock(Math.floor(p.x), Math.floor(p.y + 0.5), Math.floor(p.z)) === BLOCKS.WATER;
      const inLava = this.getBlock(Math.floor(p.x), Math.floor(p.y + 0.2), Math.floor(p.z)) === BLOCKS.LAVA;

      const speed = (this.keys['ShiftLeft'] ? 3.2 : 5.4) * (inWater ? 0.6 : 1.0);
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);

      p.vx = (fx * fwd + rx * strafe) * speed;
      p.vz = (fz * fwd + rz * strafe) * speed;

      // Gravity & Jump
      if (inWater) {
        p.vy = Math.max(-2.5, p.vy - 9 * dt);
        if (this.keys['Space']) p.vy = 3.8;
      } else {
        p.vy -= 22 * dt;
        if (this.keys['Space'] && p.onGround) {
          p.vy = 8.1;
          p.onGround = false;
          window.zeysxSound.jump();
        }
      }

      // Axis-separated AABB collision
      const nx = p.x + p.vx * dt;
      if (!this.collides(nx, p.y, p.z)) p.x = nx;

      const nz = p.z + p.vz * dt;
      if (!this.collides(p.x, p.y, nz)) p.z = nz;

      const ny = p.y + p.vy * dt;
      if (!this.collides(p.x, ny, p.z)) {
        p.y = ny;
        p.onGround = false;
      } else {
        if (p.vy < 0) {
          p.y = Math.floor(ny) + 1.0;
          p.onGround = true;
        }
        p.vy = 0;
      }

      // Footsteps
      if (p.onGround && Math.hypot(p.vx, p.vz) > 1.2) {
        p.stepTimer += dt;
        if (p.stepTimer > 0.36) {
          p.stepTimer = 0;
          window.zeysxSound.step();
        }
      }

      // World boundaries & void/lava protection
      p.x = Math.max(1.2, Math.min(this.WX - 1.2, p.x));
      p.z = Math.max(1.2, Math.min(this.WZ - 1.2, p.z));

      if (p.y < -4 || inLava) {
        if (this.mode === 'minigame') {
          const [cx, cy, cz] = this.modeState.checkpoint || this.modeState.spawn;
          this.spawnPlayer(cx, cy, cz, -Math.PI / 2);
          this.notify('🔥 Lava düştün! Checkpoint noktasına döndün.');
        } else {
          const [sx, sy, sz] = this.modeState.spawn || [32.5, 14, 32.5];
          this.spawnPlayer(sx, sy, sz, 0);
          this.notify('✨ Başlangıç noktasına geri ışınlandın!');
        }
      }

      // Mode-specific ticks
      this.updateModeMechanics(dt);
      this.updateEntities(dt);
      this.rebuildDirtyChunks();
    }

    updateModeMechanics(dt) {
      const p = this.player;
      const under = this.getBlock(Math.floor(p.x), Math.floor(p.y - 0.15), Math.floor(p.z));

      if (this.mode === 'towny') {
        this.modeState.taxTimer += dt;
        if (this.modeState.taxTimer >= 12) {
          this.modeState.taxTimer = 0;
          const income = this.modeState.claims * 15;
          this.addCoins(income);
          this.notify(`💰 Kasaba Vergisi Toplandı: +${income} Altın`);
        }
      } else if (this.mode === 'skyblock') {
        for (let i = this.cobbleRegenTimers.length - 1; i >= 0; i--) {
          const item = this.cobbleRegenTimers[i];
          item.t -= dt;
          if (item.t <= 0) {
            if (this.getBlock(item.x, item.y, item.z) === BLOCKS.AIR) {
              this.setBlock(item.x, item.y, item.z, BLOCKS.COBBLE);
              window.zeysxSound.placeBlock();
            }
            this.cobbleRegenTimers.splice(i, 1);
          }
        }
      } else if (this.mode === 'minigame') {
        if (!this.modeState.parkourActive && p.x > 19.5 && p.z < 37) {
          this.modeState.parkourActive = true;
          this.modeState.parkourTime = 0;
          this.notify('⏱️ Lav Parkuru başladı! Koş!');
        }
        if (this.modeState.parkourActive) {
          this.modeState.parkourTime += dt;
          if (under === BLOCKS.GOLD_BLOCK) {
            const cpx = Math.floor(p.x) + 0.5;
            const cpy = Math.floor(p.y) + 0.4;
            const cpz = Math.floor(p.z) + 0.5;
            if (Math.hypot(cpx - this.modeState.checkpoint[0], cpz - this.modeState.checkpoint[2]) > 3) {
              this.modeState.checkpoint = [cpx, cpy, cpz];
              window.zeysxSound.coin();
              this.notify('🚩 Checkpoint kaydedildi!');
            }
          }
          if (under === BLOCKS.EMERALD_BLOCK && p.x > 49) {
            const t = Number(this.modeState.parkourTime.toFixed(2));
            this.modeState.parkourActive = false;
            if (!this.modeState.bestTime || t < this.modeState.bestTime) {
              this.modeState.bestTime = t;
            }
            window.zeysxSound.coin();
            this.addCoins(200);
            this.notify(`🏆 PARKUR TAMAMLANDI! Süre: ${t}s (+200 Altın)`);
            if (this.cb.onParkourRecord) this.cb.onParkourRecord(t);
          }
        }
      }
    }

    updateEntities(dt) {
      for (let i = this.entities.length - 1; i >= 0; i--) {
        const e = this.entities[i];
        if (e.type === 'tnt') {
          e.fuse -= dt;
          if (e.fuse <= 0) {
            this.entities.splice(i, 1);
            this.explodeTNT(e.x, e.y, e.z);
          }
        } else if (e.type === 'mob') {
          e.phase += dt * 1.9;
          e.x = e.homeX + Math.sin(e.phase) * 2.2;
          e.z = e.homeZ + Math.cos(e.phase * 0.7) * 1.6;
          if (e.flash > 0) e.flash -= dt;
        }
      }
    }

    drawBox(mvp, x, y, z, sx, sy, sz, rgba, wireframe = false) {
      const gl = this.gl;
      gl.useProgram(this.colorProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.colorProg, 'uMVP'), false, mvp);
      gl.uniform4fv(gl.getUniformLocation(this.colorProg, 'uColor'), rgba);

      const x0 = x, x1 = x + sx, y0 = y, y1 = y + sy, z0 = z, z1 = z + sz;
      let verts;
      if (wireframe) {
        verts = new Float32Array([
          x0,y0,z0, x1,y0,z0,  x1,y0,z0, x1,y0,z1,  x1,y0,z1, x0,y0,z1,  x0,y0,z1, x0,y0,z0,
          x0,y1,z0, x1,y1,z0,  x1,y1,z0, x1,y1,z1,  x1,y1,z1, x0,y1,z1,  x0,y1,z1, x0,y1,z0,
          x0,y0,z0, x0,y1,z0,  x1,y0,z0, x1,y1,z0,  x1,y0,z1, x1,y1,z1,  x0,y0,z1, x0,y1,z1
        ]);
      } else {
        verts = new Float32Array([
          // Front
          x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y0,z1, x1,y1,z1, x0,y1,z1,
          // Back
          x1,y0,z0, x0,y0,z0, x0,y1,z0, x1,y0,z0, x0,y1,z0, x1,y1,z0,
          // Left
          x0,y0,z0, x0,y0,z1, x0,y1,z1, x0,y0,z0, x0,y1,z1, x0,y1,z0,
          // Right
          x1,y0,z1, x1,y0,z0, x1,y1,z0, x1,y0,z1, x1,y1,z0, x1,y1,z1,
          // Top
          x0,y1,z1, x1,y1,z1, x1,y1,z0, x0,y1,z1, x1,y1,z0, x0,y1,z0,
          // Bottom
          x0,y0,z0, x1,y0,z0, x1,y0,z1, x0,y0,z0, x1,y0,z1, x0,y0,z1
        ]);
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW);
      const loc = gl.getAttribLocation(this.colorProg, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(wireframe ? gl.LINES : gl.TRIANGLES, 0, verts.length / 3);
    }

    render() {
      const gl = this.gl;
      if (!gl) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(this.canvas.clientWidth * dpr);
      const h = Math.floor(this.canvas.clientHeight * dpr);
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      gl.viewport(0, 0, w, h);

      // Sky color & sunlight based on timeOfDay
      const sunAngle = Math.sin(this.timeOfDay * Math.PI * 2);
      const dayFactor = Math.max(0.28, Math.min(1.0, sunAngle * 0.65 + 0.65));
      let skyR = 0.08 + 0.36 * dayFactor;
      let skyG = 0.14 + 0.56 * dayFactor;
      let skyB = 0.28 + 0.68 * dayFactor;
      if (this.mode === 'faction') {
        skyR *= 0.85; skyG *= 0.68; skyB *= 0.92;
      } else if (this.mode === 'minigame') {
        skyR = 0.36; skyG = 0.22; skyB = 0.34;
      }

      gl.clearColor(skyR, skyG, skyB, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const p = this.player;
      const ex = p.x, ey = p.y + 1.62, ez = p.z;
      const cp = Math.cos(p.pitch);
      const cx = ex - Math.sin(p.yaw) * cp;
      const cy = ey + Math.sin(p.pitch);
      const cz = ez - Math.cos(p.yaw) * cp;

      const proj = Mat4.perspective((this.fov * Math.PI) / 180, w / Math.max(1, h), 0.1, 110);
      const view = Mat4.lookAt(ex, ey, ez, cx, cy, cz);
      const mvp = Mat4.multiply(proj, view);

      // Draw voxel chunks
      gl.useProgram(this.prog);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.prog, 'uMVP'), false, mvp);
      gl.uniform3f(gl.getUniformLocation(this.prog, 'uFogColor'), skyR, skyG, skyB);
      gl.uniform1f(gl.getUniformLocation(this.prog, 'uSun'), dayFactor);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(gl.getUniformLocation(this.prog, 'uTex'), 0);

      const aPos = gl.getAttribLocation(this.prog, 'aPos');
      const aUv = gl.getAttribLocation(this.prog, 'aUv');
      const aShade = gl.getAttribLocation(this.prog, 'aShade');
      gl.enableVertexAttribArray(aPos);
      gl.enableVertexAttribArray(aUv);
      gl.enableVertexAttribArray(aShade);

      for (const chunk of this.chunks.values()) {
        if (chunk.count === 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, chunk.buf);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 24, 12);
        gl.vertexAttribPointer(aShade, 1, gl.FLOAT, false, 24, 20);
        gl.drawArrays(gl.TRIANGLES, 0, chunk.count);
      }

      gl.disableVertexAttribArray(aUv);
      gl.disableVertexAttribArray(aShade);

      // Draw entities (primed TNT & mobs)
      for (const e of this.entities) {
        if (e.type === 'tnt') {
          const flash = Math.floor(e.fuse * 10) % 2 === 0;
          const s = 0.9 + (flash ? 0.08 : 0);
          this.drawBox(mvp, e.x - s / 2, e.y - s / 2, e.z - s / 2, s, s, s, flash ? [1, 1, 1, 1] : [0.9, 0.15, 0.15, 1]);
        } else if (e.type === 'mob') {
          const bodyCol = e.flash > 0 ? [1, 0.25, 0.25, 1] : (e.kind === 'raider' ? [0.55, 0.12, 0.72, 1] : [0.95, 0.45, 0.1, 1]);
          const headCol = e.flash > 0 ? [1, 0.6, 0.6, 1] : (e.kind === 'raider' ? [0.2, 0.75, 0.35, 1] : [0.98, 0.85, 0.2, 1]);
          this.drawBox(mvp, e.x - 0.32, e.y, e.z - 0.32, 0.64, 1.15, 0.64, bodyCol);
          this.drawBox(mvp, e.x - 0.28, e.y + 1.15, e.z - 0.28, 0.56, 0.56, 0.56, headCol);
        }
      }

      // Draw targeted block wireframe
      const hit = this.raycast(6.0);
      if (hit) {
        this.drawBox(mvp, hit.x - 0.006, hit.y - 0.006, hit.z - 0.006, 1.012, 1.012, 1.012, [0.05, 0.05, 0.08, 0.85], true);
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = (now - last) / 1000;
        last = now;
        this._frames++;
        this._fpsTimer += dt;
        if (this._fpsTimer >= 0.5) {
          this.fps = Math.round(this._frames / this._fpsTimer);
          this._frames = 0;
          this._fpsTimer = 0;
          if (this.cb.onHudTick) this.cb.onHudTick(this);
        }
        this.update(dt);
        this.render();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.keys = {};
      this.joy = { x: 0, y: 0 };
    }
  }

  window.ZEYSX_BLOCKS = BLOCKS;
  window.ZEYSX_BLOCK_META = BLOCK_META;
  window.VoxelEngine = VoxelEngine;
})();
