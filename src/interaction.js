import * as THREE from 'three';
import { state, recalculate, MIN_VOLTAGE, MAX_VOLTAGE, VOLTAGE_STEP } from './simulation.js';

export function setupInteraction({ renderer, scene, camera, circuit }) {
  const { switchLever, voltageKnob, buttonPlus, buttonMinus } = circuit;
  const interactiveObjects = [switchLever, voltageKnob, buttonPlus, buttonMinus];

  // ---- Төлөв өөрчлөх ----
  function refresh() {
    recalculate();
    circuit.updateControls(state);
    circuit.updateLamp(state.power, state.switchOn);
    circuit.updateDisplay(state);
  }

  function toggleSwitch() {
    state.switchOn = !state.switchOn;
    refresh();
  }

  function changeVoltage(direction) {
    const v = state.voltage + direction * VOLTAGE_STEP;
    state.voltage = Math.max(MIN_VOLTAGE, Math.min(MAX_VOLTAGE, Math.round(v)));
    refresh();
  }

  function activate(obj) {
    if (obj === switchLever) toggleSwitch();
    else if (obj === buttonPlus) changeVoltage(1);
    else if (obj === buttonMinus) changeVoltage(-1);
    else if (obj === voltageKnob) changeVoltage(1); // knob: нэмэх, бууруулахад "−" товч
  }

  refresh();

  // ---- VR controller ----
  const raycaster = new THREE.Raycaster();
  const tempMatrix = new THREE.Matrix4();

  function pickWithController(controller) {
    tempMatrix.identity().extractRotation(controller.matrixWorld);
    raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
    const hits = raycaster.intersectObjects(interactiveObjects, false);
    return hits.length ? hits[0].object : null;
  }

  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    controller.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2)]),
      new THREE.LineBasicMaterial({ color: 0x00d9ff })
    ));
    controller.addEventListener('selectstart', () => activate(pickWithController(controller)));
    scene.add(controller);
  }

  // ---- Mouse (drag хийхэд OrbitControls-той зөрчилдөхгүй) ----
  const canvas = renderer.domElement;
  const mouse = new THREE.Vector2();
  let downX = 0, downY = 0;

  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return; // чирсэн бол алгасна
    const rect = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(interactiveObjects, false);
    if (hits.length) activate(hits[0].object);
  });

  // ---- HTML товчнууд ----
  document.getElementById('switchBtn')?.addEventListener('click', toggleSwitch);
  document.getElementById('increaseBtn')?.addEventListener('click', () => changeVoltage(1));
  document.getElementById('decreaseBtn')?.addEventListener('click', () => changeVoltage(-1));
}
