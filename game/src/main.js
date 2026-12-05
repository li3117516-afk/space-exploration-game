// 星尘拾遗 — entry point: the game loop, the camera, click-to-target, and the
// screenshot mode (?shot=cover|orbit|discover|end stages one real scene and
// draws a single frame for the camera).
import { HOME, WORLD } from './config.js';
import { createInput, readPilotInput } from './input.js';
import { createAudio } from './audio.js';
import { draw } from './render.js';
import {
  EVENT_HIT, EVENT_LOW_FUEL, EVENT_OVER, EVENT_POD, EVENT_RELIC,
  EVENT_SCAN_START, EVENT_WIN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE,
  SCREEN_WIN, addLog, createWorld, scanRange, startRun, stepWorld,
} from './world.js';
import { autopilot, worldForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const SEED = Number(params.get('seed') || 20261204);
const SHOT = params.get('shot');

const audio = createAudio();
const input = createInput(canvas);

function resize() {
  canvas.width = Math.floor(window.innerWidth);
  canvas.height = Math.floor(window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

/** Convert a screen point to world coordinates through the camera. */
function screenToWorld(sx, sy, cam) {
  return {
    x: (sx - canvas.width / 2) / cam.zoom + cam.x,
    y: (sy - canvas.height / 2) / cam.zoom + cam.y,
  };
}

/** The nearest clickable body (planet or home) to a world point, within reach. */
function pickBody(world, wx, wy) {
  let best = null;
  let bestD = 70;
  for (const p of world.planets) {
    const d = Math.hypot(p.x - wx, p.y - wy);
    if (d < bestD + p.radius * 0.4) {
      bestD = d;
      best = p;
    }
  }
  const dh = Math.hypot(HOME.x - wx, HOME.y - wy);
  if (dh < bestD + HOME.radius * 0.4) best = HOME;
  return best;
}

function announce(text) {
  if (status) status.textContent = text;
}

function handleEvents(world, events) {
  if (events & EVENT_SCAN_START) audio.scanStart();
  if (events & EVENT_RELIC) {
    audio.relic();
    announce(`发现遗物：${world.relicsFound[world.relicsFound.length - 1]}。`);
  }
  if (events & EVENT_POD) audio.pod();
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_LOW_FUEL) announce('警告：燃料不足。');
  if (events & EVENT_WIN) {
    audio.win();
    announce(`任务完成，总分 ${world.score}。`);
  }
  if (events & EVENT_OVER) {
    audio.lose();
    announce('燃料耗尽，任务失败。');
  }
}

// ---------------------------------------------------------------------------
// Screenshot mode: stage one scene, draw one frame, stop. The frame is the
// game's own render of a real played-forward world.
// ---------------------------------------------------------------------------
if (SHOT) {
  const { world, staged } = worldForShot(SHOT, SEED);
  draw(ctx, world, canvas.width, canvas.height, staged.view, 12.5);
  announce(`截图场景 ${SHOT} 已就绪。`);
} else {
  // ---------------------------------------------------------------------------
  // Play mode.
  // ---------------------------------------------------------------------------
  const world = createWorld(SEED);
  const cam = { x: HOME.x, y: HOME.y - 120, zoom: 0.85 };
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  let titleDrift = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const pressed = input.consumePressed();

    if (pressed.has('mute')) {
      const muted = audio.toggleMute();
      addLog(world, muted ? '已静音。' : '声音已开启。');
    }

    if (world.screen === SCREEN_TITLE) {
      titleDrift += dt;
      cam.x = HOME.x + Math.cos(titleDrift * 0.08) * 160;
      cam.y = HOME.y - 120 + Math.sin(titleDrift * 0.06) * 90;
      cam.zoom = 0.8;
      if (pressed.has('start') || input.clicked) {
        audio.unlock();
        audio.click();
        input.clicked = false;
        startRun(world);
        announce('任务开始。');
      }
    } else if (world.screen === SCREEN_PLAY) {
      // Mouse wheel zooms the view.
      if (input.wheel !== 0) {
        cam.zoom = Math.max(0.55, Math.min(1.35, cam.zoom * (input.wheel > 0 ? 0.92 : 1.08)));
        input.wheel = 0;
      }
      // Click a planet or the station to set it as the navigation target.
      if (input.clicked) {
        input.clicked = false;
        audio.unlock();
        const w = screenToWorld(input.clickX, input.clickY, cam);
        const body = pickBody(world, w.x, w.y);
        if (body) {
          world.targetId = body.id ?? 'home';
          audio.click();
          announce(`目标设为${body.name}。按住 Shift 自动导航。`);
        }
      }
      // Scan key: start a scan if a planet is in range.
      const pilot = readPilotInput(input, world, autopilot);
      if (pressed.has('scan')) pilot.scan = true;
      if (pressed.has('restart')) {
        startRun(world);
        announce('重新开始。');
      }
      acc += dt;
      while (acc >= STEP) {
        const events = stepWorld(world, pilot, STEP);
        handleEvents(world, events);
        acc -= STEP;
      }
      audio.setThrust(world.ship.thrusting);
      // Camera follows the ship.
      const k = Math.min(1, dt * 4.5);
      cam.x += (world.ship.x - cam.x) * k;
      cam.y += (world.ship.y - cam.y) * k;
      cam.x = Math.max(canvas.width / 2 / cam.zoom - 200, Math.min(WORLD.width - canvas.width / 2 / cam.zoom + 200, cam.x));
      cam.y = Math.max(canvas.height / 2 / cam.zoom - 200, Math.min(WORLD.height - canvas.height / 2 / cam.zoom + 200, cam.y));
    } else if (world.screen === SCREEN_WIN || world.screen === SCREEN_OVER) {
      audio.setThrust(false);
      if (pressed.has('restart') || input.clicked) {
        input.clicked = false;
        startRun(world);
        announce('重新开始。');
      }
      const k = Math.min(1, dt * 2);
      cam.x += (HOME.x - cam.x) * k;
      cam.y += (HOME.y - 60 - cam.y) * k;
      cam.zoom += (0.85 - cam.zoom) * k;
    }

    draw(ctx, world, canvas.width, canvas.height, cam, now / 1000);
  }
  requestAnimationFrame(frame);
}
