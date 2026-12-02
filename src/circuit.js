import * as THREE from 'three';
import { MAX_LAMP_POWER, MAX_VOLTAGE } from './simulation.js';

function createBox(scene, w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color })
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

// Хоёр цэгийг холбосон утасны хэсэг
function createWireSegment(scene, a, b, material) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 8), material);
  seg.position.copy(a).addScaledVector(dir, 0.5);
  seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  scene.add(seg);
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), material);
  joint.position.copy(b);
  scene.add(joint);
}

function createWire(scene, points) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xc0392b });
  const pts = points.map(p => new THREE.Vector3(...p));
  for (let i = 0; i < pts.length - 1; i++) createWireSegment(scene, pts[i], pts[i + 1], mat);
}

function createLabel(scene, text, x, y, z, width = 0.9) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.font = 'bold 34px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 32);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 4),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true })
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
}

function createButton(scene, text, color, x, y, z) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#ffffff';
  g.font = 'bold 90px Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 70);
  const side = new THREE.MeshStandardMaterial({ color });
  const top = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c) });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), [side, side, top, side, side, side]);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

export function createCircuit(scene) {
  // Ширээ
  createBox(scene, 4, 0.2, 2, 0x8b5a2b, 0, 0.8, -1);

  // Battery
  const battery = createBox(scene, 0.7, 0.5, 0.5, 0x333333, -1.4, 1.2, -1);
  createBox(scene, 0.1, 0.08, 0.1, 0xdddddd, -1.2, 1.49, -1); // + терминал

  // Switch
  createBox(scene, 0.5, 0.1, 0.4, 0x555555, -0.4, 1.05, -1);
  const switchLever = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.5, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xff3333 })
  );
  switchLever.position.set(-0.4, 1.35, -1);
  scene.add(switchLever);

  // Resistor 10 Ω
  createBox(scene, 0.7, 0.2, 0.2, 0xd2a04a, 0.4, 1.2, -1);

  // Lamp 20 Ω
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000 })
  );
  lamp.position.set(1.4, 1.35, -1);
  scene.add(lamp);
  createBox(scene, 0.25, 0.15, 0.25, 0x555555, 1.4, 1.1, -1); // чийдэнгийн тавиур

  const lampLight = new THREE.PointLight(0xffee88, 0, 3);
  lampLight.position.copy(lamp.position);
  scene.add(lampLight);

  // Урьдчилан холбогдсон утаснууд: Battery → Switch → Resistor → Lamp → Battery
  createWire(scene, [[-1.05, 1.2, -1], [-0.65, 1.2, -1], [-0.65, 1.05, -1]]);
  createWire(scene, [[-0.15, 1.05, -1], [0.05, 1.05, -1], [0.05, 1.2, -1]]);
  createWire(scene, [[0.75, 1.2, -1], [1.0, 1.2, -1], [1.0, 1.1, -1], [1.28, 1.1, -1]]);
  createWire(scene, [[1.52, 1.1, -1], [1.7, 1.1, -1], [1.7, 0.97, -0.6], [-1.7, 0.97, -0.6], [-1.7, 1.2, -1], [-1.75, 1.2, -1]]);

  // Шошго
  createLabel(scene, 'Battery', -1.4, 1.62, -1);
  createLabel(scene, 'Switch', -0.4, 1.78, -1);
  createLabel(scene, 'Resistor 10 Ω', 0.4, 1.5, -1, 1.1);
  createLabel(scene, 'Lamp 20 Ω', 1.4, 1.75, -1, 1.1);
  createLabel(scene, 'Voltage', 0, 1.5, -1.8);

  // Voltage knob + 3D товчнууд (VR дотор DOM товч ашиглах боломжгүй)
  const voltageKnob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 0.12, 32),
    new THREE.MeshStandardMaterial({ color: 0x2255aa })
  );
  voltageKnob.position.set(0, 1.0, -1.7);
  scene.add(voltageKnob);
  const knobMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.02, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffffff })
  );
  knobMark.position.set(0, 0.07, -0.08);
  voltageKnob.add(knobMark);

  const buttonMinus = createButton(scene, '−', '#aa3322', -0.6, 0.96, -1.7);
  const buttonPlus = createButton(scene, '+', '#22884a', 0.6, 0.96, -1.7);

  // Display
  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = 512;
  displayCanvas.height = 320;
  const ctx = displayCanvas.getContext('2d');
  const displayTexture = new THREE.CanvasTexture(displayCanvas);
  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.1),
    new THREE.MeshBasicMaterial({ map: displayTexture, side: THREE.DoubleSide })
  );
  display.position.set(0, 2.0, -1.8);
  scene.add(display);

  // ---- Шинэчлэх функцүүд ----
  function updateLamp(power, on) {
    const brightness = on ? Math.min(power / MAX_LAMP_POWER, 1) : 0;
    lamp.material.emissive.setHex(brightness > 0 ? 0xffee55 : 0x000000);
    lamp.material.emissiveIntensity = brightness * 2;
    lampLight.intensity = brightness * 2;
  }

  function updateDisplay(s) {
    ctx.fillStyle = '#101a2b';
    ctx.fillRect(0, 0, 512, 320);
    ctx.font = 'bold 30px Arial';
    ctx.fillStyle = '#00d9ff';
    ctx.fillText('CIRCUIT MONITOR', 25, 45);
    ctx.font = 'bold 25px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`U (VOLTAGE) : ${s.voltage.toFixed(1)} V`, 30, 105);
    ctx.fillStyle = '#00ff99';
    ctx.fillText(`I (CURRENT) : ${s.current.toFixed(2)} A`, 30, 160);
    ctx.fillStyle = '#ffcc00';
    ctx.fillText(`P (LAMP)    : ${s.power.toFixed(2)} W`, 30, 215);
    ctx.fillStyle = s.switchOn ? '#00ff66' : '#ff4444';
    ctx.fillText(`SWITCH : ${s.switchOn ? 'ON' : 'OFF'}`, 30, 270);
    displayTexture.needsUpdate = true;
  }

  function updateControls(s) {
    switchLever.rotation.z = s.switchOn ? -0.5 : 0.5;
    voltageKnob.rotation.y = -(s.voltage / MAX_VOLTAGE) * Math.PI * 1.5;
  }

  return {
    switchLever, voltageKnob, buttonPlus, buttonMinus,
    updateLamp, updateDisplay, updateControls,
  };
}
