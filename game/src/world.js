// 星尘拾遗 — the world: ship physics, scanning, fuel, discoveries, win and loss.
// Pure game logic; it knows nothing about the canvas or the keyboard.
import {
  ASTEROID_BELT, ASTEROID_COUNT, FUEL_MAX, HOME, PLANETS, POD_FUEL, PODS,
  RELICS_TO_WIN, SCORE, SHIP, STAR, WORLD,
} from './config.js';
import { makeRandom, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_RELIC = 1 << 0;
export const EVENT_POD = 1 << 1;
export const EVENT_HIT = 1 << 2;
export const EVENT_WIN = 1 << 3;
export const EVENT_OVER = 1 << 4;
export const EVENT_SCAN_START = 1 << 5;
export const EVENT_LOW_FUEL = 1 << 6;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const STEP = 1 / 60;
const SCAN_RANGE_EXTRA = 96;
const STRANDED_SECONDS = 3;

/** Build a fresh world from a seed. Planet spots are fixed; stars and rocks are seeded. */
export function createWorld(seed) {
  const rng = makeRandom(seed);
  const stars = [];
  for (let i = 0; i < 720; i += 1) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 0.5, 1.9),
      a: range(rng, 0.35, 1),
      tw: range(rng, 0, Math.PI * 2),
    });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, ASTEROID_BELT.inner, ASTEROID_BELT.outer);
    asteroids.push({
      x: ASTEROID_BELT.cx + Math.cos(angle) * dist,
      y: ASTEROID_BELT.cy + Math.sin(angle) * dist * 0.72,
      r: range(rng, 10, 26),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      rot: rng() * Math.PI * 2,
      spin: range(rng, -0.4, 0.4),
      seed: rng(),
    });
  }
  return {
    seed,
    time: 0,
    screen: SCREEN_TITLE,
    ship: { x: HOME.x, y: HOME.y - 150, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: FUEL_MAX,
    score: 0,
    relics: 0,
    relicsFound: [],
    planets: PLANETS.map((p) => ({ ...p, scanned: false })),
    pods: PODS.map((p) => ({ ...p, taken: false, bob: rng() * Math.PI * 2 })),
    asteroids,
    stars,
    log: [],
    events: EVENT_NONE,
    scan: null, // { planet, progress }
    banner: null, // { title, body, until }
    targetId: null,
    stranded: 0,
    shake: 0,
    particles: [],
    lowFuelWarned: false,
    lastHitAt: -10,
  };
}

/** Add one line to the discovery log, stamped with mission time. */
export function addLog(world, text) {
  const t = world.time;
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  world.log.push({ time: `T+${mm}:${ss}`, text });
  if (world.log.length > 40) world.log.shift();
}

