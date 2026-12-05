// 星尘拾遗 — keyboard and mouse input. The game reads this each frame; the module
// owns the listeners and the edge-triggered "just pressed" flags.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const input = {
    keys,
    pressed,
    // Mouse position in canvas pixels, and the last click (consumed by main).
    mouseX: 0,
    mouseY: 0,
    clickX: null,
    clickY: null,
    clicked: false,
    wheel: 0,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'scan', Space: 'scan',
    ShiftLeft: 'auto', ShiftRight: 'auto',
    KeyM: 'mute',
    KeyR: 'restart',
    Enter: 'start',
  };

  window.addEventListener('keydown', (e) => {
    const name = KEYMAP[e.code];
    if (!name) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!keys.has(name)) pressed.add(name);
    keys.add(name);
  });
  window.addEventListener('keyup', (e) => {
    const name = KEYMAP[e.code];
    if (name) keys.delete(name);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
    input.clicked = true;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheel += e.deltaY;
  }, { passive: false });

  // Edge-triggered keys are consumed once per frame by main.
  input.consumePressed = () => {
    const out = new Set(pressed);
    pressed.clear();
    return out;
  };
  input.isDown = (name) => keys.has(name);
  return input;
}

/**
 * Build the world-step input from the keyboard state. `auto` drives the ship
 * toward the navigation target when Shift is held.
 */
export function readPilotInput(input, world, autopilot) {
  const held = {
    thrust: input.isDown('up'),
    left: input.isDown('left'),
    right: input.isDown('right'),
    brake: input.isDown('down'),
    scan: false,
    targetId: null,
  };
  if (input.isDown('auto') && autopilot) {
    const auto = autopilot(world);
    held.thrust = auto.thrust;
    held.left = auto.left;
    held.right = auto.right;
    held.brake = auto.brake;
    held.scan = auto.scan;
  }
  return held;
}
