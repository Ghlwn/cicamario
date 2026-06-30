

const CANVAS_W = 800;
const CANVAS_H = 450;
const TILE_SIZE = 30;

// ── State ────────────────────────────────────────────────────
let state = 'start'; // start | playing | paused | gameover | win
let selectedChar = 'cica';
let score = 0;
let coins = 0;
let lives = 5;
let timeLeft = 300;
let timeTimer = 0;
let bestScore = parseInt(localStorage.getItem('bm_best') || '0');

// Camera
const camera = { x: 0, y: 0 };

// Canvas Setup
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
  const containerW = window.innerWidth;
  const containerH = window.innerHeight - 
                     document.getElementById('hud').offsetHeight - 
                     (document.querySelector('.mobile-pad').offsetHeight || 0);
  
  const scale = Math.min(containerW / CANVAS_W, containerH / CANVAS_H);
  
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  canvas.style.width = Math.floor(CANVAS_W * scale) + 'px';
  canvas.style.height = Math.floor(CANVAS_H * scale) + 'px';
}

// ── Player Object ────────────────────────────────────────────
const player = {
  x: 50,
  y: 300,
  vx: 0,
  vy: 0,
  width: 24,
  height: 36,
  grounded: false,
  facing: 1, // 1: right, -1: left
  hitTimer: 0,
  jumpPressed: false,
  moveDir: 0, // -1: left, 0: idle, 1: right
  
  // Customizable Physics Constants
  accel: 0.35,      // Slightly gentler acceleration
  friction: 0.82,   // Quicker stop (reduces slipperiness)
  maxSpeed: 2.5,    // Slower top speed to read animations better
  jumpForce: -11.5, // Slightly lower, gentler jump force
  gravity: 0.25,     // Lighter gravity so the arc is soft and legible
  bounceForce: -7.0,// Bounce force when stomp enemy
  walkCycle: 0,     // For animation timing based on movement speed

  reset() {
    this.x = 50;
    this.y = 300;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.facing = 1;
    this.hitTimer = 0;
    this.walkCycle = 0;
  },

  update() {
    // Apply gravity
    this.vy += this.gravity; // gravity
    if (this.vy > 12) this.vy = 12; // terminal velocity

    // Horizontal movement (controls)
    const accel = this.accel;
    const friction = this.friction;
    
    if (this.moveDir !== 0) {
      this.vx += this.moveDir * accel;
      this.facing = this.moveDir;
    } else {
      this.vx *= friction;
    }

    // Speed limits
    const maxSpeed = this.maxSpeed;
    if (this.vx > maxSpeed) this.vx = maxSpeed;
    if (this.vx < -maxSpeed) this.vx = -maxSpeed;
    if (Math.abs(this.vx) < 0.1) this.vx = 0;

    // Accumulate walk cycle for walking animation based on actual speed
    if (this.grounded && Math.abs(this.vx) > 0.1) {
      this.walkCycle += Math.abs(this.vx) * 0.15;
    } else if (!this.grounded) {
      // Keep walk cycle frozen in mid-air
    } else {
      this.walkCycle = 0; // reset to idle
    }

    // Hit flashing
    if (this.hitTimer > 0) this.hitTimer--;

    // Move step-by-step for simple solid collision
    this.x += this.vx;
    handleHorizontalCollisions();

    this.y += this.vy;
    this.grounded = false;
    handleVerticalCollisions();

    // Out of bounds (falling into pit)
    if (this.y > CANVAS_H + 50) {
      die();
    }
  },

  draw() {
    const pal = ASSETS.chars[selectedChar].palette;
    const isHit = this.hitTimer > 0 && Math.floor(this.hitTimer / 4) % 2 === 0;
    
    ctx.save();
    // Translate player location relative to camera
    const px = Math.round(this.x - camera.x);
    const py = Math.round(this.y - camera.y);
    
    drawCharPixelArt(ctx, px + this.width / 2, py + this.height, pal, {
      facing: this.facing,
      jumping: !this.grounded,
      hit: isHit,
      moving: Math.abs(this.vx) > 0.1,
      walkCycle: this.walkCycle,
      vy: this.vy,
      frameCount: frameCount
    }, selectedChar);
    ctx.restore();
  }
};

