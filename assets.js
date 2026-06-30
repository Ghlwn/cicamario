

const ASSETS = {

  chars: {
    cica: { label: 'Cica', palette: { hat:'#e03030', shirt:'#e03030', skin:'#ffd6a5', pants:'#1a3aab', hair:'#4a2c0a', shoe:'#4a2c0a', btn:'#ff6b6b' } },
  },

  customSprites: {
    cica: {
      idle: 'img/idle.png',
      walk: 'img/walk.png',
      jump: 'img/jump.png'
    },
  },
  
  customImages: {
    // Backgrounds
    background: null, 
    hills: null,      

    // Tiles (Ground, Platform, Brick, QBlock, Pipe)
    ground: 'img/ground.png',
    platform: null,
    brick: 'img/brick.png',
    qBlock: 'img/box.png',
    qBlockHit: null,
    pipe: null,

    // Collectibles (Coin, Cake, Gift, Star, Balloon, Candle)
    coin: null,
    cake: null,
    gift: null,
    star: null,
    balloon: null,
    candle: null,

    // Enemies (Goomba, Spike)
    goomba: 'img/enemy 1.png',
    spike: 'img/spike.png',
    boss: 'img/boss.png',
    tiang: 'img/tiang.png',
    flag: 'img/flag.png'
  },
  /* ─────────────────────────────────────────────────────────── */

  /* ── TILE / LEVEL CONFIG ── */
  tiles: {
    ground:   { color: '#5a3e10', top: '#7aaf30', border: '#3d2808' },
    platform: { color: '#c8830e', top: '#e0a030', border: '#8b5e08' },
    brick:    { color: '#c86020', lines: '#8b3a10' },
    qBlock:   { color: '#e8a010', shine: '#fff4a0', border: '#8b5e00' },
    pipe:     { color: '#1a8a1a', dark: '#0f5a0f', rim: '#22bb22' },
  },

  /* ── COLLECTIBLE ICONS ── */
  collectibles: {
    coin:    '🪙',
    cake:    '🎂',
    gift:    '🎁',
    star:    '⭐',
    balloon: '🎈',
    candle:  '🕯️',
  },

  /* ── ENEMY ICONS ── */
  enemies: {
    goomba: { emoji: '🍄', color: '#a05020' },
    spike:  { emoji: '🌵', color: '#2a8a2a' },
  },
};

/* ── Pixel Art Draw Functions ─────────────────────────────── */

// Container untuk objek Image custom sprite yang dimuat
const charImages = {};
const gameImages = {};

// Fungsi untuk memuat sprite gambar custom
function loadCustomSprites() {
  if (!ASSETS.customSprites) return;
  Object.keys(ASSETS.customSprites).forEach(charId => {
    const src = ASSETS.customSprites[charId];
    if (src) {
      if (typeof src === 'string') {
        const img = new Image();
        img.src = src;
        img.onload = () => {
          charImages[charId] = img;
          if (typeof renderCharacterPreviews === 'function') {
            renderCharacterPreviews();
          }
        };
        img.onerror = () => {
          console.warn(`Gagal memuat sprite custom untuk "${charId}" dari: ${src}`);
        };
      } else if (typeof src === 'object') {
        charImages[charId] = {};
        Object.keys(src).forEach(key => {
          const path = src[key];
          if (path) {
            const img = new Image();
            img.src = path;
            img.onload = () => {
              charImages[charId][key] = img;
              if (key === 'idle' && typeof renderCharacterPreviews === 'function') {
                renderCharacterPreviews();
              }
            };
            img.onerror = () => {
              console.warn(`Gagal memuat sprite custom "${key}" untuk "${charId}" dari: ${path}`);
            };
          }
        });
      }
    }
  });
}

// Fungsi untuk memuat gambar custom game (background, tiles, enemy, dll)
function loadCustomImages() {
  if (!ASSETS.customImages) return;
  Object.keys(ASSETS.customImages).forEach(key => {
    const src = ASSETS.customImages[key];
    if (src) {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        gameImages[key] = img;
      };
      img.onerror = () => {
        console.warn(`Gagal memuat gambar custom untuk "${key}" dari: ${src}`);
      };
    }
  });
}

// Jalankan pemuatan sprite secara otomatis
loadCustomSprites();
loadCustomImages();


