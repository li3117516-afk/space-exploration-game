// 星尘拾遗 — every pixel the game draws: nebula sky, glowing worlds, the salvage
// ship, the HUD (fuel, relics, score, clock, minimap, discovery log) and the screens.
import {
  FUEL_MAX, HOME, RANKS, RELICS_TO_WIN, SHIP, STAR, WORLD,
} from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, missionClock } from './world.js';
import { makeRandom, range } from './random.js';

const TAU = Math.PI * 2;
let background = null;
let backgroundSeed = -1;

/** Pre-render the deep-space backdrop once per seed: nebulae and stars. */
function ensureBackground(world) {
  if (background && backgroundSeed === world.seed) return background;
  const off = document.createElement('canvas');
  off.width = WORLD.width;
  off.height = WORLD.height;
  const g = off.getContext('2d');
  const grad = g.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(0.5, '#0a1024');
  grad.addColorStop(1, '#120a24');
  g.fillStyle = grad;
  g.fillRect(0, 0, WORLD.width, WORLD.height);

  // Nebula clouds: soft radial washes of violet, teal and ember.
  const rng = makeRandom(world.seed + 99);
  const clouds = [
    { x: 480, y: 420, r: 620, c: 'rgba(124, 77, 255, 0.16)' },
    { x: 2350, y: 480, r: 560, c: 'rgba(32, 178, 170, 0.14)' },
    { x: 2100, y: 1560, r: 640, c: 'rgba(255, 122, 60, 0.10)' },
    { x: 700, y: 1650, r: 520, c: 'rgba(64, 110, 255, 0.12)' },
    { x: 1400, y: 950, r: 700, c: 'rgba(255, 190, 110, 0.07)' },
  ];
  for (const cl of clouds) {
    const rg = g.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
    rg.addColorStop(0, cl.c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(cl.x - cl.r, cl.y - cl.r, cl.r * 2, cl.r * 2);
  }
  // Faint dust lanes inside the clouds.
  for (let i = 0; i < 130; i += 1) {
    const cl = clouds[Math.floor(rng() * clouds.length)];
    g.fillStyle = `rgba(255,255,255,${range(rng, 0.015, 0.05)})`;
    g.beginPath();
    g.arc(cl.x + range(rng, -cl.r, cl.r) * 0.7, cl.y + range(rng, -cl.r, cl.r) * 0.7, range(rng, 0.6, 2.2), 0, TAU);
    g.fill();
  }
  // Stars, drawn once here (twinkle is added live for the brightest few).
  for (const s of world.stars) {
    g.fillStyle = `rgba(255,255,255,${s.a})`;
    g.beginPath();
    g.arc(s.x, s.y, s.r, 0, TAU);
    g.fill();
  }
  background = off;
  backgroundSeed = world.seed;
  return off;
}

/** Draw one planet with its own surface character, lit from the star. */
function drawPlanet(g, p, time, labelClear) {
  const dx = STAR.x - p.x;
  const dy = STAR.y - p.y;
  const dl = Math.hypot(dx, dy) || 1;
  const lx = p.x + (dx / dl) * p.radius * 0.28;
  const ly = p.y + (dy / dl) * p.radius * 0.28;

  // Atmosphere halo.
  const halo = g.createRadialGradient(p.x, p.y, p.radius * 0.8, p.x, p.y, p.radius * 1.55);
  halo.addColorStop(0, p.colors.atmo);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(p.x, p.y, p.radius * 1.55, 0, TAU);
  g.fill();

  // Body: light side toward the star, dark limb away from it.
  const body = g.createRadialGradient(lx, ly, p.radius * 0.1, p.x, p.y, p.radius);
  body.addColorStop(0, p.colors.light);
  body.addColorStop(0.45, p.colors.base);
  body.addColorStop(1, p.colors.dark);
  g.fillStyle = body;
  g.beginPath();
  g.arc(p.x, p.y, p.radius, 0, TAU);
  g.fill();

  const rng = makeRandom(p.x * 7 + p.y * 13);
  g.save();
  g.beginPath();
  g.arc(p.x, p.y, p.radius, 0, TAU);
  g.clip();
  if (p.kind === 'gas') {
    // Bands and the great storm eye.
    for (let i = 0; i < 7; i += 1) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(60,20,0,0.16)';
      const bandY = p.y - p.radius + (i + 0.5) * (p.radius * 2 / 7);
      g.fillRect(p.x - p.radius, bandY - p.radius * 0.09, p.radius * 2, p.radius * 0.18);
    }
    g.fillStyle = 'rgba(214, 74, 44, 0.85)';
    g.beginPath();
    g.ellipse(p.x + p.radius * 0.25, p.y + p.radius * 0.3, p.radius * 0.26, p.radius * 0.15, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255, 190, 120, 0.7)';
    g.beginPath();
    g.ellipse(p.x + p.radius * 0.25, p.y + p.radius * 0.3, p.radius * 0.15, p.radius * 0.08, 0, 0, TAU);
    g.fill();
    // Ring, tilted.
    g.strokeStyle = 'rgba(242, 210, 160, 0.55)';
    g.lineWidth = 5;
    g.beginPath();
    g.ellipse(p.x, p.y, p.radius * 1.7, p.radius * 0.42, -0.28, 0, TAU);
    g.stroke();
    g.strokeStyle = 'rgba(242, 210, 160, 0.25)';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(p.x, p.y, p.radius * 1.85, p.radius * 0.48, -0.28, 0, TAU);
    g.stroke();
  } else if (p.kind === 'lava') {
    // Glowing cracks.
    g.strokeStyle = 'rgba(255, 140, 50, 0.9)';
    g.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const a = rng() * TAU;
      const r0 = p.radius * range(rng, 0.15, 0.5);
      const r1 = p.radius * range(rng, 0.55, 0.9);
      g.beginPath();
      g.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0);
      g.lineTo(p.x + Math.cos(a + 0.5) * r1, p.y + Math.sin(a + 0.5) * r1);
      g.stroke();
    }
    g.fillStyle = 'rgba(255, 190, 90, 0.85)';
    g.beginPath();
    g.arc(p.x - p.radius * 0.3, p.y + p.radius * 0.25, p.radius * 0.1, 0, TAU);
    g.fill();
  } else if (p.kind === 'ice') {
    // Ice caps and fracture lines.
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(p.x, p.y - p.radius * 0.72, p.radius * 0.62, p.radius * 0.3, 0, 0, TAU);
    g.fill();
    g.beginPath();
    g.ellipse(p.x, p.y + p.radius * 0.78, p.radius * 0.5, p.radius * 0.22, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(120, 170, 210, 0.6)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 5; i += 1) {
      const a = rng() * TAU;
      g.beginPath();
      g.moveTo(p.x + Math.cos(a) * p.radius * 0.2, p.y + Math.sin(a) * p.radius * 0.2);
      g.lineTo(p.x + Math.cos(a) * p.radius * 0.85, p.y + Math.sin(a) * p.radius * 0.85);
      g.stroke();
    }
  } else if (p.kind === 'wreck') {
    // Broken station ribs and blinking beacon.
    g.strokeStyle = 'rgba(40,40,48,0.9)';
    g.lineWidth = 4;
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + 0.4;
      g.beginPath();
      g.moveTo(p.x + Math.cos(a) * p.radius * 0.2, p.y + Math.sin(a) * p.radius * 0.2);
      g.lineTo(p.x + Math.cos(a) * p.radius * 0.95, p.y + Math.sin(a) * p.radius * 0.95);
      g.stroke();
    }
    g.strokeStyle = 'rgba(150,150,165,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(p.x, p.y, p.radius * 0.55, 0.6, 2.6);
    g.stroke();
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    g.fillStyle = `rgba(255, 80, 80, ${0.4 + 0.6 * blink})`;
    g.beginPath();
    g.arc(p.x + p.radius * 0.55, p.y - p.radius * 0.5, 3.5, 0, TAU);
    g.fill();
  } else {
    // Rock / ocean: craters or cloud swirls.
    for (let i = 0; i < 9; i += 1) {
      const a = rng() * TAU;
      const rr = range(rng, 0.1, 0.75) * p.radius;
      const cx = p.x + Math.cos(a) * rr;
      const cy = p.y + Math.sin(a) * rr;
      if (p.kind === 'ocean') {
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.beginPath();
        g.ellipse(cx, cy, range(rng, 8, 18), range(rng, 3, 6), rng() * TAU, 0, TAU);
        g.fill();
      } else {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.beginPath();
        g.arc(cx, cy, range(rng, 3, 9), 0, TAU);
        g.fill();
      }
    }
    if (p.kind === 'ocean') {
      g.fillStyle = 'rgba(20, 90, 70, 0.5)';
      g.beginPath();
      g.ellipse(p.x - p.radius * 0.2, p.y + p.radius * 0.1, p.radius * 0.4, p.radius * 0.25, 0.5, 0, TAU);
      g.fill();
    }
  }
  g.restore();

  // Name tag under the planet, and a tick when its relic is found.
  // Skipped when it would sit under a HUD panel and show through dimly.
  if (!labelClear || labelClear(p.x, p.y + p.radius + 28, 70)) {
    g.font = '600 13px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(230, 238, 255, 0.92)';
    g.fillText(p.scanned ? `${p.name} ✓` : p.name, p.x, p.y + p.radius + 20);
    g.font = '11px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = 'rgba(160, 175, 205, 0.8)';
    g.fillText(p.en, p.x, p.y + p.radius + 36);
  }
}