// ── Level / Map Data ─────────────────────────────────────────
// Simple grid-based map for 1 level.
// G = Ground block, B = Brick, Q = Question block, P = Platform, | = Pipe, F = Flagpole, C = Castle
const LEVEL_GRID = [
  // Row 0
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  ",

  // Row 1
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  ",

  // Row 2
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  ",

  // Row 3
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "            c                                     " +
  "                                   s              ",

  // Row 4
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "              g   c                               " +
  "                                                  " +
  "                                                  " +
  "          g   g                                   " +
  "                                 b   b         f  ",

  // Row 5
  "                                                  " +
  "                                                  " +
  "              s                                   " +
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "        b       b                                 " +
  "                               o   o   o       F  ",

  // Row 6
  "                                                  " +
  "                                                  " +
  "                                                  " +
  "          P P P P P P P                           " +
  "                                                  " +
  "                                                  " +
  "            B                                     " +
  "                                               F  ",

  // Row 7
  "        o o o                                     " +
  "                                                  " +
  "              b   P P P                           " +
  "                                                  " +
  "                                                  " +
  "        P P P                 P P P               " +
  "      k   B B B   k                               " +
  "                                               F  ",

  // Row 8
  "                                                  " +
  "            o o o o                               " +
  "                                                  " +
  "                                                  " +
  "        P P P P P                                 " +
  "                                                  " +
  "        B B B B B                                 " +
  "                                               F  ",

  // Row 9
  "          Q B Q                                   " +
  " P P P                                            " +
  "         P P P                                    " +
  "        B               B B B B B B B             " +
  "                      Q B Q B Q                   " +
  "P P P                 P P P                       " +
  "      B B B B B B B                               " +
  "                                               F  ",

  // Row 10
  "                                                  " +
  "                                      |           " +
  "                                                  " +
  "       B                                          " +
  "                                                  " +
  "                                                  " +
  "    B B B B B B B B B                             " +
  "                                               F  ",

  // Row 11
  "                              |                   " +
  "                                |     |     |     " +
  "    P P P                                         " +
  "      B                                           " +
  "                                                  " +
  "                                                  " +
  "  B B B B B B B B B B B                           " +
  "                                               F  ",

  // Row 12
  "               e              |         e    x    " +
  "       x                        |     |  e  |  e  " +
  "                                    x         e   " +
  "     B        e           x    x    e             " +
  "            e                     x     x         " +
  "  x   x   e   x   x   x   e   x   x   x           " +
  "B B B B B B B B B B B B B                       H " +
  "B                                              F  ",

  // Row 13
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGGGG                    GGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGGG   GGGGGGG   GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG" +
  "GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG",

  // Row 14
  "G G G G G G G G G G G G G G G G G G G G G G G G G " +
  "G G G   G G G G G G G G G G G G G G G G G G G G G " +
  "G G G                                 G G G G G G " +
  "G G G G G G G G G G G G G G G G G G G G G G G G G " +
  "G G G     G G G     G G G G G G G G G G G G G G G " +
  "G G G G G G G G G G G G G G G G G G G G G G G G G " +
  "G G G G G G G G G G G G G G G G G G G G G G G G G " +
  "G G G G G G G G G G G G G G G G G G G G G G G G G "
];

const mapWidth = LEVEL_GRID[0].length * TILE_SIZE;

let tiles = [];
let collectibles = [];
let enemies = [];
let particles = [];
let fireworks = [];

let bossFightActive = false;
const bossFightCameraX = 9720;
let bossProjectiles = [];

