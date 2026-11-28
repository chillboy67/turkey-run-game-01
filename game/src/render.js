// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is hand-drawn on one canvas: a scrolling farm at dawn, day and dusk,
// the turkey's run cycle, the farmer closing in from behind, ovens, fences, hay bales and
// flying carving knives, and the HUD and panels. Text that holds a number is rebuilt only
// when the number changes, so a frame allocates nothing.
import { FIELD, FONT, GOAL_DISTANCE, LIVES, PALETTE } from './config.js';
import { OBST_FENCE, OBST_HAY, OBST_KNIFE, OBST_OVEN, PICK_CORN, PICK_FEATHER, PICK_PIE } from './world.js';
import { hash01 } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 660, top: 150, line: 32, bottom: 76 };
const HEART = 22;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Level ');
  const distanceLabel = cachedLabel('');
  const finalScoreLabel = cachedLabel('Score ');
  const finalDistanceLabel = cachedLabel('Distance ');
  const bestLabel = cachedLabel('Best ');
  const bestDistanceLabel = cachedLabel('Best distance ');
  const cornLabel = cachedLabel('Corn ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** Sky colours by time of day: dawn for the first 20 s, day to 55 s, dusk after. */
  function skyColors(elapsed) {
    if (elapsed < 20) return { top: PALETTE.skyDawnTop, bottom: PALETTE.skyDawnBottom, sun: 1 };
    if (elapsed < 55) return { top: PALETTE.skyDayTop, bottom: PALETTE.skyDayBottom, sun: 1 };
    return { top: PALETTE.skyDuskTop, bottom: PALETTE.skyDuskBottom, sun: 0.6 };
  }

  function drawSky(state) {
    const sky = skyColors(state.elapsed);
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    gradient.addColorStop(0, sky.top);
    gradient.addColorStop(1, sky.bottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Sun (or low dusk sun) drifting with the day.
    const sunX = 1050 - Math.min(1, state.elapsed / 90) * 260;
    const sunY = 110 + Math.min(1, state.elapsed / 90) * 60;
    context.globalAlpha = sky.sun;
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(sunX, sunY, 42, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 0.25;
    context.beginPath();
    context.arc(sunX, sunY, 62, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    // Clouds, drifting slower than the ground.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (let index = 0; index < 6; index += 1) {
      const cx = ((index * 331 + hash01(index * 7 + 3) * 200 - state.scrollX * 0.12) % 1500 + 1500) % 1500 - 110;
      const cy = 60 + hash01(index * 13 + 1) * 150;
      context.beginPath();
      context.ellipse(cx, cy, 58, 20, 0, 0, Math.PI * 2);
      context.ellipse(cx + 40, cy + 8, 44, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHills(state) {
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const wx = x + state.scrollX * 0.25;
      context.lineTo(x, FIELD.groundY - 90 - Math.sin(wx * 0.004) * 46 - Math.sin(wx * 0.0013) * 30);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 40) {
      const wx = x + state.scrollX * 0.5;
      context.lineTo(x, FIELD.groundY - 44 - Math.sin(wx * 0.006 + 2) * 26);
    }
    context.lineTo(FIELD.width, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawTree(x, y, size) {
    context.fillStyle = PALETTE.trunk;
    context.fillRect(x - 5, y - 26 * size, 10, 26 * size);
    context.fillStyle = PALETTE.tree;
    context.beginPath();
    context.moveTo(x, y - 96 * size);
    context.lineTo(x - 34 * size, y - 22 * size);
    context.lineTo(x + 34 * size, y - 22 * size);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(x, y - 122 * size);
    context.lineTo(x - 26 * size, y - 58 * size);
    context.lineTo(x + 26 * size, y - 58 * size);
    context.closePath();
    context.fill();
  }

  function drawBarn(x, y) {
    context.fillStyle = PALETTE.barn;
    context.fillRect(x, y - 110, 150, 110);
    context.fillStyle = PALETTE.barnRoof;
    context.beginPath();
    context.moveTo(x - 12, y - 108);
    context.lineTo(x + 75, y - 158);
    context.lineTo(x + 162, y - 108);
    context.closePath();
    context.fill();
    context.fillStyle = '#f7ead0';
    context.fillRect(x + 55, y - 70, 40, 70);
    context.strokeStyle = '#f7ead0';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 55, y - 70);
    context.lineTo(x + 95, y);
    context.moveTo(x + 95, y - 70);
    context.lineTo(x + 55, y);
    context.stroke();
  }

  function drawScenery(state) {
    // A barn and pine trees in the middle distance.
    for (let index = -1; index < 4; index += 1) {
      const slot = Math.floor(state.scrollX * 0.5 / 520) + index;
      const bx = slot * 520 - state.scrollX * 0.5 + 120;
      if (hash01(slot * 31 + 5) < 0.45) drawBarn(bx, FIELD.groundY);
      else drawTree(bx + 60, FIELD.groundY, 0.9 + hash01(slot * 17 + 2) * 0.5);
    }
    // Ground and grass.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 12);
    // Fence posts and pumpkins rushing past at full speed.
    context.fillStyle = PALETTE.fence;
    for (let x = -(state.scrollX % 96); x < FIELD.width; x += 96) {
      context.fillRect(x, FIELD.groundY - 26, 7, 26);
    }
    context.fillRect(0, FIELD.groundY - 24, FIELD.width, 5);
    for (let index = -1; index < 7; index += 1) {
      const slot = Math.floor(state.scrollX / 260) + index;
      if (hash01(slot * 11 + 9) < 0.5) continue;
      const px = slot * 260 - state.scrollX + hash01(slot * 5 + 4) * 120;
      context.fillStyle = '#e07830';
      context.beginPath();
      context.ellipse(px, FIELD.groundY + 74, 16, 12, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.cornLeaf;
      context.fillRect(px - 2, FIELD.groundY + 58, 4, 8);
    }
  }

  function drawTurkey(player, state) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const running = player.onGround && !player.ducking;
    const bob = running ? Math.sin(player.runPhase * 9) * 3 : 0;
    const legSwing = running ? Math.sin(player.runPhase * 9) * 12 : 0;
    // Dust puffs kicked up while running.
    if (running) {
      context.fillStyle = 'rgba(214,186,150,0.7)';
      for (let index = 0; index < 3; index += 1) {
        const phase = (player.runPhase * 2 + index / 3) % 1;
        context.beginPath();
        context.arc(cx - 34 - phase * 26, base - 4 - phase * 10, 3 + phase * 5, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Legs.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx - 8, base - 14 + bob);
    context.lineTo(cx - 8 + legSwing, base);
    context.moveTo(cx + 8, base - 14 + bob);
    context.lineTo(cx + 8 - legSwing, base);
    context.stroke();
    // Tail fan: three feathers, fanning wider while airborne.
    const spread = player.onGround ? 1 : 1.25;
    for (let index = 0; index < 3; index += 1) {
      context.fillStyle = PALETTE.tail[index];
      context.beginPath();
      context.ellipse(cx - 26, base - 26 + bob - index * 4, 14 * spread, 26 - index * 4, -0.5 + index * 0.25, 0, Math.PI * 2);
      context.fill();
    }
    // Body.
    context.fillStyle = PALETTE.player;
    context.beginPath();
    context.ellipse(cx, base - 24 + bob, 30, 22, 0, 0, Math.PI * 2);
    context.fill();
    // Wing: tucked while running, spread while jumping.
    context.fillStyle = '#6e3f22';
    context.beginPath();
    if (player.onGround) {
      context.ellipse(cx - 4, base - 24 + bob, 16, 10, -0.4, 0, Math.PI * 2);
    } else {
      context.ellipse(cx - 16, base - 34 + bob, 22, 9, -0.9, 0, Math.PI * 2);
    }
    context.fill();
    // Head and beak, stretched forward while ducking.
    const headX = player.ducking ? cx + 22 : cx + 18;
    const headY = player.ducking ? base - 30 + bob : base - 52 + bob;
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(headX, headY, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(headX + 8, headY - 2);
    context.lineTo(headX + 20, headY + 2);
    context.lineTo(headX + 8, headY + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.fillRect(headX + 6, headY + 6, 5, 9);
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(headX + 4, headY - 3, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawFarmer(state) {
    const gap = state.farmerGap;
    const x = state.player.x - 260 + (100 - gap) * 1.9;
    if (x < -20) return;
    const base = FIELD.groundY;
    const phase = state.player.runPhase;
    const swing = Math.sin(phase * 9) * 10;
    // Pitchfork, jabbing forward as he runs.
    context.strokeStyle = '#8a6d4b';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 26, base - 96);
    context.lineTo(x + 58, base - 118);
    context.stroke();
    context.strokeStyle = '#dfe5ec';
    context.lineWidth = 3;
    for (let prong = -1; prong <= 1; prong += 1) {
      context.beginPath();
      context.moveTo(x + 58 + prong * 6, base - 118);
      context.lineTo(x + 66 + prong * 7, base - 132);
      context.stroke();
    }
    // Legs and boots.
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(x, base - 44);
    context.lineTo(x - 6 + swing, base);
    context.moveTo(x + 10, base - 44);
    context.lineTo(x + 16 - swing, base);
    context.stroke();
    // Body: red plaid shirt.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x - 8, base - 88, 34, 46);
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x - 8, base - 66);
    context.lineTo(x + 26, base - 66);
    context.moveTo(x + 9, base - 88);
    context.lineTo(x + 9, base - 42);
    context.stroke();
    // Head, moustache, straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 12, base - 98, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#5a3a22';
    context.fillRect(x + 2, base - 92, 20, 5);
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(x + 12, base - 108, 24, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(x - 2, base - 124, 28, 16);
  }

  function drawObstacle(item, state) {
    if (item.kind === OBST_FENCE) {
      context.fillStyle = PALETTE.fence;
      context.fillRect(item.x, item.y + 6, item.width, 8);
      context.fillRect(item.x, item.y + 26, item.width, 8);
      context.fillRect(item.x + 2, item.y, 7, item.height);
      context.fillRect(item.x + item.width - 9, item.y, 7, item.height);
    } else if (item.kind === OBST_HAY) {
      context.fillStyle = PALETTE.hay;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height, item.width / 2, item.height, 0, Math.PI, 0);
      context.fill();
      context.strokeStyle = PALETTE.hayDark;
      context.lineWidth = 2;
      for (let line = -2; line <= 2; line += 1) {
        context.beginPath();
        context.moveTo(item.x + item.width / 2 + line * 12, item.y + item.height);
        context.lineTo(item.x + item.width / 2 + line * 8, item.y + 8);
        context.stroke();
      }
    } else if (item.kind === OBST_OVEN) {
      // A hot oven, fire glowing in its open door: the tallest jump in the game.
      const flicker = Math.sin(state.elapsed * 11 + item.x * 0.05) * 4;
      context.fillStyle = 'rgba(255,123,36,0.25)';
      context.beginPath();
      context.arc(item.x + item.width / 2, item.y + item.height - 18, 46 + flicker, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.oven;
      context.fillRect(item.x, item.y, item.width, item.height);
      context.fillStyle = '#3d3d44';
      context.fillRect(item.x + 6, item.y + 6, item.width - 12, 12);
      context.fillStyle = PALETTE.ovenFire;
      context.beginPath();
      context.moveTo(item.x + 14, item.y + item.height - 8);
      context.lineTo(item.x + item.width / 2, item.y + 26 + flicker);
      context.lineTo(item.x + item.width - 14, item.y + item.height - 8);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.ovenGlow;
      context.beginPath();
      context.moveTo(item.x + 22, item.y + item.height - 8);
      context.lineTo(item.x + item.width / 2, item.y + 44);
      context.lineTo(item.x + item.width - 22, item.y + item.height - 8);
      context.closePath();
      context.fill();
      context.fillStyle = '#111';
      context.fillRect(item.x + item.width / 2 - 3, item.y - 16, 6, 16);
    } else if (item.kind === OBST_KNIFE) {
      // A carving knife flying at head height: duck under it.
      const cx = item.x;
      const cy = item.y + item.height / 2;
      context.strokeStyle = 'rgba(255,255,255,0.55)';
      context.lineWidth = 2;
      for (let line = 0; line < 3; line += 1) {
        context.beginPath();
        context.moveTo(cx - 26 - line * 14, cy - 8 + line * 8);
        context.lineTo(cx - 6 - line * 14, cy - 8 + line * 8);
        context.stroke();
      }
      context.fillStyle = PALETTE.handle;
      context.fillRect(cx, cy - 7, 20, 14);
      context.fillStyle = PALETTE.knife;
      context.beginPath();
      context.moveTo(cx + 20, cy - 10);
      context.lineTo(cx + item.width, cy);
      context.lineTo(cx + 20, cy + 10);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.knifeEdge;
      context.fillRect(cx + 20, cy - 1, item.width - 20, 2);
    }
  }

  function drawPickup(item, state) {
    const bob = Math.sin(state.elapsed * 4 + item.x * 0.02) * 3;
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + bob;
    if (item.kind === PICK_CORN) {
      context.fillStyle = PALETTE.cornLeaf;
      context.beginPath();
      context.ellipse(cx, cy + 8, 12, 7, -0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(cx, cy - 2, 9, 13, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#d9a92f';
      for (let row = -1; row <= 1; row += 1) {
        context.fillRect(cx - 6, cy - 8 + row * 7, 12, 2);
      }
    } else if (item.kind === PICK_FEATHER) {
      context.save();
      context.translate(cx, cy);
      context.rotate(0.5 + Math.sin(state.elapsed * 3) * 0.2);
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(0, 0, 7, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff3c4';
      context.beginPath();
      context.ellipse(0, -4, 3, 9, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    } else if (item.kind === PICK_PIE) {
      context.fillStyle = PALETTE.pie;
      context.beginPath();
      context.moveTo(cx - 14, cy + 8);
      context.lineTo(cx + 14, cy + 8);
      context.lineTo(cx + 14, cy - 8);
      context.closePath();
      context.fill();
      context.fillStyle = '#f7ead0';
      context.fillRect(cx - 14, cy + 8, 28, 5);
      context.fillStyle = '#fff';
      context.beginPath();
      context.arc(cx + 4, cy - 4, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawField(state) {
    drawSky(state);
    drawHills(state);
    drawScenery(state);
    for (let index = 0; index < state.pickups.length; index += 1) {
      const item = state.pickups[index];
      if (item.active) drawPickup(item, state);
    }
    for (let index = 0; index < state.obstacles.length; index += 1) {
      const item = state.obstacles[index];
      if (item.active) drawObstacle(item, state);
    }
    drawFarmer(state);
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state);
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(Math.floor(state.score)), 24, 18, 30, PALETTE.text, 'left');
    text(levelLabel(state.level), 24, 54, 20, PALETTE.muted, 'left');
    // Distance progress bar to the forest gate.
    const barX = 420;
    const barW = 440;
    const barY = 22;
    const progress = Math.min(1, state.distance / GOAL_DISTANCE);
    const distanceText = distanceLabel(`${Math.floor(state.distance)}m / ${GOAL_DISTANCE}m`);
    context.font = `20px ${FONT}`;
    const distanceWidth = context.measureText(distanceText).width;
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(FIELD.width / 2 - distanceWidth / 2 - 10, 46, distanceWidth + 20, 28);
    text(distanceText, FIELD.width / 2, 52, 20, PALETTE.text, 'center');
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(barX, barY, barW, 16);
    context.fillStyle = PALETTE.good;
    context.fillRect(barX, barY, barW * progress, 16);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 2;
    context.strokeRect(barX, barY, barW, 16);
    drawTree(barX + barW + 26, barY + 40, 0.45);
    text('FOREST', barX + barW + 26, barY + 44, 13, PALETTE.text, 'center');
    // Hearts.
    const firstHeart = FIELD.width - 24 - LIVES * (HEART + 8) + 8;
    for (let life = 0; life < LIVES; life += 1) {
      const hx = firstHeart + life * (HEART + 8);
      const hy = 26;
      context.fillStyle = life < state.lives ? PALETTE.wattle : 'rgba(0,0,0,0.35)';
      context.beginPath();
      context.moveTo(hx + 11, hy + 18);
      context.bezierCurveTo(hx - 4, hy + 6, hx + 2, hy - 4, hx + 11, hy + 4);
      context.bezierCurveTo(hx + 20, hy - 4, hx + 26, hy + 6, hx + 11, hy + 18);
      context.fill();
    }
    text('Lives', firstHeart - 12, 18, 24, PALETTE.text, 'right');
    // Farmer gap bar: how close the farmer is behind the turkey.
    const gapX = 24;
    const gapY = FIELD.height - 44;
    const gapW = 240;
    text('FARMER', gapX, gapY - 24, 16, PALETTE.danger, 'left');
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(gapX, gapY, gapW, 12);
    context.fillStyle = state.farmerGap < 30 ? PALETTE.danger : PALETTE.ovenGlow;
    context.fillRect(gapX, gapY, gapW * (state.farmerGap / 100), 12);
    context.strokeStyle = PALETTE.text;
    context.lineWidth = 1;
    context.strokeRect(gapX, gapY, gapW, 12);
    text('YOU', gapX + gapW + 12, gapY - 2, 16, PALETTE.text, 'left');
    text(cornLabel(state.cornEaten), FIELD.width - 24, FIELD.height - 40, 18, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center');
  }

  const TITLE_LINES = [
    'Thanksgiving morning. The farmer is coming for you,',
    'the oven is hot and the carving knife is out.',
    'Run 1500 m to the forest and you are free.',
    '',
    'Space / Up / Click — jump · Down — duck under knives',
    'Hold Right — sprint · Hold Left — slow down',
    'P — pause · M — sound',
    'Jump fences, hay bales and ovens. Eat corn to pull away.',
    '',
  ];
  const PAUSED_LINES = ['The farmer waits. The oven stays hot.'];
  const CAUGHT_LINES = ['', '', '', ''];
  const ESCAPED_LINES = ['', '', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, bestDistance) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[9] = `${bestLabel(best)}   ${bestDistanceLabel(Math.floor(bestDistance))}m`;
      drawPanel('TURKEY RUN', TITLE_LINES, 'Press Space or click to run for your life');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      if (state.escaped) {
        ESCAPED_LINES[0] = 'You made it to the forest — free!';
        ESCAPED_LINES[1] = finalScoreLabel(Math.floor(state.score));
        ESCAPED_LINES[2] = finalDistanceLabel(`${Math.floor(state.distance)}m — the whole way home`);
        ESCAPED_LINES[3] = bestLabel(best);
        drawPanel('ESCAPED!', ESCAPED_LINES, 'Press Space or click to run again');
      } else {
        CAUGHT_LINES[0] = 'The farmer caught you. Dinner is served.';
        CAUGHT_LINES[1] = finalScoreLabel(Math.floor(state.score));
        CAUGHT_LINES[2] = finalDistanceLabel(`${Math.floor(state.distance)}m of ${GOAL_DISTANCE}m to freedom`);
        CAUGHT_LINES[3] = bestLabel(best);
        drawPanel('CAUGHT FOR DINNER', CAUGHT_LINES, 'Press Space or click to try again');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