function drawCharPixelArt(ctx, cx, cy, pal, opts = {}, charId = null) {
  const { facing = 1, jumping = false, hit = false, moving = false, frameCount = 0 } = opts;

  // JIKA ADA SPRITE CUSTOM DAN SUDAH SELESAI DIMUAT
  if (charId && charImages[charId]) {
    const custom = charImages[charId];
    
    // 1. JIKA MENGGUNAKAN SINGLE IMAGE SPRITESHEET (Original)
    if (custom instanceof HTMLImageElement) {
      const totalFrames = 3;
      const frameWidth = custom.width / totalFrames;
      const frameHeight = custom.height;

      let frameIndex = 0;
      if (jumping) {
        frameIndex = 2; // Frame lompat
      } else if (moving) {
        const cycle = opts.walkCycle !== undefined ? opts.walkCycle : (frameCount / 8);
        frameIndex = Math.floor(cycle) % 2; // Bergantian frame 0 dan 1
      } else {
        frameIndex = 0; // Frame diam
      }

      const dw = 48;
      const dh = 72;
      const dx = Math.round(cx - dw / 2);
      const dy = Math.round(cy - dh);

      ctx.save();
      
      // Efek kedip transparan jika sedang terkena hit (invulnerable)
      if (hit && Math.floor(frameCount / 4) % 2 === 0) {
        ctx.globalAlpha = 0.3;
      }

      // Gambar sprite
      if (facing === -1) {
        // Balik secara horizontal jika menghadap kiri
        ctx.translate(cx, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(
          custom,
          frameIndex * frameWidth, 0, frameWidth, frameHeight,
          -dw / 2, dy, dw, dh
        );
      } else {
        ctx.drawImage(
          custom,
          frameIndex * frameWidth, 0, frameWidth, frameHeight,
          dx, dy, dw, dh
        );
      }
      
      ctx.restore();
      return;
    } 
    // 2. JIKA MENGGUNAKAN MULTIPLE IMAGES (Objek Frame Terpisah)
    else if (typeof custom === 'object') {
      let activeImg = null;
      let totalFrames = 1;
      let frameIndex = 0;

      if (jumping) {
        activeImg = custom.jump || custom.idle;
        totalFrames = custom.jump ? 2 : 1; // jump.png has 2 frames
        if (custom.jump && totalFrames === 2) {
          // If vy >= 0 (falling), show frame 1, else (rising) show frame 0
          frameIndex = (opts.vy !== undefined && opts.vy >= 0) ? 1 : 0;
        } else {
          frameIndex = Math.floor(frameCount / 6) % totalFrames;
        }
      } else if (moving) {
        activeImg = custom.walk || custom.idle;
        totalFrames = custom.walk ? 4 : 1; // walk.png has 4 frames
        const cycle = opts.walkCycle !== undefined ? opts.walkCycle : (frameCount / 6);
        frameIndex = Math.floor(cycle) % totalFrames;
      } else {
        activeImg = custom.idle;
        totalFrames = 1;
        frameIndex = 0;
      }

      if (activeImg && activeImg.complete && activeImg.naturalWidth !== 0) {
        const frameWidth = activeImg.width / totalFrames;
        const frameHeight = activeImg.height;

        const dw = 48;
        const dh = 72;
        const dx = Math.round(cx - dw / 2);
        const dy = Math.round(cy - dh);

        ctx.save();
        if (hit && Math.floor(frameCount / 4) % 2 === 0) {
          ctx.globalAlpha = 0.3;
        }

        if (facing === -1) {
          ctx.translate(cx, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(
            activeImg,
            frameIndex * frameWidth, 0, frameWidth, frameHeight,
            -dw / 2, dy, dw, dh
          );
        } else {
          ctx.drawImage(
            activeImg,
            frameIndex * frameWidth, 0, frameWidth, frameHeight,
            dx, dy, dw, dh
          );
        }
        ctx.restore();
        return;
      }
    }
  }

  // JIKA TIDAK ADA SPRITE CUSTOM, GUNAKAN FALLBACK PIXEL ART DEFAULT
  const p = 4; // pixel size
  const pw = 12 * p; // total pixel width
  const ph = 18 * p; // total pixel height
  const ox = Math.round(cx - pw / 2);
  const oy = Math.round(cy - ph);

  const skin  = hit ? '#ff4444' : pal.skin;
  const shirt = pal.shirt;
  const hat   = pal.hat;
  const hair  = pal.hair;
  const pants = pal.pants;
  const shoe  = pal.shoe;

  function px(gx, gy, color) {
    ctx.fillStyle = color;
    // mirror if facing left
    const rx = facing === -1 ? (11 - gx) : gx;
    ctx.fillRect(ox + rx * p, oy + gy * p, p, p);
  }

  // Hat (rows 0-2)
  [[3,0],[4,0],[5,0],[6,0],[7,0],[8,0],
   [2,1],[3,1],[4,1],[5,1],[6,1],[7,1],[8,1],[9,1],
   [2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],[9,2]].forEach(([x,y])=>px(x,y,hat));

  // Hat band
  [[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],[10,3]].forEach(([x,y])=>px(x,y,'#fff'));

  // Hair row 4
  [[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[8,4],[9,4],[10,4]].forEach(([x,y])=>px(x,y,hair));

  // Face (rows 5-8)
  [[2,5],[3,5],[4,5],[5,5],[6,5],[7,5],[8,5],[9,5],
   [1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6],[10,6],
   [1,7],[2,7],[3,7],[4,7],[5,7],[6,7],[7,7],[8,7],[9,7],[10,7],
   [2,8],[3,8],[4,8],[5,8],[6,8],[7,8],[8,8],[9,8]].forEach(([x,y])=>px(x,y,skin));
  // Eyes
  [[4,6],[7,6]].forEach(([x,y])=>px(x,y,'#222'));
  // Smile / mouth
  [[4,8],[5,8],[6,8],[7,8]].forEach(([x,y])=>px(x,y,hit ? '#ff0000' : '#d06050'));
  // Nose
  px(5,7,'#e09070');

  // Mustache
  [[3,7],[4,7],[5,7],[6,7],[7,7],[8,7],[9,7]].forEach(([x,y])=>px(x,y,hair));
  // Re-draw skin behind mustache area
  [[4,7],[5,7],[6,7],[7,7]].forEach(([x,y])=>px(x,y,skin));

  // Shirt / body (rows 9-12)
  [[3,9],[4,9],[5,9],[6,9],[7,9],[8,9],
   [2,10],[3,10],[4,10],[5,10],[6,10],[7,10],[8,10],[9,10],
   [2,11],[3,11],[4,11],[5,11],[6,11],[7,11],[8,11],[9,11],
   [3,12],[4,12],[5,12],[6,12],[7,12],[8,12]].forEach(([x,y])=>px(x,y,shirt));

  // Overalls button
  px(5,10,pal.btn); px(6,10,pal.btn);

  // Arms
  [[1,9],[1,10],[1,11],[10,9],[10,10],[10,11]].forEach(([x,y])=>px(x,y,skin));
  // Hands
  [[0,11],[0,12],[11,11],[11,12]].forEach(([x,y])=>px(x,y,skin));

  // Legs / pants (rows 13-15)
  const legOff = jumping ? -1 : 0;
  [[3,13],[4,13],[5,13],[6,13],[7,13],[8,13],
   [3,14],[4,14],[7,14],[8,14],
   [3,15],[4,15],[7,15],[8,15]].forEach(([x,y])=>px(x,y+legOff,pants));

  // Shoes
  [[2,16],[3,16],[4,16],[5,16],[7,16],[8,16],[9,16]].forEach(([x,y])=>px(x,y+legOff,shoe));
}

/**
 * Draw pixel-art character on a small preview canvas (48x48).
 */
function drawCharPreview(canvasEl, charId) {
  const pal = ASSETS.chars[charId].palette;
  const w = 48, h = 48;
  canvasEl.width = w; canvasEl.height = h;
  const pctx = canvasEl.getContext('2d');
  pctx.clearRect(0, 0, w, h);
  // Scale down to fit 48x48
  pctx.save();
  pctx.scale(w / (12*4), h / (18*4));
  drawCharPixelArt(pctx, 12*4/2, 18*4, pal, { facing: 1 }, charId);
  pctx.restore();
}

/* ── Tile Draw Functions ─────────────────────────────────── */

function drawGroundTile(ctx, x, y, w, h) {
  if (gameImages.ground && gameImages.ground.complete && gameImages.ground.naturalWidth !== 0) {
    ctx.drawImage(gameImages.ground, x, y, w, h);
  } else {
    const t = ASSETS.tiles.ground;
    ctx.fillStyle = t.color;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = t.top;
    ctx.fillRect(x, y, w, 6);
    // simple texture lines
    ctx.fillStyle = t.border;
    ctx.fillRect(x, y + h - 2, w, 2);
  }
}

function drawPlatformTile(ctx, x, y, w, h) {
  if (gameImages.platform && gameImages.platform.complete && gameImages.platform.naturalWidth !== 0) {
    ctx.drawImage(gameImages.platform, x, y, w, h);
  } else {
    const t = ASSETS.tiles.platform;
    ctx.fillStyle = t.color;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = t.top;
    ctx.fillRect(x, y, w, 5);
    // brick pattern
    ctx.fillStyle = t.border;
    for (let bx = 0; bx < w; bx += 20) {
      ctx.fillRect(x + bx, y + 6, 1, h - 6);
    }
    ctx.fillRect(x, y + h * 0.5, w, 1);
  }
}

function drawBrickTile(ctx, x, y, w, h) {
  if (gameImages.brick && gameImages.brick.complete && gameImages.brick.naturalWidth !== 0) {
    ctx.drawImage(gameImages.brick, x, y, w, h);
  } else {
    const t = ASSETS.tiles.brick;
    ctx.fillStyle = t.color;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = t.lines;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }
}

function drawQBlock(ctx, x, y, size, hit) {
  if (hit && gameImages.qBlockHit && gameImages.qBlockHit.complete && gameImages.qBlockHit.naturalWidth !== 0) {
    ctx.drawImage(gameImages.qBlockHit, x, y, size, size);
  } else if (!hit && gameImages.qBlock && gameImages.qBlock.complete && gameImages.qBlock.naturalWidth !== 0) {
    ctx.drawImage(gameImages.qBlock, x, y, size, size);
  } else {
    const t = ASSETS.tiles.qBlock;
    ctx.fillStyle = hit ? '#888' : t.color;
    ctx.fillRect(x, y, size, size);
    if (!hit) {
      ctx.fillStyle = t.shine;
      ctx.fillRect(x+2, y+2, 6, 6);
      ctx.fillStyle = '#000';
      ctx.font = `bold ${size*0.5}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x + size/2, y + size/2 + 1);
    }
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, size, size);
  }
}

function drawPipe(ctx, x, y, w, h) {
  if (gameImages.pipe && gameImages.pipe.complete && gameImages.pipe.naturalWidth !== 0) {
    ctx.drawImage(gameImages.pipe, x, y, w, h);
  } else {
    const t = ASSETS.tiles.pipe;
    // shaft
    ctx.fillStyle = t.color;
    ctx.fillRect(x + 4, y + 20, w - 8, h - 20);
    ctx.fillStyle = t.dark;
    ctx.fillRect(x + 4, y + 20, 6, h - 20);
    // rim
    ctx.fillStyle = t.rim;
    ctx.fillRect(x, y, w, 20);
    ctx.fillStyle = t.dark;
    ctx.fillRect(x, y, 6, 20);
    ctx.strokeStyle = '#0a3a0a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, 20);
  }
}

function drawEnemy(ctx, enemy) {
  const sz = enemy.size;
  ctx.save();
  ctx.translate(enemy.x + sz/2, enemy.y + sz/2);
  if (enemy.squish > 0) ctx.scale(1 + enemy.squish * 0.5, 1 - enemy.squish);
  
  const customImg = gameImages[enemy.type];
  if (customImg && customImg.complete && customImg.naturalWidth !== 0) {
    ctx.drawImage(customImg, -sz/2, -sz/2, sz, sz);
  } else {
    ctx.font = `${sz}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ASSETS.enemies[enemy.type].emoji, 0, 0);
  }
  ctx.restore();
}

function drawCollectible(ctx, item, frame) {
  ctx.save();
  ctx.translate(item.x + item.size/2, item.y + item.size/2);
  const bob = Math.sin(frame * 0.06 + item.phase) * 3;
  ctx.translate(0, bob);
  
  const customImg = gameImages[item.type];
  if (customImg && customImg.complete && customImg.naturalWidth !== 0) {
    ctx.drawImage(customImg, -item.size/2, -item.size/2, item.size, item.size);
  } else {
    ctx.font = `${item.size}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ASSETS.collectibles[item.type], 0, 0);
  }
  ctx.restore();
}