const boss = {
  x: 0,
  y: 0,
  spawnX: 0,
  spawnY: 0,
  vx: -1.0,
  vy: 0,
  w: 48,
  h: 48,
  hp: 5,
  maxHp: 5,
  active: false,
  dead: false,
  hitTimer: 0,
  jumpTimer: 0,
  shootTimer: 0,

  reset() {
    this.x = 0;
    this.y = 0;
    this.spawnX = 0;
    this.spawnY = 0;
    this.vx = -1.0;
    this.vy = 0;
    this.hp = 5;
    this.active = false;
    this.dead = false;
    this.hitTimer = 0;
    this.jumpTimer = 0;
    this.shootTimer = 0;
    bossProjectiles = [];
    bossFightActive = false;
  },

  spawn(x, y) {
    this.spawnX = x;
    this.spawnY = y;
    this.x = x;
    this.y = y - 18; // offset upwards because boss is larger
    this.hp = 5;
    this.active = false;
    this.dead = false;
    this.hitTimer = 0;
    this.jumpTimer = 0;
    this.shootTimer = 0;
  },

  update() {
    if (this.dead) return;

    // Activate when player gets close
    if (!this.active) {
      if (player.x > 9750) {
        this.active = true;
        bossFightActive = true;
      }
      return;
    }

    // Apply gravity
    this.vy += 0.5;
    this.y += this.vy;

    // Floor collision
    let onFloor = false;
    const bBox = { x: this.x, y: this.y, w: this.w, h: this.h };
    for (let tile of tiles) {
      if (tile.type === 'flagpole') continue;
      if (getOverlap(bBox, tile)) {
        this.y = tile.y - this.h;
        this.vy = 0;
        onFloor = true;
      }
    }

    // Jump AI: jump every 150 frames if on floor
    this.jumpTimer++;
    if (this.jumpTimer > 150 && onFloor) {
      this.vy = -9.0;
      this.jumpTimer = 0;
    }

    // Shooting AI: shoot fireball every 100 frames
    this.shootTimer++;
    if (this.shootTimer >= 100) {
      this.shootTimer = 0;
      const dirX = player.x < this.x ? -1 : 1;
      bossProjectiles.push({
        x: this.x + (dirX > 0 ? this.w : -20),
        y: this.y + this.h / 2 - 10,
        vx: dirX * 3.5,
        size: 20
      });
      AudioManager.SFX.hit();
    }

    // Horizontal patrol
    this.x += this.vx;
    bBox.x = this.x;
    bBox.y = this.y;

    // Wall collision (turn around)
    for (let tile of tiles) {
      if (tile.type === 'flagpole') continue;
      if (getOverlap(bBox, tile)) {
        this.vx *= -1;
        this.x += this.vx;
        break;
      }
    }

    // Hit timer countdown
    if (this.hitTimer > 0) this.hitTimer--;

    // Collision with Player
    const pBox = { x: player.x, y: player.y, w: player.width, h: player.height };
    if (getOverlap(pBox, bBox)) {
      // Check if player jumps on head
      if (player.vy > 0 && player.y + player.height - player.vy <= this.y + 12) {
        if (this.hitTimer === 0) {
          this.hp--;
          this.hitTimer = 45; // invulnerable frames
          player.vy = player.bounceForce; // bounce player up
          AudioManager.SFX.stomp();
          spawnParticles(this.x + this.w/2, this.y + this.h/2, '#ef233c', 15);
          
          if (this.hp <= 0) {
            this.dead = true;
            bossFightActive = false;
            bossProjectiles = [];
            score += 1500;
            spawnParticles(this.x + this.w/2, this.y + this.h/2, '#ffd700', 40);
            AudioManager.SFX.powerup();
          }
        } else {
          player.vy = player.bounceForce;
        }
      } else {
        if (this.hitTimer === 0) {
          playerHit();
        }
      }
    }
  },

  draw() {
    if (this.dead || !this.active) return;

    const bx = Math.round(this.x - camera.x);
    const by = Math.round(this.y - camera.y);

    ctx.save();
    
    // Flashing effect when hurt
    if (this.hitTimer > 0 && Math.floor(this.hitTimer / 4) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }

    // Draw Boss Sprite or Emoji fallback
    if (gameImages.boss && gameImages.boss.complete && gameImages.boss.naturalWidth !== 0) {
      ctx.drawImage(gameImages.boss, bx, by, this.w, this.h);
    } else {
      ctx.font = `${this.h}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🐲', bx + this.w/2, by + this.h/2);
    }

    ctx.restore();

    // Draw Health Bar
    const barW = this.w;
    const barH = 5;
    const barX = bx;
    const barY = by - 12;

    // Background bar
    ctx.fillStyle = '#444';
    ctx.fillRect(barX, barY, barW, barH);

    // Health filled bar
    const hpRatio = this.hp / this.maxHp;
    ctx.fillStyle = hpRatio > 0.5 ? '#06d6a0' : hpRatio > 0.25 ? '#ffd700' : '#ef233c';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
  }
};

function loadLevel() {
  tiles = [];
  collectibles = [];
  enemies = [];
  particles = [];
  fireworks = [];

  for (let r = 0; r < LEVEL_GRID.length; r++) {
    const row = LEVEL_GRID[r];
    for (let c = 0; c < row.length; c++) {
      const type = row[c];
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      if (type === 'G') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'ground' });
      } else if (type === 'B') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'brick' });
      } else if (type === 'Q') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'qBlock', hit: false });
      } else if (type === 'P') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'platform' });
      } else if (type === '|') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'pipe' });
      } else if (type === 'F') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'flagpole', isFlag: false });
      } else if (type === 'f') {
        tiles.push({ x, y, w: TILE_SIZE, h: TILE_SIZE, type: 'flagpole', isFlag: true });
      } else if (type === 'o') {
        collectibles.push({ x: x + 5, y: y + 5, size: 20, type: 'coin', phase: Math.random() * 10 });
      } else if (type === 'c') {
        collectibles.push({ x: x + 4, y: y + 4, size: 22, type: 'cake', phase: Math.random() * 10 });
      } else if (type === 'g') {
        collectibles.push({ x: x + 5, y: y + 5, size: 20, type: 'gift', phase: Math.random() * 10 });
      } else if (type === 's') {
        collectibles.push({ x: x + 5, y: y + 5, size: 20, type: 'star', phase: Math.random() * 10 });
      } else if (type === 'b') {
        collectibles.push({ x: x + 5, y: y + 5, size: 20, type: 'balloon', phase: Math.random() * 10 });
      } else if (type === 'k') {
        collectibles.push({ x: x + 5, y: y + 5, size: 20, type: 'candle', phase: Math.random() * 10 });
      } else if (type === 'e') {
        enemies.push({ x, y: y + 6, vx: -1.2, vy: 0, size: 24, type: 'goomba', squish: 0, dead: false });
      } else if (type === 'x') {
        enemies.push({ x, y: y + 6, vx: 0, vy: 0, size: 24, type: 'spike', squish: 0, dead: false });
      } else if (type === 'H') {
        boss.spawn(x, y);
      }
    }
  }
}

// ── Physics Collisions ────────────────────────────────────────
function getOverlap(r1, r2) {
  return !(r1.x + r1.w <= r2.x || r1.x >= r2.x + r2.w ||
           r1.y + r1.h <= r2.y || r1.y >= r2.y + r2.h);
}

function handleHorizontalCollisions() {
  const pBox = { x: player.x, y: player.y, w: player.width, h: player.height };
  
  for (let tile of tiles) {
    if (tile.type === 'flagpole') {
      if (getOverlap(pBox, tile)) {
        triggerWin();
        return;
      }
      continue;
    }
    
    if (getOverlap(pBox, tile)) {
      if (player.vx > 0) {
        player.x = tile.x - player.width;
        player.vx = 0;
      } else if (player.vx < 0) {
        player.x = tile.x + tile.w;
        player.vx = 0;
      }
      pBox.x = player.x;
    }
  }
}

function handleVerticalCollisions() {
  const pBox = { x: player.x, y: player.y, w: player.width, h: player.height };

  for (let tile of tiles) {
    if (tile.type === 'flagpole') continue;

    if (getOverlap(pBox, tile)) {
      if (player.vy > 0) { // falling
        player.y = tile.y - player.height;
        player.vy = 0;
        player.grounded = true;
      } else if (player.vy < 0) { // jumping up
        player.y = tile.y + tile.h;
        player.vy = 0;

        // Hit blocks (Brick/QBlock)
        if (tile.type === 'qBlock' && !tile.hit) {
          tile.hit = true;
          spawnParticles(tile.x + tile.w/2, tile.y, '#ffd700', 8);
          // Spawn cake
          collectibles.push({
            x: tile.x + 5,
            y: tile.y - 30,
            size: 22,
            type: 'cake',
            phase: 0
          });
          AudioManager.SFX.powerup();
          score += 100;
        } else if (tile.type === 'brick') {
          // Break/bounce brick
          AudioManager.SFX.stomp();
          spawnParticles(tile.x + tile.w/2, tile.y + tile.h/2, '#c86020', 6);
          // Remove brick tile
          tiles = tiles.filter(t => t !== tile);
        }
      }
      pBox.y = player.y;
    }
  }
}

// ── Enemy logic ──────────────────────────────────────────────
function updateEnemies() {
  for (let enemy of enemies) {
    if (enemy.dead) {
      if (enemy.squish > 0) {
        enemy.squish -= 0.05;
      }
      continue;
    }

    // simple gravity for enemies
    enemy.vy += 0.5;
    enemy.y += enemy.vy;

    // Floor collision for enemies
    let onFloor = false;
    const eBox = { x: enemy.x, y: enemy.y, w: enemy.size, h: enemy.size };
    for (let tile of tiles) {
      if (tile.type === 'flagpole') continue;
      if (getOverlap(eBox, tile)) {
        enemy.y = tile.y - enemy.size;
        enemy.vy = 0;
        onFloor = true;
      }
    }

    // Horizontal movement & collision
    enemy.x += enemy.vx;
    eBox.x = enemy.x;
    eBox.y = enemy.y;

    for (let tile of tiles) {
      if (tile.type === 'flagpole') continue;
      if (getOverlap(eBox, tile)) {
        enemy.vx *= -1; // reverse direction
        enemy.x += enemy.vx;
        break;
      }
    }

    // Collision with Player
    const pBox = { x: player.x, y: player.y, w: player.width, h: player.height };
    if (getOverlap(pBox, eBox)) {
      // Jump on top of enemy to squish (but spikes cannot be squished)
      if (player.vy > 0 && player.y + player.height - player.vy <= enemy.y + 8 && enemy.type !== 'spike') {
        enemy.dead = true;
        enemy.squish = 1.0;
        player.vy = player.bounceForce; // bounce up
        score += 200;
        AudioManager.SFX.stomp();
        spawnParticles(enemy.x + enemy.size/2, enemy.y + enemy.size/2, '#a05020', 10);
        // Clear squished enemies after delay
        setTimeout(() => {
          enemies = enemies.filter(e => e !== enemy);
        }, 800);
      } else {
        // Player gets hit
        playerHit();
      }
    }
  }
}

function playerHit() {
  if (player.hitTimer > 0) return;
  lives--;
  AudioManager.SFX.hit();
  player.hitTimer = 90; // invulnerability frames
  updateHUD();

  if (lives <= 0) {
    die();
  }
}

function die() {
  state = 'gameover';
  AudioManager.SFX.die();
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('bm_best', bestScore);
  }
  document.getElementById('go-score').textContent = score;
  document.getElementById('go-best').textContent = bestScore;
  showOverlay('screen-gameover');
}

// ── Collectibles logic ────────────────────────────────────────
function updateCollectibles() {
  const pBox = { x: player.x, y: player.y, w: player.width, h: player.height };
  
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const item = collectibles[i];
    const itemBox = { x: item.x, y: item.y, w: item.size, h: item.size };
    
    if (getOverlap(pBox, itemBox)) {
      // Picked up!
      collectibles.splice(i, 1);
      AudioManager.SFX.coin();
      
      let points = 50;
      if (item.type === 'coin') {
        coins++;
        points = 100;
      } else if (item.type === 'cake') {
        points = 300;
      } else if (item.type === 'star') {
        points = 500;
      } else if (item.type === 'gift') {
        points = 400;
      }
      
      score += points;
      showScorePopup(item.x + item.size/2, item.y, '+' + points, '#ffd700');
      spawnParticles(item.x + item.size/2, item.y + item.size/2, '#ffd700', 8);
      updateHUD();
    }
  }
}

// ── Particle FX ──────────────────────────────────────────────
function spawnParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      size: 2 + Math.random() * 3,
      alpha: 1.0,
      life: 0,
      color
    });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1; // gravity on particles
    p.life++;
    p.alpha = 1 - p.life / 25;
    if (p.alpha <= 0) particles.splice(i, 1);
  }
}

// ── Win / Birthday Celebration Animation ─────────────────────
function launchWinConfetti() {
  const container = document.getElementById('win-confetti');
  container.innerHTML = '';
  const colors = ['#ff6eb4', '#ffd700', '#9b5de5', '#4cc9f0', '#06d6a0', '#ef233c'];
  for (let i = 0; i < 60; i++) {
    const el = document.createElement('div');
    el.className = 'cp';
    el.style.left = Math.random() * 100 + '%';
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.width = el.style.height = (6 + Math.random() * 7) + 'px';
    el.style.borderRadius = Math.random() > 0.5 ? '50%' : '0';
    el.style.animationDuration = (2.5 + Math.random() * 3.5) + 's';
    el.style.animationDelay = (Math.random() * 2) + 's';
    container.appendChild(el);
  }
}

function spawnFirework() {
  const x = Math.random() * window.innerWidth;
  const y = Math.random() * (window.innerHeight * 0.6);
  const colors = ['#ff6eb4', '#ffd700', '#4cc9f0', '#06d6a0', '#ef233c'];
  const color = colors[Math.floor(Math.random() * colors.length)];
  
  const container = document.getElementById('win-fireworks');
  const count = 20;
  
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'fw';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.background = color;
    el.style.width = el.style.height = (4 + Math.random() * 4) + 'px';
    
    const angle = (Math.PI * 2 * i) / count;
    const speed = 40 + Math.random() * 60;
    const dx = Math.cos(angle) * speed;
    const dy = Math.sin(angle) * speed;
    
    el.style.setProperty('--dx', dx + 'px');
    el.style.setProperty('--dy', dy + 'px');
    el.animate([
      { transform: 'translate(0, 0)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }
    ], {
      duration: 800 + Math.random() * 400,
      easing: 'ease-out',
      fill: 'forwards'
    });
    
    container.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }
}

let winFireworkTimer = null;
function triggerWin() {
  state = 'win';
  AudioManager.pauseCustomBgm();
  AudioManager.SFX.win();

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('bm_best', bestScore);
  }

  document.getElementById('win-score').textContent = score;
  showOverlay('screen-win');
  launchWinConfetti();

  // HEBOH Fireworks
  if (winFireworkTimer) clearInterval(winFireworkTimer);
  winFireworkTimer = setInterval(spawnFirework, 400);

  // Play Win music loop after a second
  setTimeout(() => {
    AudioManager.SFX.lvlup();
  }, 1000);
}

// ── Score Popup ──────────────────────────────────────────────
function showScorePopup(x, y, text, color) {
  const el = document.createElement('div');
  el.className = 'score-popup';
  el.textContent = text;
  el.style.color = color;
  
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width / CANVAS_W;
  const scaleY = rect.height / CANVAS_H;
  
  el.style.left = (rect.left + (x - camera.x) * scaleX) + 'px';
  el.style.top = (rect.top + (y - camera.y) * scaleY) + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 850);
}

// ── Game Loop ────────────────────────────────────────────────
let frameCount = 0;
function gameLoop() {
  if (state !== 'playing') return;

  frameCount++;
  update();
  render();
  requestAnimationFrame(gameLoop);
}

function update() {
  // Timer countdown
  timeTimer++;
  if (timeTimer >= 60) {
    timeTimer = 0;
    timeLeft--;
    updateHUD();
    if (timeLeft <= 0) die();
  }

  // Update entities
  player.update();
  updateEnemies();
  updateCollectibles();
  updateParticles();
  boss.update();

  // Update boss projectiles
  for (let i = bossProjectiles.length - 1; i >= 0; i--) {
    const proj = bossProjectiles[i];
    proj.x += proj.vx;

    // Check collision with player
    const pBox = { x: player.x, y: player.y, w: player.width, h: player.height };
    const projBox = { x: proj.x, y: proj.y, w: proj.size, h: proj.size };
    if (getOverlap(pBox, projBox)) {
      playerHit();
      bossProjectiles.splice(i, 1);
      continue;
    }

    // Remove off-screen projectiles
    if (proj.x < camera.x - 50 || proj.x > camera.x + CANVAS_W + 50) {
      bossProjectiles.splice(i, 1);
    }
  }

  // Camera scroll following Player (or lock if boss fight active)
  if (bossFightActive) {
    camera.x = bossFightCameraX;
    // Constrain player within screen boundaries during boss fight
    if (player.x < camera.x) {
      player.x = camera.x;
      player.vx = 0;
    }
    if (player.x > camera.x + CANVAS_W - player.width) {
      player.x = camera.x + CANVAS_W - player.width;
      player.vx = 0;
    }
  } else {
    camera.x = player.x - CANVAS_W / 2 + player.width / 2;
    // Keep camera inside map boundaries
    if (camera.x < 0) camera.x = 0;
    if (camera.x > mapWidth - CANVAS_W) camera.x = mapWidth - CANVAS_W;
  }
}

function render() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Background Image or Sky Gradient
  if (gameImages && gameImages.background && gameImages.background.complete && gameImages.background.naturalWidth !== 0) {
    ctx.drawImage(gameImages.background, 0, 0, CANVAS_W, CANVAS_H);
  } else {
    // Sky Gradient background fallback
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, '#70a0ff');
    grad.addColorStop(0.7, '#a0c8ff');
    grad.addColorStop(1, '#e0f0ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // Clouds/Hill drawings (decorative back layer)
  if (gameImages && gameImages.hills && gameImages.hills.complete && gameImages.hills.naturalWidth !== 0) {
    // Draw repeating hills using paralax background scroll
    const hillW = gameImages.hills.width;
    const hillH = gameImages.hills.height || 120;
    const hx = Math.round(-camera.x * 0.2) % hillW;
    ctx.drawImage(gameImages.hills, hx, CANVAS_H - hillH, hillW, hillH);
    if (hx + hillW < CANVAS_W) {
      ctx.drawImage(gameImages.hills, hx + hillW, CANVAS_H - hillH, hillW, hillH);
    }
  } else {
    // Draw vector hills fallback
    ctx.fillStyle = '#b0e8b0';
    ctx.beginPath();
    ctx.ellipse(300 - camera.x * 0.2, 420, 150, 80, 0, 0, Math.PI * 2);
    ctx.ellipse(800 - camera.x * 0.2, 420, 200, 100, 0, 0, Math.PI * 2);
    ctx.ellipse(1400 - camera.x * 0.2, 420, 160, 90, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw tiles
  tiles.forEach(tile => {
    // Only draw visible tiles
    if (tile.x + tile.w >= camera.x && tile.x <= camera.x + CANVAS_W) {
      if (tile.type === 'ground') {
        drawGroundTile(ctx, tile.x - camera.x, tile.y - camera.y, tile.w, tile.h);
      } else if (tile.type === 'platform') {
        drawPlatformTile(ctx, tile.x - camera.x, tile.y - camera.y, tile.w, tile.h);
      } else if (tile.type === 'brick') {
        drawBrickTile(ctx, tile.x - camera.x, tile.y - camera.y, tile.w, tile.h);
      } else if (tile.type === 'qBlock') {
        drawQBlock(ctx, tile.x - camera.x, tile.y - camera.y, tile.w, tile.hit);
      } else if (tile.type === 'pipe') {
        drawPipe(ctx, tile.x - camera.x, tile.y - camera.y, tile.w, tile.h);
      } else if (tile.type === 'flagpole') {
        const fx = tile.x - camera.x;
        const fy = tile.y - camera.y;
        const hasTiangImg = gameImages.tiang && gameImages.tiang.complete && gameImages.tiang.naturalWidth !== 0;

        // 1. Draw the pole segment (always draw it for both F and f to keep the pole continuous)
        if (hasTiangImg) {
          ctx.drawImage(gameImages.tiang, fx, fy, tile.w, tile.h);
        } else {
          // Fallback gray line segment
          ctx.fillStyle = '#bbb';
          ctx.fillRect(fx + tile.w / 2 - 2, fy, 4, tile.h);
        }

        // 2. Draw the flag and gold ball if it is the flag segment (f)
        if (tile.isFlag) {
          const hasFlagImg = gameImages.flag && gameImages.flag.complete && gameImages.flag.naturalWidth !== 0;
          if (hasFlagImg) {
            // Draw flag at the exact same position and size as the tile
            ctx.drawImage(gameImages.flag, fx, fy, tile.w, tile.h);
          } else {
            // Fallback flag emoji
            ctx.font = '24px serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🚩', fx + tile.w / 2 + 8, fy + tile.h / 2);
          }

          // Gold ball fallback at the very top of the flagpole
          if (!hasTiangImg) {
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(fx + tile.w / 2, fy, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  });

  // Draw collectibles
  collectibles.forEach(item => {
    if (item.x + item.size >= camera.x && item.x <= camera.x + CANVAS_W) {
      drawCollectible(ctx, {
        ...item,
        x: item.x - camera.x,
        y: item.y - camera.y
      }, frameCount);
    }
  });

  // Draw enemies
  enemies.forEach(enemy => {
    if (enemy.x + enemy.size >= camera.x && enemy.x <= camera.x + CANVAS_W) {
      drawEnemy(ctx, {
        ...enemy,
        x: enemy.x - camera.x,
        y: enemy.y - camera.y
      });
    }
  });

  // Draw particles
  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - camera.x - p.size/2, p.y - camera.y - p.size/2, p.size, p.size);
    ctx.restore();
  });

  // Draw Boss Projectiles
  bossProjectiles.forEach(proj => {
    ctx.save();
    ctx.font = `${proj.size}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔥', proj.x - camera.x + proj.size/2, proj.y - camera.y + proj.size/2);
    ctx.restore();
  });

  // Draw Boss
  boss.draw();

  // Draw Player
  player.draw();
}