function fmtTime(t) {
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(Math.floor(t % 60)).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function missionClock(world) {
  return fmtTime(world.time);
}

/** Distance between two points. */
function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest unscanned planet to the ship, or null. */
export function nearestUnscanned(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    if (p.scanned) continue;
    const d = dist(world.ship.x, world.ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The nearest available fuel pod to the ship, or null. */
export function nearestPod(world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.pods) {
    if (p.taken) continue;
    const d = dist(world.ship.x, world.ship.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Can the ship start scanning this planet right now? */
export function scanRange(world, planet) {
  return dist(world.ship.x, world.ship.y, planet.x, planet.y) <= planet.radius + SCAN_RANGE_EXTRA;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5, max: 1, color, size: 1.5 + Math.random() * 2,
    });
  }
}

/**
 * Advance the world one fixed step. `input` carries the pilot's intent:
 * thrust, left, right, brake, scan (pressed this step), targetId (clicked body).
 * Returns the event flags raised this step.
 */
export function stepWorld(world, input, dt = STEP) {
  let events = EVENT_NONE;
  if (world.screen !== SCREEN_PLAY) return events;
  world.time += dt;
  const ship = world.ship;

  // --- steering -----------------------------------------------------------
  if (input.left) ship.angle -= SHIP.turnSpeed * dt;
  if (input.right) ship.angle += SHIP.turnSpeed * dt;
  ship.thrusting = false;
  if (input.thrust && world.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    world.fuel = Math.max(0, world.fuel - SHIP.thrustFuelPerSec * dt);
    ship.thrusting = true;
    // Exhaust sparks behind the nozzle.
    const bx = ship.x - Math.cos(ship.angle) * 16;
    const by = ship.y - Math.sin(ship.angle) * 16;
    world.particles.push({
      x: bx, y: by,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      life: 0.35, max: 0.35, color: '#ffb347', size: 2 + Math.random() * 2,
    });
  }
  if (input.brake && world.fuel > 0) {
    const damp = Math.exp(-SHIP.brakePower * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    world.fuel = Math.max(0, world.fuel - SHIP.brakeFuelPerSec * dt);
  }

  // --- drift and speed cap -------------------------------------------------
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The star's gravity well and the map edge both push the ship back.
  const dStar = dist(ship.x, ship.y, STAR.x, STAR.y);
  if (dStar < STAR.radius + 60 && dStar > 1) {
    const nx = (ship.x - STAR.x) / dStar;
    const ny = (ship.y - STAR.y) / dStar;
    ship.vx += nx * 420 * dt;
    ship.vy += ny * 420 * dt;
    if (world.shake < 4) world.shake = 4;
  }
  ship.x = Math.max(40, Math.min(WORLD.width - 40, ship.x));
  ship.y = Math.max(40, Math.min(WORLD.height - 40, ship.y));

  // --- navigation target ----------------------------------------------------
  if (input.targetId !== undefined && input.targetId !== null) world.targetId = input.targetId;

  // --- scanning --------------------------------------------------------------
  if (input.scan && !world.scan) {
    const target = world.planets.find((p) => p.id === world.targetId)
      || world.planets.find((p) => scanRange(world, p) && !p.scanned);
    if (target && !target.scanned && scanRange(world, target) && world.fuel >= SHIP.scanFuelCost) {
      world.scan = { planet: target, progress: 0 };
      world.fuel -= SHIP.scanFuelCost;
      events |= EVENT_SCAN_START;
    }
  }
  if (world.scan) {
    const p = world.scan.planet;
    if (!scanRange(world, p)) {
      world.scan = null;
      addLog(world, `扫描中断：已离开${p.name}的扫描范围。`);
    } else {
      world.scan.progress += dt / SHIP.scanSeconds;
      if (world.scan.progress >= 1) {
        p.scanned = true;
        world.relics += 1;
        world.relicsFound.push(p.relic.name);
        world.score += SCORE.relic;
        if (p.fuelBonus) {
          world.fuel = Math.min(FUEL_MAX, world.fuel + p.fuelBonus);
          addLog(world, `扫描${p.name}：发现「${p.relic.name}」。在云海补充氢燃料 +${p.fuelBonus}。`);
        } else {
          addLog(world, `扫描${p.name}：发现「${p.relic.name}」。`);
        }
        world.banner = { title: `发现遗物 · ${p.relic.name}`, body: p.relic.blurb, until: world.time + 4.5 };
        burst(world, p.x, p.y, p.colors.light, 26, 90);
        world.scan = null;
        events |= EVENT_RELIC;
      }
    }
  }

  // --- fuel pods --------------------------------------------------------------
  for (const pod of world.pods) {
    if (pod.taken) continue;
    pod.bob += dt;
    if (dist(ship.x, ship.y, pod.x, pod.y) < SHIP.radius + 18) {
      pod.taken = true;
      world.fuel = Math.min(FUEL_MAX, world.fuel + POD_FUEL);
      world.score += SCORE.pod;
      addLog(world, `回收燃料舱：+${POD_FUEL} 燃料。`);
      burst(world, pod.x, pod.y, '#7fe0a8', 18, 70);
      events |= EVENT_POD;
    }
  }

  // --- asteroids: a bump costs fuel and shakes the view ------------------------
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < SHIP.radius + a.r) {
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx = nx * 170;
      ship.vy = ny * 170;
      ship.x = a.x + nx * (SHIP.radius + a.r + 2);
      ship.y = a.y + ny * (SHIP.radius + a.r + 2);
      world.fuel = Math.max(0, world.fuel - 2);
      world.shake = 9;
      if (world.time - world.lastHitAt > 2) {
        addLog(world, '撞上小行星：船体受损，燃料 -2。');
      }
      world.lastHitAt = world.time;
      burst(world, ship.x, ship.y, '#c9c9c9', 12, 80);
      events |= EVENT_HIT;
    }
  }

  // --- particles ---------------------------------------------------------------
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 22);

  // --- low fuel warning ---------------------------------------------------------
  if (world.fuel <= 20 && !world.lowFuelWarned) {
    world.lowFuelWarned = true;
    addLog(world, '警告：燃料不足 20，前去云海或回收燃料舱补充。');
    events |= EVENT_LOW_FUEL;
  }
  if (world.fuel > 25) world.lowFuelWarned = false;

  // --- win: bring the relics home ------------------------------------------------
  if (world.relics >= RELICS_TO_WIN && dist(ship.x, ship.y, HOME.x, HOME.y) < HOME.radius + 70) {
    const timeBonus = Math.max(0, SCORE.timeBonusStart - Math.floor(world.time) * SCORE.timeBonusPerSec);
    world.score += Math.floor(world.fuel) * SCORE.fuelAtWin + timeBonus;
    world.winBreakdown = {
      relics: world.relics * SCORE.relic,
      fuel: Math.floor(world.fuel) * SCORE.fuelAtWin,
      timeBonus,
      total: world.score,
      time: fmtTime(world.time),
      fuelLeft: Math.floor(world.fuel),
    };
    world.screen = SCREEN_WIN;
    addLog(world, `任务完成：${world.relics} 件遗物带回归航站。`);
    events |= EVENT_WIN;
    return events;
  }

  // --- loss: out of fuel and barely moving -----------------------------------------
  if (world.fuel <= 0) {
    if (speed < 8) {
      world.stranded += dt;
      if (world.stranded >= STRANDED_SECONDS) {
        world.screen = SCREEN_OVER;
        addLog(world, '燃料耗尽，飞船漂流在黑暗中……任务失败。');
        events |= EVENT_OVER;
        return events;
      }
    } else {
      world.stranded = 0;
    }
  } else {
    world.stranded = 0;
  }

  world.events = events;
  return events;
}

/** Reset the world for a fresh run, keeping the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  world.screen = SCREEN_PLAY;
  addLog(world, '任务开始：驾驶拾遗船，集齐 5 件遗物后返回归航站。');
  addLog(world, 'WASD / 方向键飞行，E 扫描星球，鼠标点击星球设为目标。');
}

/** Start a fresh run from the title screen. */
export function startRun(world) {
  resetWorld(world);
}
