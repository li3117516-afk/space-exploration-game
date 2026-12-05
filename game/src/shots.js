// 星尘拾遗 — screenshot scenes. Each scene plays the real game forward from a
// fresh world with a fixed seed, steered by a simple autopilot (turn toward the
// target, thrust when lined up, brake when close, scan in range), so every frame
// is what a short real game looks like and the same seed gives the same frame.
import { HOME } from './config.js';
import {
  EVENT_OVER, EVENT_RELIC, EVENT_WIN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE,
  SCREEN_WIN, createWorld, nearestPod, nearestUnscanned, scanRange, startRun,
  stepWorld,
} from './world.js';

const STEP = 1 / 60;
const MAX_SECONDS = 600;

/** Normalise an angle to (-PI, PI]. */
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Steer the ship toward a point: turn to face it, thrust when lined up,
 * brake when close and fast. Rocks in the way are skirted around.
 * Returns the pilot input for one step.
 */
export function autopilotTo(world, tx, ty) {
  const s = world.ship;
  // Dodge the nearest rock: steer to a point that skirts around it.
  let rock = null;
  let rockD = 170;
  for (const a of world.asteroids) {
    const d = Math.hypot(a.x - s.x, a.y - s.y);
    if (d < rockD) {
      rockD = d;
      rock = a;
    }
  }
  if (rock) {
    const away = Math.atan2(s.y - rock.y, s.x - rock.x);
    const side = away + Math.PI / 2;
    tx = rock.x + Math.cos(side) * 150;
    ty = rock.y + Math.sin(side) * 150;
  }
  const dx = tx - s.x;
  const dy = ty - s.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  const diff = wrapAngle(want - s.angle);
  const speed = Math.hypot(s.vx, s.vy);
  const closing = (s.vx * dx + s.vy * dy) / (dist || 1);
  return {
    thrust: Math.abs(diff) < 0.55 && dist > 70 && closing < 300,
    left: diff < -0.06,
    right: diff > 0.06,
    brake: (dist < 150 && speed > 110) || (dist < 60 && speed > 40),
    scan: false,
    targetId: null,
  };
}

/**
 * The full mission autopilot: pick the next goal (a planet, a fuel pod when
 * thirsty, the gas giant for a refill, home when the relics are done) and fly it.
 */
export function autopilot(world) {
  const s = world.ship;
  let goal = null;
  let goalKind = 'planet';
  const pod = nearestPod(world);
  const homeDist = Math.hypot(HOME.x - s.x, HOME.y - s.y);
  const podDist = pod ? Math.hypot(pod.x - s.x, pod.y - s.y) : Infinity;
  if (world.relics >= 5) {
    // Bring the relics home — but grab a nearby fuel pod first if thirsty.
    if (world.fuel < 40 && pod && podDist < homeDist) {
      goal = pod;
      goalKind = 'pod';
    } else {
      goal = HOME;
      goalKind = 'home';
    }
  } else if (world.fuel < 45) {
    const gas = world.planets.find((p) => p.id === 'yunhai' && !p.scanned);
    if (gas && world.fuel >= 12) {
      goal = gas;
      goalKind = 'planet';
    } else if (pod) {
      goal = pod;
      goalKind = 'pod';
    } else {
      goal = nearestUnscanned(world);
    }
  } else if (world.fuel < 62 && pod && podDist < 650) {
    // A pod on the way: cheap fuel is worth the detour.
    goal = pod;
    goalKind = 'pod';
  } else {
    goal = nearestUnscanned(world);
  }
  if (!goal) return { thrust: false, left: false, right: false, brake: true, scan: false, targetId: null };
  const input = autopilotTo(world, goal.x, goal.y);
  input.targetId = goalKind === 'planet' ? goal.id : goalKind === 'home' ? 'home' : null;
  if (goalKind === 'planet' && !goal.scanned && scanRange(world, goal)) {
    input.scan = true;
    input.thrust = false;
    input.brake = true;
  }
  return input;
}

/** Run the world forward until `stop` says so, or the step budget runs out. */
function runUntil(world, stop, maxSeconds = MAX_SECONDS) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(world, autopilot(world), STEP);
    if (stop(world, events)) return true;
  }
  return false;
}

/**
 * Stage one named scene and return what to draw: the screen and the camera view.
 * Any other name stages the cover.
 */
export function stageShot(name, world) {
  startRun(world);
  world.screen = SCREEN_PLAY;

  if (name === 'orbit') {
    // Fly to the ocean world and freeze mid-scan, close in.
    runUntil(world, (w) => w.scan && w.scan.progress >= 0.55, 240);
    return {
      screen: SCREEN_PLAY,
      view: { x: world.ship.x, y: world.ship.y, zoom: 1.15 },
    };
  }

  if (name === 'discover') {
    // Collect two relics, then catch the third discovery banner at full strength.
    runUntil(world, (w) => w.relics >= 2, 420);
    runUntil(world, (w, e) => (e & EVENT_RELIC) !== 0 && w.relics >= 3, 240);
    return {
      screen: SCREEN_PLAY,
      view: { x: world.ship.x, y: world.ship.y, zoom: 0.9 },
    };
  }

  if (name === 'end') {
    // Play the whole mission: five relics, then home. Ends on the victory screen.
    runUntil(world, (w, e) => (e & EVENT_WIN) !== 0 || (e & EVENT_OVER) !== 0, 590);
    return {
      screen: world.screen === SCREEN_WIN ? SCREEN_WIN : SCREEN_OVER,
      view: { x: HOME.x, y: HOME.y - 60, zoom: 0.85 },
    };
  }

  // Cover: one relic found, then freeze mid-flight toward the next world,
  // clear of the planet, engine lit, so the ship reads at a glance.
  runUntil(world, (w) => w.relics >= 1, 300);
  const found = world.planets.find((p) => p.scanned);
  runUntil(world, (w) => {
    const d = Math.hypot(w.ship.x - found.x, w.ship.y - found.y);
    return d > 340 && w.ship.thrusting;
  }, 40);
  return {
    screen: SCREEN_PLAY,
    view: { x: world.ship.x, y: world.ship.y, zoom: 0.62 },
  };
}

/** A fresh world for a named scene, staged and ready to draw once. */
export function worldForShot(name, seed = 20261204) {
  const world = createWorld(seed);
  world.screen = SCREEN_TITLE;
  const staged = stageShot(name, world);
  return { world, staged };
}