// ── Controls & Input ──────────────────────────────────────────
const keys = {};
window.addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') togglePause();
  if ((e.key === 'ArrowUp' || e.key === ' ' || e.key === 'w' || e.key === 'W') && player.grounded) {
    player.vy = player.jumpForce;
    player.grounded = false;
    AudioManager.SFX.jump();
  }
  updatePlayerMoving();
});

window.addEventListener('keyup', e => {
  keys[e.key] = false;
  updatePlayerMoving();
});

function updatePlayerMoving() {
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
    player.moveDir = -1;
  } else if (keys['ArrowRight'] || keys['d'] || keys['D']) {
    player.moveDir = 1;
  } else {
    player.moveDir = 0;
  }
}

// Mobile controls
const padL = document.getElementById('pad-left');
const padR = document.getElementById('pad-right');
const padJump = document.getElementById('pad-jump');

['touchstart', 'mousedown'].forEach(ev => {
  padL.addEventListener(ev, e => { e.preventDefault(); player.moveDir = -1; });
  padR.addEventListener(ev, e => { e.preventDefault(); player.moveDir = 1; });
  padJump.addEventListener(ev, e => {
    e.preventDefault();
    if (player.grounded) {
      player.vy = player.jumpForce;
      player.grounded = false;
      AudioManager.SFX.jump();
    }
  });
});

