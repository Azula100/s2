import * as THREE from 'three';
import {
  state, recalculate,
  MIN_VOLTAGE, MAX_VOLTAGE, VOLTAGE_STEP,
  MIN_RESISTANCE, MAX_RESISTANCE, RESISTANCE_STEP,
} from './simulation.js';

export function setupInteraction({ renderer, scene, camera, circuit }) {
  const interactives = circuit.interactives;

  // ---- Төлөв өөрчлөх ----
  function refresh() {
    recalculate();
    circuit.setState(state);
  }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const actions = {
    toggle: () => { state.switchOn = !state.switchOn; },
    'v+': () => { state.voltage = clamp(state.voltage + VOLTAGE_STEP, MIN_VOLTAGE, MAX_VOLTAGE); },
    'v-': () => { state.voltage = clamp(state.voltage - VOLTAGE_STEP, MIN_VOLTAGE, MAX_VOLTAGE); },
    'r+': () => { state.resistance = clamp(state.resistance + RESISTANCE_STEP, MIN_RESISTANCE, MAX_RESISTANCE); },
    'r-': () => { state.resistance = clamp(state.resistance - RESISTANCE_STEP, MIN_RESISTANCE, MAX_RESISTANCE); },
  };

  function run(name) {
    actions[name]?.();
    refresh();
  }
  function activate(mesh) {
    run(mesh.userData.action);
    circuit.press(mesh);
  }

  refresh();

  const raycaster = new THREE.Raycaster();
  const tempMatrix = new THREE.Matrix4();

  // ---- VR controller ----
  const controllers = [];
  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    const ray = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
      new THREE.LineBasicMaterial({ color: 0x00d9ff })
    );
    ray.scale.z = 3;
    controller.add(ray);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    controller.add(tip);
    scene.add(controller);

    controller.addEventListener('connected', (e) => { controller.userData.gamepad = e.data.gamepad; });
    controller.addEventListener('selectstart', () => {
      const hit = pickFromController(controller);
      if (!hit) return;
      activate(hit.object);
      controller.userData.gamepad?.hapticActuators?.[0]?.pulse?.(0.6, 40);
    });
    controllers.push({ controller, ray });
  }

  function pickFromController(controller) {
    tempMatrix.identity().extractRotation(controller.matrixWorld);
    raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
    return raycaster.intersectObjects(interactives, false)[0] ?? null;
  }

  // ---- Mouse ----
  const canvas = renderer.domElement;
  const mouse = new THREE.Vector2(2, 2);
  let downX = 0, downY = 0;

  function pickFromMouse() {
    if (Math.abs(mouse.x) > 1) return null;
    raycaster.setFromCamera(mouse, camera);
    return raycaster.intersectObjects(interactives, false)[0] ?? null;
  }
  function setMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  canvas.addEventListener('pointermove', setMouse);
  canvas.addEventListener('pointerleave', () => mouse.set(2, 2));
  canvas.addEventListener('pointerdown', (e) => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return; // чирсэн бол алгасна
    setMouse(e);
    const hit = pickFromMouse();
    if (hit) activate(hit.object);
  });

  // ---- HTML товчнууд ----
  const bind = (id, name) => document.getElementById(id)?.addEventListener('click', () => run(name));
  bind('switchBtn', 'toggle');
  bind('increaseBtn', 'v+');
  bind('decreaseBtn', 'v-');
  bind('resIncBtn', 'r+');
  bind('resDecBtn', 'r-');

  // ---- Дүрслэл: заасан объектыг томруулж, туяаг богиносгоно ----
  function update() {
    const hovered = new Set();
    if (renderer.xr.isPresenting) {
      for (const { controller, ray } of controllers) {
        const hit = pickFromController(controller);
        ray.scale.z = hit ? hit.distance : 3;
        if (hit) hovered.add(hit.object.userData.hover);
      }
    } else {
      const hit = pickFromMouse();
      if (hit) hovered.add(hit.object.userData.hover);
      canvas.style.cursor = hit ? 'pointer' : 'default';
    }
    const targets = new Set(interactives.map((m) => m.userData.hover));
    for (const obj of targets) {
      const s = hovered.has(obj) ? 1.12 : 1;
      obj.scale.lerp(new THREE.Vector3(s, s, s), 0.35);
    }
  }

  return { update };
}