/** The home station: a ringed dock with a warm beacon. */
function drawHome(g, time, labelClear) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 2);
  const glow = g.createRadialGradient(HOME.x, HOME.y, 4, HOME.x, HOME.y, HOME.radius * 2.2);
  glow.addColorStop(0, `rgba(255, 205, 110, ${0.25 * pulse})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(HOME.x, HOME.y, HOME.radius * 2.2, 0, TAU);
  g.fill();
  g.strokeStyle = '#e8c87a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(HOME.x, HOME.y, HOME.radius, 0, TAU);
  g.stroke();
  g.strokeStyle = 'rgba(232, 200, 122, 0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(HOME.x, HOME.y, HOME.radius * 0.62, time * 0.4, time * 0.4 + Math.PI * 1.5);
  g.stroke();
  g.fillStyle = '#ffdf9e';
  g.beginPath();
  g.arc(HOME.x, HOME.y, 5, 0, TAU);
  g.fill();
  if (!labelClear || labelClear(HOME.x, HOME.y + HOME.radius + 28, 70)) {
    g.font = '600 13px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = 'rgba(255, 226, 160, 0.95)';
    g.fillText(HOME.name, HOME.x, HOME.y + HOME.radius + 20);
    g.font = '11px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = 'rgba(200, 185, 140, 0.8)';
    g.fillText(HOME.en, HOME.x, HOME.y + HOME.radius + 36);
  }
}

/** The salvage ship: a dart silhouette with a flickering engine flame. */
function drawShip(g, world, time) {
  const s = world.ship;
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  if (s.thrusting) {
    const flick = 14 + Math.sin(time * 42) * 5 + Math.random() * 4;
    const flame = g.createLinearGradient(-12, 0, -12 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 50, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 20, 0)');
    g.fillStyle = flame;
    g.beginPath();
    g.moveTo(-12, -5);
    g.lineTo(-12 - flick, 0);
    g.lineTo(-12, 5);
    g.closePath();
    g.fill();
  }
  // Hull.
  const hull = g.createLinearGradient(-14, 0, 18, 0);
  hull.addColorStop(0, '#5b6b84');
  hull.addColorStop(0.6, '#aebdd4');
  hull.addColorStop(1, '#e8f0ff');
  g.fillStyle = hull;
  g.beginPath();
  g.moveTo(20, 0);
  g.lineTo(-8, -11);
  g.lineTo(-14, -6);
  g.lineTo(-14, 6);
  g.lineTo(-8, 11);
  g.closePath();
  g.fill();
  // Swept wings.
  g.fillStyle = '#3d4c66';
  g.beginPath();
  g.moveTo(-4, -6);
  g.lineTo(-16, -16);
  g.lineTo(-12, -4);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(-4, 6);
  g.lineTo(-16, 16);
  g.lineTo(-12, 4);
  g.closePath();
  g.fill();
  // Cockpit.
  g.fillStyle = '#7fe0ff';
  g.beginPath();
  g.arc(8, 0, 3.4, 0, TAU);
  g.fill();
  g.restore();

  // Scanning ring while a scan is running.
  if (world.scan) {
    const p = world.scan.planet;
    const prog = world.scan.progress;
    g.strokeStyle = 'rgba(127, 224, 255, 0.85)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(s.x, s.y, 30, -Math.PI / 2, -Math.PI / 2 + prog * TAU);
    g.stroke();
    g.strokeStyle = 'rgba(127, 224, 255, 0.25)';
    g.beginPath();
    g.arc(s.x, s.y, 30, 0, TAU);
    g.stroke();
    g.font = '600 12px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    const label = `扫描 ${p.name} ${Math.floor(prog * 100)}%`;
    const tw = g.measureText(label).width;
    g.fillStyle = 'rgba(5, 10, 24, 0.7)';
    roundRect(g, s.x - tw / 2 - 8, s.y - 58, tw + 16, 22, 11);
    g.fill();
    g.fillStyle = '#bfefff';
    g.fillText(label, s.x, s.y - 42);
  }
}

/** Draw the dashed guidance line to the current target. */
function drawNavLine(g, world, time, labelClear) {
  const target = world.planets.find((p) => p.id === world.targetId);
  const body = target || (world.targetId === 'home' ? HOME : null);
  if (!body) return;
  const s = world.ship;
  const pulse = 0.45 + 0.25 * Math.sin(time * 4);
  g.save();
  g.setLineDash([8, 8]);
  g.strokeStyle = `rgba(127, 224, 255, ${pulse})`;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(s.x, s.y);
  g.lineTo(body.x, body.y);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = `rgba(127, 224, 255, ${0.6 + 0.4 * Math.sin(time * 4)})`;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(body.x, body.y, (body.radius || 34) + 12 + Math.sin(time * 3) * 3, 0, TAU);
  g.stroke();
  const d = Math.hypot(body.x - s.x, body.y - s.y);
  const mx = (s.x + body.x) / 2;
  const my = (s.y + body.y) / 2;
  // Close in, the label would sit on the planet itself: skip it there.
  if (d > 220 && (!labelClear || labelClear(mx, my - 10, 110))) {
    g.font = '12px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#bfefff';
    g.fillText(`${body.name} · ${Math.round(d)}m`, mx, my - 10);
  }
  g.restore();
}

/** The HUD: fuel, relics, score, clock, minimap and the discovery log. */
function drawHud(g, world, vw, vh) {
  const pad = 16;
  // Top-left resource cluster.
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const panelW = 300;
  const panelH = 96;
  g.fillStyle = 'rgba(6, 12, 26, 0.72)';
  roundRect(g, pad, pad, panelW, panelH, 10);
  g.fill();
  g.strokeStyle = 'rgba(127, 180, 255, 0.35)';
  g.lineWidth = 1;
  roundRect(g, pad, pad, panelW, panelH, 10);
  g.stroke();

  g.font = '700 13px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#9db8e8';
  g.fillText('燃 料  FUEL', pad + 14, pad + 22);
  const fuelW = 190;
  const fuelRatio = Math.max(0, world.fuel / FUEL_MAX);
  const fuelColor = fuelRatio > 0.5 ? '#58d68d' : fuelRatio > 0.2 ? '#f5b942' : '#ef5350';
  g.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(g, pad + 14, pad + 30, fuelW, 14, 7);
  g.fill();
  g.fillStyle = fuelColor;
  if (fuelRatio > 0) {
    roundRect(g, pad + 14, pad + 30, Math.max(14, fuelW * fuelRatio), 14, 7);
    g.fill();
  }
  g.font = '700 14px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#ffffff';
  g.fillText(`${Math.ceil(world.fuel)}`, pad + 14 + fuelW + 10, pad + 43);

  g.font = '700 13px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#9db8e8';
  g.fillText('遗 物  RELICS', pad + 14, pad + 68);
  for (let i = 0; i < RELICS_TO_WIN; i += 1) {
    const cx = pad + 96 + i * 24;
    const cy = pad + 63;
    g.save();
    g.translate(cx, cy);
    g.rotate(Math.PI / 4);
    g.fillStyle = i < world.relics ? '#ffd166' : 'rgba(255,255,255,0.18)';
    g.fillRect(-6, -6, 12, 12);
    g.restore();
  }
  g.font = '700 14px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#ffffff';
  g.fillText(`${world.relics} / ${RELICS_TO_WIN}`, pad + 96 + RELICS_TO_WIN * 24 + 8, pad + 68);

  g.font = '700 13px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#9db8e8';
  g.fillText('分 数', pad + 14, pad + 90 - 2);
  g.fillStyle = '#ffffff';
  g.fillText(`${world.score}`, pad + 70, pad + 88);
  g.fillStyle = '#9db8e8';
  g.fillText('时间', pad + 150, pad + 88);
  g.fillStyle = '#ffffff';
  g.fillText(missionClock(world), pad + 196, pad + 88);

  // Objective line under the panel.
  g.font = '13px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = world.relics >= RELICS_TO_WIN ? '#ffd166' : 'rgba(220, 232, 255, 0.9)';
  const objective = world.relics >= RELICS_TO_WIN
    ? `遗物已集齐，返回归航站完成任务！`
    : `目标：扫描星球集齐 ${RELICS_TO_WIN} 件遗物（已找到 ${world.relics} 件），再返回归航站。`;
  g.fillText(objective, pad, pad + panelH + 22);

  // Minimap, top-right.
  const mapW = 216;
  const mapH = 146;
  const mapX = vw - mapW - pad;
  const mapY = pad;
  g.fillStyle = 'rgba(6, 12, 26, 0.72)';
  roundRect(g, mapX, mapY, mapW, mapH, 10);
  g.fill();
  g.strokeStyle = 'rgba(127, 180, 255, 0.35)';
  roundRect(g, mapX, mapY, mapW, mapH, 10);
  g.stroke();
  const sx = mapW / WORLD.width;
  const sy = mapH / WORLD.height;
  g.fillStyle = '#ffd9a0';
  g.beginPath();
  g.arc(mapX + STAR.x * sx, mapY + STAR.y * sy, 5, 0, TAU);
  g.fill();
  for (const p of world.planets) {
    g.fillStyle = p.scanned ? '#ffd166' : p.colors.light;
    g.beginPath();
    g.arc(mapX + p.x * sx, mapY + p.y * sy, p.scanned ? 4 : 3, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#ffdf9e';
  g.fillRect(mapX + HOME.x * sx - 2, mapY + HOME.y * sy - 2, 5, 5);
  for (const pod of world.pods) {
    if (pod.taken) continue;
    g.fillStyle = '#7fe0a8';
    g.fillRect(mapX + pod.x * sx - 1.5, mapY + pod.y * sy - 1.5, 3, 3);
  }
  // Ship marker on the map.
  g.save();
  g.translate(mapX + world.ship.x * sx, mapY + world.ship.y * sy);
  g.rotate(world.ship.angle);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(6, 0);
  g.lineTo(-4, -4);
  g.lineTo(-4, 4);
  g.closePath();
  g.fill();
  g.restore();
  g.font = '11px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(160, 175, 205, 0.9)';
  g.fillText('星 图', mapX + 10, mapY + mapH - 8);

  // Discovery log, right side below the minimap.
  const logW = 300;
  const logX = vw - logW - pad;
  const logY = mapY + mapH + 12;
  const logH = 218;
  g.fillStyle = 'rgba(6, 12, 26, 0.72)';
  roundRect(g, logX, logY, logW, logH, 10);
  g.fill();
  g.strokeStyle = 'rgba(127, 180, 255, 0.35)';
  roundRect(g, logX, logY, logW, logH, 10);
  g.stroke();
  g.font = '700 13px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#9db8e8';
  g.fillText('发现日志  DISCOVERY LOG', logX + 12, logY + 20);
  g.strokeStyle = 'rgba(127, 180, 255, 0.25)';
  g.beginPath();
  g.moveTo(logX + 12, logY + 28);
  g.lineTo(logX + logW - 12, logY + 28);
  g.stroke();
  const entries = world.log.slice(-5);
  g.font = '12.5px "Segoe UI", system-ui, sans-serif';
  let entryY = logY + 50;
  for (const e of entries) {
    g.fillStyle = '#7fe0ff';
    g.fillText(e.time, logX + 12, entryY);
    g.fillStyle = 'rgba(230, 238, 255, 0.92)';
    const lines = wrapText(g, e.text, logX + 62, entryY, logW - 74, 15);
    entryY += lines * 15 + 12;
    if (entryY > logY + logH - 10) break;
  }
  if (entries.length === 0) {
    g.fillStyle = 'rgba(160, 175, 205, 0.85)';
    g.fillText('暂无发现——飞向一颗星球，按 E 扫描。', logX + 12, logY + 52);
  }

  // Controls hint, bottom-left.
  g.font = '12px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(200, 212, 235, 0.75)';
  g.fillText('W / ↑ 推进　A D 转向　S 制动　E 扫描　点击星球设为目标　Shift 自动导航　M 静音', pad, vh - 16);

  // Low-fuel flash.
  if (world.fuel <= 20 && world.screen === SCREEN_PLAY) {
    const blink = 0.55 + 0.45 * Math.sin(world.time * 6);
    g.font = '700 15px "Segoe UI", system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = `rgba(239, 83, 80, ${blink})`;
    g.fillText('⚠ 燃料不足 — 前往云海或回收燃料舱', vw / 2, 34);
    g.textAlign = 'left';
  }

  // Discovery banner.
  if (world.banner && world.time < world.banner.until) {
    const remain = world.banner.until - world.time;
    const alpha = Math.min(1, remain / 0.8);
    const bw = 460;
    const bx = (vw - bw) / 2;
    const by = 76;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(10, 20, 44, 0.88)';
    roundRect(g, bx, by, bw, 74, 12);
    g.fill();
    g.strokeStyle = 'rgba(255, 209, 102, 0.8)';
    g.lineWidth = 1.5;
    roundRect(g, bx, by, bw, 74, 12);
    g.stroke();
    g.textAlign = 'center';
    g.font = '700 17px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = '#ffd166';
    g.fillText(world.banner.title, vw / 2, by + 28);
    g.font = '13px "Segoe UI", system-ui, sans-serif';
    g.fillStyle = 'rgba(230, 238, 255, 0.95)';
    g.fillText(world.banner.body, vw / 2, by + 54);
    g.restore();
    g.textAlign = 'left';
  }
}

function wrapText(g, text, x, y, maxWidth, lineHeight) {
  // The log lines are short; wrap only when a line would overflow the panel.
  // Returns how many lines were drawn.
  if (g.measureText(text).width <= maxWidth) {
    g.fillText(text, x, y);
    return 1;
  }
  let line = '';
  let yy = y;
  let count = 1;
  for (const ch of text) {
    if (g.measureText(line + ch).width > maxWidth && line) {
      g.fillText(line, x, yy);
      line = ch;
      yy += lineHeight;
      count += 1;
    } else {
      line += ch;
    }
  }
  g.fillText(line, x, yy);
  return count;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function centerPanel(g, vw, vh, w, h) {
  const x = (vw - w) / 2;
  const y = (vh - h) / 2;
  g.fillStyle = 'rgba(5, 10, 24, 0.93)';
  roundRect(g, x, y, w, h, 16);
  g.fill();
  g.strokeStyle = 'rgba(127, 180, 255, 0.45)';
  g.lineWidth = 1.5;
  roundRect(g, x, y, w, h, 16);
  g.stroke();
  return { x, y };
}

/** Title screen over the live starfield. */
function drawTitle(g, world, vw, vh, time) {
  g.fillStyle = 'rgba(4, 8, 20, 0.45)';
  g.fillRect(0, 0, vw, vh);
  const { x, y } = centerPanel(g, vw, vh, 640, 400);
  g.textAlign = 'center';
  g.font = '700 46px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#f2f6ff';
  g.fillText('星尘拾遗', vw / 2, y + 78);
  g.font = '700 20px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#7fe0ff';
  g.fillText('R E L I C   D R I F T', vw / 2, y + 112);
  g.font = '14.5px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(220, 232, 255, 0.92)';
  g.fillText('晨曦星系的六颗星球上，散落着一个失落文明的遗物。', vw / 2, y + 158);
  g.fillText('驾驶拾遗船出发：扫描星球、找回遗物，再活着飞回归航站。', vw / 2, y + 184);
  g.font = '13.5px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(180, 195, 225, 0.9)';
  g.fillText('W / ↑ 推进 · A D 转向 · S 制动 · E 扫描星球 · 点击星球设为目标', vw / 2, y + 226);
  g.fillText('Shift 自动导航 · 燃料耗尽又漂不动时，任务就结束了', vw / 2, y + 250);
  g.fillText('云海可以补充燃料，漂流的燃料舱也可以', vw / 2, y + 274);
  const blink = 0.6 + 0.4 * Math.sin(time * 3.2);
  g.font = '700 18px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = `rgba(255, 209, 102, ${blink})`;
  g.fillText('按 ENTER 或点击开始', vw / 2, y + 330);
  g.textAlign = 'left';
}

/** Victory screen with the score breakdown. */
function drawWin(g, world, vw, vh) {
  g.fillStyle = 'rgba(4, 8, 20, 0.55)';
  g.fillRect(0, 0, vw, vh);
  const b = world.winBreakdown || { relics: 0, fuel: 0, timeBonus: 0, total: world.score, time: '00:00', fuelLeft: 0 };
  const { x, y } = centerPanel(g, vw, vh, 560, 420);
  g.textAlign = 'center';
  g.font = '700 40px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#ffd166';
  g.fillText('任务完成', vw / 2, y + 70);
  g.font = '15px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(220, 232, 255, 0.92)';
  g.fillText('五件遗物全部带回归航站，失落文明的故事得以续写。', vw / 2, y + 104);
  const rows = [
    ['遗物', `${world.relics} 件`, `+${b.relics}`],
    ['剩余燃料', `${b.fuelLeft}`, `+${b.fuel}`],
    ['时间奖励', b.time, `+${b.timeBonus}`],
    ['总分', '', `${b.total}`],
  ];
  g.font = '15px "Segoe UI", system-ui, sans-serif';
  rows.forEach((row, i) => {
    const ry = y + 150 + i * 36;
    g.textAlign = 'left';
    g.fillStyle = 'rgba(200, 212, 235, 0.9)';
    g.fillText(row[0], x + 90, ry);
    g.fillStyle = '#ffffff';
    g.fillText(row[1], x + 240, ry);
    g.textAlign = 'right';
    g.fillStyle = i === 3 ? '#ffd166' : '#ffffff';
    g.font = i === 3 ? '700 18px "Segoe UI", system-ui, sans-serif' : '15px "Segoe UI", system-ui, sans-serif';
    g.fillText(row[2], x + 470, ry);
    g.font = '15px "Segoe UI", system-ui, sans-serif';
  });
  const rank = rankForScore(world.score);
  g.textAlign = 'center';
  g.font = '700 30px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#7fe0ff';
  g.fillText(`评级 ${rank.letter} · ${rank.label}`, vw / 2, y + 330);
  g.font = '14px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(180, 195, 225, 0.9)';
  g.fillText('按 R 再飞一次', vw / 2, y + 372);
  g.textAlign = 'left';
}

/** Game-over screen: stranded, out of fuel. */
function drawOver(g, world, vw, vh) {
  g.fillStyle = 'rgba(4, 6, 16, 0.6)';
  g.fillRect(0, 0, vw, vh);
  const { x, y } = centerPanel(g, vw, vh, 560, 360);
  g.textAlign = 'center';
  g.font = '700 38px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = '#ef8a80';
  g.fillText('燃料耗尽', vw / 2, y + 70);
  g.font = '15px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(220, 232, 255, 0.92)';
  g.fillText('飞船静静漂流在黑暗中，星星还在，路却走完了。', vw / 2, y + 106);
  g.fillText(`找到遗物 ${world.relics} / ${RELICS_TO_WIN}　·　得分 ${world.score}　·　坚持了 ${missionClock(world)}`, vw / 2, y + 150);
  g.font = '14px "Segoe UI", system-ui, sans-serif';
  g.fillStyle = 'rgba(180, 195, 225, 0.9)';
  g.fillText('下次记得：云海能加油，路上的燃料舱别错过。', vw / 2, y + 200);
  g.fillText('按 R 重新出发', vw / 2, y + 240);
  g.textAlign = 'left';
}

function rankForScore(score) {
  for (const r of RANKS) if (score >= r.min) return r;
  return RANKS[RANKS.length - 1];
}

/**
 * Draw the whole frame. `view` is { x, y, zoom } — the camera centre in world
 * coordinates — and `time` drives flicker and pulses. The HUD is drawn in screen space.
 */
export function draw(g, world, vw, vh, view, time) {
  const bg = ensureBackground(world);
  g.save();
  // Camera: centre on the ship (or the staged view), with a shake offset.
  const shakeX = world.shake ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake ? (Math.random() - 0.5) * world.shake : 0;
  // World-space labels (planet names, nav distance) must not sit under a
  // semi-transparent HUD panel: they would show through dimly, like a ghost.
  const toScreen = (wx, wy) => ({
    x: (wx - view.x + shakeX) * view.zoom + vw / 2,
    y: (wy - view.y + shakeY) * view.zoom + vh / 2,
  });
  const hudZones = [
    { x: 8, y: 8, w: 324, h: 148 }, // fuel/relic panel + objective line
    { x: vw - 240, y: 8, w: 248, h: 162 }, // minimap
    { x: vw - 324, y: 166, w: 332, h: 234 }, // discovery log
    { x: 8, y: vh - 40, w: 660, h: 48 }, // controls hint
    { x: vw / 2 - 240, y: 68, w: 480, h: 90 }, // discovery banner
  ];
  const labelClear = (wx, wy, halfW) => {
    const s = toScreen(wx, wy);
    const box = { x: s.x - halfW, y: s.y - 14, w: halfW * 2, h: 28 };
    return !hudZones.some((z) => box.x < z.x + z.w && box.x + box.w > z.x && box.y < z.y + z.h && box.y + box.h > z.y);
  };
  g.translate(vw / 2, vh / 2);
  g.scale(view.zoom, view.zoom);
  g.translate(-view.x + shakeX, -view.y + shakeY);
  g.drawImage(bg, 0, 0);

  // Orbit guides around the star.
  g.strokeStyle = 'rgba(140, 170, 230, 0.14)';
  g.lineWidth = 1;
  for (const p of world.planets) {
    const r = Math.hypot(p.x - STAR.x, p.y - STAR.y);
    g.beginPath();
    g.ellipse(STAR.x, STAR.y, r, r * 0.72, 0, 0, TAU);
    g.stroke();
  }

  // The star itself.
  const glow = g.createRadialGradient(STAR.x, STAR.y, 10, STAR.x, STAR.y, STAR.radius * 3.2);
  glow.addColorStop(0, 'rgba(255, 225, 160, 0.9)');
  glow.addColorStop(0.25, 'rgba(255, 190, 110, 0.45)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(STAR.x, STAR.y, STAR.radius * 3.2, 0, TAU);
  g.fill();
  const core = g.createRadialGradient(STAR.x - 18, STAR.y - 18, 4, STAR.x, STAR.y, STAR.radius);
  core.addColorStop(0, '#fff7dd');
  core.addColorStop(0.6, '#ffd9a0');
  core.addColorStop(1, '#ff9a3c');
  g.fillStyle = core;
  g.beginPath();
  g.arc(STAR.x, STAR.y, STAR.radius, 0, TAU);
  g.fill();

  // Twinkling bright stars on top of the backdrop.
  for (const s of world.stars) {
    if (s.r < 1.4) continue;
    const a = s.a * (0.6 + 0.4 * Math.sin(time * 2 + s.tw));
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.beginPath();
    g.arc(s.x, s.y, s.r, 0, TAU);
    g.fill();
  }

  drawHome(g, time, labelClear);
  for (const p of world.planets) drawPlanet(g, p, time, labelClear);

  // Fuel pods: green canisters with a soft pulse.
  for (const pod of world.pods) {
    if (pod.taken) continue;
    const bobY = Math.sin(pod.bob) * 4;
    const pulse = 0.5 + 0.3 * Math.sin(time * 3 + pod.bob);
    g.fillStyle = `rgba(127, 224, 168, ${pulse * 0.35})`;
    g.beginPath();
    g.arc(pod.x, pod.y + bobY, 26, 0, TAU);
    g.fill();
    g.fillStyle = '#2e8f5b';
    roundRect(g, pod.x - 8, pod.y + bobY - 12, 16, 24, 4);
    g.fill();
    g.fillStyle = '#7fe0a8';
    roundRect(g, pod.x - 5, pod.y + bobY - 8, 10, 6, 2);
    g.fill();
    if (labelClear(pod.x, pod.y + bobY + 28, 30)) {
      g.font = '11px "Segoe UI", system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = 'rgba(200, 255, 220, 0.9)';
      g.fillText('燃料', pod.x, pod.y + bobY + 28);
    }
  }

  // Asteroids.
  for (const a of world.asteroids) {
    g.save();
    g.translate(a.x, a.y);
    g.rotate(a.rot);
    g.fillStyle = '#6e6a63';
    g.beginPath();
    const rng = makeRandom(Math.floor(a.seed * 1e6));
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * TAU;
      const rr = a.r * range(rng, 0.75, 1.05);
      if (i === 0) g.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath();
    g.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.28, 0, TAU);
    g.fill();
    g.restore();
  }

  drawNavLine(g, world, time, labelClear);

  // Particles.
  for (const pt of world.particles) {
    g.globalAlpha = Math.max(0, pt.life / pt.max);
    g.fillStyle = pt.color;
    g.beginPath();
    g.arc(pt.x, pt.y, pt.size, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;

  drawShip(g, world, time);
  g.restore();

  // Screen-space overlays.
  if (world.screen === SCREEN_PLAY || world.screen === SCREEN_WIN || world.screen === SCREEN_OVER) {
    drawHud(g, world, vw, vh);
  }
  if (world.screen === SCREEN_TITLE) drawTitle(g, world, vw, vh, time);
  else if (world.screen === SCREEN_WIN) drawWin(g, world, vw, vh);
  else if (world.screen === SCREEN_OVER) drawOver(g, world, vw, vh);
}