['touchend', 'mouseup', 'mouseleave'].forEach(ev => {
  padL.addEventListener(ev, e => { if (player.moveDir === -1) player.moveDir = 0; });
  padR.addEventListener(ev, e => { if (player.moveDir === 1) player.moveDir = 0; });
});

// ── Screen Transitions & HUD updates ─────────────────────────
function updateHUD() {
  document.getElementById('h-score').textContent = String(score).padStart(6, '0');
  document.getElementById('h-coins').textContent = coins;
  document.getElementById('h-time').textContent = timeLeft;
  
  let livesStr = '';
  for (let i = 0; i < 5; i++) {
    livesStr += i < lives ? '❤' : '🖤';
  }
  document.getElementById('h-lives').textContent = livesStr;
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => {
    s.classList.add('hidden');
    s.classList.remove('active');
  });
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  el.classList.add('active');
}

function showOverlay(id) {
  const el = document.getElementById(id);
  el.classList.remove('hidden');
}

function hideOverlay(id) {
  const el = document.getElementById(id);
  el.classList.add('hidden');
}

function startGame() {
  score = 0;
  coins = 0;
  lives = 5;
  timeLeft = 300;
  timeTimer = 0;
  state = 'playing';
  
  player.reset();
  boss.reset();
  loadLevel();
  updateHUD();
  
  hideOverlay('screen-pause');
  hideOverlay('screen-gameover');
  hideOverlay('screen-win');
  
  if (winFireworkTimer) {
    clearInterval(winFireworkTimer);
    winFireworkTimer = null;
  }
  document.getElementById('win-fireworks').innerHTML = '';

  showScreen('screen-game');
  resizeCanvas();
  
  AudioManager.resumeCustomBgm();
  requestAnimationFrame(gameLoop);
}

function togglePause() {
  if (state === 'playing') {
    state = 'paused';
    AudioManager.pauseCustomBgm();
    showOverlay('screen-pause');
  } else if (state === 'paused') {
    state = 'playing';
    hideOverlay('screen-pause');
    AudioManager.resumeCustomBgm();
    requestAnimationFrame(gameLoop);
  }
}

// ── Init UI Elements & Character Selector ────────────────────
const charGrid = document.getElementById('char-grid');
charGrid.addEventListener('click', e => {
  const card = e.target.closest('.char-card');
  if (!card) return;
  
  document.querySelectorAll('.char-card').forEach(btn => btn.classList.remove('selected'));
  card.classList.add('selected');
  selectedChar = card.dataset.char;
});

// Sound Toggle
const btnMusic = document.getElementById('btn-music');
btnMusic.addEventListener('click', () => {
  const isMuted = AudioManager.muted;
  AudioManager.setMuted(!isMuted);
  if (!isMuted) {
    btnMusic.textContent = '🔇 Musik: OFF';
    btnMusic.classList.remove('on');
    btnMusic.classList.add('off');
  } else {
    btnMusic.textContent = '🎵 Musik: ON';
    btnMusic.classList.remove('off');
    btnMusic.classList.add('on');
    if (state === 'playing') AudioManager.resumeCustomBgm();
  }
});

// UI Buttons Event Listeners
document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-pause').addEventListener('click', togglePause);

document.getElementById('btn-restart-p').addEventListener('click', startGame);
document.getElementById('btn-restart-go').addEventListener('click', startGame);
document.getElementById('btn-play-again').addEventListener('click', startGame);

document.getElementById('btn-menu-p').addEventListener('click', () => { hideOverlay('screen-pause'); showScreen('screen-start'); state = 'start'; AudioManager.pauseCustomBgm(); });
document.getElementById('btn-menu-go').addEventListener('click', () => { hideOverlay('screen-gameover'); showScreen('screen-start'); state = 'start'; AudioManager.pauseCustomBgm(); });
document.getElementById('btn-menu-win').addEventListener('click', () => { hideOverlay('screen-win'); showScreen('screen-start'); state = 'start'; AudioManager.pauseCustomBgm(); });

// Draw character previews in start screen
function renderCharacterPreviews() {
  Object.keys(ASSETS.chars).forEach(charId => {
    const canvasEl = document.createElement('canvas');
    const container = document.getElementById(`prev-${charId}`);
    if (container) {
      container.innerHTML = '';
      container.appendChild(canvasEl);
      drawCharPreview(canvasEl, charId);
    }
  });
}

// Background simulation on menu
const menuBgCanvas = document.getElementById('menu-bg-canvas');
const mCtx = menuBgCanvas.getContext('2d');
let menuFrame = 0;

function drawMenuBg() {
  if (state !== 'start') return;
  menuFrame++;
  menuBgCanvas.width = window.innerWidth;
  menuBgCanvas.height = window.innerHeight;
  
  mCtx.fillStyle = '#80b0ff';
  mCtx.fillRect(0, 0, menuBgCanvas.width, menuBgCanvas.height);
  
  // draw hills
  mCtx.fillStyle = '#9cd89c';
  mCtx.beginPath();
  mCtx.ellipse(menuBgCanvas.width * 0.3, menuBgCanvas.height, 200, 100, 0, 0, Math.PI * 2);
  mCtx.ellipse(menuBgCanvas.width * 0.7, menuBgCanvas.height, 350, 150, 0, 0, Math.PI * 2);
  mCtx.fill();
  
  requestAnimationFrame(drawMenuBg);
}

// Start
window.addEventListener('resize', () => {
  resizeCanvas();
  menuBgCanvas.width = window.innerWidth;
  menuBgCanvas.height = window.innerHeight;
});

renderCharacterPreviews();
drawMenuBg();
showScreen('screen-start');
