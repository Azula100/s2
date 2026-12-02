import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAX_LAMP_POWER } from './simulation.js';

export const VR_SCALE = 0.25;         // VR дотор ширээ 6 × 0.25 = 1.5 м өргөнтэй
export const VR_TABLE_HEIGHT = 0.8;   // ширээний өндөр (метр)
export const FLOOR_Y = -VR_TABLE_HEIGHT / VR_SCALE; // шал (лабораторийн нэгжээр)

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o });
}
function add(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (p, w, h, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const cyl = (p, r, h, mat, x, y, z, seg = 24) => add(p, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);

// Хоёр цэгийг холбосон цилиндр
function link(parent, a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
  parent.add(m);
  return m;
}

// Canvas текстур (дахин зурах боломжтой)
function tex(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const api = {
    texture,
    redraw(...args) { draw(g, w, h, ...args); texture.needsUpdate = true; },
  };
  api.redraw();
  return api;
}

const M = {
  brass: std(0xc9a227, { metalness: 1, roughness: 0.3 }),
  steel: std(0xd0d4da, { metalness: 1, roughness: 0.25 }),
  dark: std(0x15181d, { roughness: 0.6 }),
  bakelite: std(0x2a1710, { roughness: 0.35 }),
  porcelain: std(0xf0ede6, { roughness: 0.3 }),
  board: std(0x17703f, { roughness: 0.55 }),
  resistor: std(0xdcc28f, { roughness: 0.7 }),
  wireRed: std(0xc0262b, { roughness: 0.5 }),
  wireBlack: std(0x141414, { roughness: 0.5 }),
};

// Холбох терминал (binding post). Орой хэсгийн өндрийг буцаана.
function bindingPost(parent, x, y, z, color, height = 0.22) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const plastic = std(color, { roughness: 0.4 });
  cyl(g, 0.1, 0.04, M.steel, 0, 0.02, 0, 24);
  cyl(g, 0.07, height, plastic, 0, 0.04 + height / 2, 0, 16);
  cyl(g, 0.09, 0.03, plastic, 0, 0.04 + height + 0.015, 0, 24);
  const hole = cyl(g, 0.018, 0.2, M.dark, 0, 0.04 + height * 0.55, 0, 8);
  hole.rotation.z = Math.PI / 2;
  return y + 0.04 + height + 0.03;
}

// Дарагддаг товч (дээр нь тэмдэгтэй). userData.action нь interaction.js-д ашиглагдана.
function makeButton(parent, symbol, color, x, y, z, action, interactives) {
  const w = 0.36, h = 0.12, d = 0.3;
  const face = tex(128, 128, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, color);
    grd.addColorStop(1, '#00000055');
    g.fillStyle = color;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffffff';
    g.font = 'bold 100px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(symbol, 64, 70);
  });
  const side = std(color, { roughness: 0.35 });
  const top = new THREE.MeshStandardMaterial({ map: face.texture, roughness: 0.35 });
  box(parent, w + 0.06, 0.03, d + 0.06, M.dark, x, y + 0.015, z); // хүрээ
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, side, side, side]);
  m.position.set(x, y + 0.03 + h / 2, z);
  parent.add(m);
  m.userData = { action, hover: m, restY: m.position.y, pressable: true };
  interactives.push(m);
  return m;
}

// Уян утас
function makeWire(parent, a, b, mids, mat) {
  const pts = [a, a.clone().add(V3(0, 0.25, 0)), ...mids, b.clone().add(V3(0, 0.25, 0)), b];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  add(parent, new THREE.TubeGeometry(curve, 90, 0.035, 10, false), mat);
  for (const p of [a, b]) cyl(parent, 0.048, 0.1, M.steel, p.x, p.y + 0.03, p.z, 12);
}

function flatLabel(parent, text, x, z, w = 1.5) {
  const t = tex(512, 112, (g, cw, ch) => {
    g.clearRect(0, 0, cw, ch);
    g.fillStyle = '#f4ead7';
    g.font = 'bold 60px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, cw / 2, ch / 2);
  });
  const m = add(parent, new THREE.PlaneGeometry(w, w * 112 / 512),
    new THREE.MeshBasicMaterial({ map: t.texture, transparent: true }), x, 0.004, z);
  m.rotation.x = -Math.PI / 2;
}

/* ============================ ширээ ба орчин ============================ */

function buildTable(root) {
  const wood = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#a06a3a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 280; i++) {
      const y = Math.random() * h;
      g.strokeStyle = `rgba(${60 + (Math.random() * 40) | 0},${30 + (Math.random() * 25) | 0},10,${0.05 + Math.random() * 0.12})`;
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (Math.random() - 0.5) * 12, w * 0.7, y + (Math.random() - 0.5) * 12, w, y + (Math.random() - 0.5) * 6);
      g.stroke();
    }
  });
  wood.texture.wrapS = wood.texture.wrapT = THREE.RepeatWrapping;
  wood.texture.repeat.set(2, 1);
  const topMat = new THREE.MeshStandardMaterial({ map: wood.texture, roughness: 0.6 });
  add(root, new RoundedBoxGeometry(6, 0.18, 3.4, 3, 0.03), topMat, 0, -0.09, 0);

  const legH = -FLOOR_Y - 0.18;
  const legMat = std(0x6f4a28, { roughness: 0.7 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, 0.25, legH, 0.25, legMat, sx * 2.8, -0.18 - legH / 2, sz * 1.5);
  }
  // Шал
  const floor = add(root, new THREE.PlaneGeometry(60, 60), std(0x2b3442, { roughness: 0.95 }), 0, FLOOR_Y, 0);
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(60, 60, 0x3a4658, 0x2f3a4a);
  grid.position.y = FLOOR_Y + 0.01;
  root.add(grid);
}

/* ============================ Battery ============================ */

function drawBatteryTop(g, w, h, v = 6) {
  g.fillStyle = '#1a1e25';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e0b43a';
  g.lineWidth = 3;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#e0b43a';
  g.font = 'bold 28px Arial';
  g.fillText('BATTERY  0–12 V DC', w / 2, 45);
  g.fillStyle = '#08170e';
  g.fillRect(145, 95, 340, 145);
  g.strokeStyle = '#555';
  g.lineWidth = 4;
  g.strokeRect(145, 95, 340, 145);
  g.fillStyle = '#39ff88';
  g.font = 'bold 110px "Courier New", monospace';
  g.fillText(`${v} V`, w / 2, 170);
  g.font = 'bold 56px Arial';
  g.fillStyle = '#ff5a52';
  g.fillText('+', 65, 128);
  g.fillStyle = '#e8e8e8';
  g.fillText('−', 565, 128);
}

function buildBattery(root, interactives) {
  const g = new THREE.Group();
  g.position.set(-1.55, 0, 0.95);
  root.add(g);

  add(g, new RoundedBoxGeometry(1.4, 0.5, 1.0, 4, 0.06), std(0x252a33, { metalness: 0.4, roughness: 0.45 }), 0, 0.25, 0);
  // Хажуугийн шар зураас
  box(g, 1.41, 0.07, 1.01, std(0xe0b43a, { roughness: 0.5 }), 0, 0.12, 0);

  const top = tex(630, 430, drawBatteryTop);
  const plate = add(g, new THREE.PlaneGeometry(1.26, 0.86),
    new THREE.MeshStandardMaterial({ map: top.texture, roughness: 0.6 }), 0, 0.503, 0);
  plate.rotation.x = -Math.PI / 2;

  const plusTop = bindingPost(g, -0.5, 0.5, -0.33, 0xc0262b);
  const minusTop = bindingPost(g, 0.5, 0.5, -0.33, 0x151515);

  makeButton(g, '−', '#b03a2e', -0.3, 0.5, 0.24, 'v-', interactives);
  makeButton(g, '+', '#1e8449', 0.3, 0.5, 0.24, 'v+', interactives);

  return {
    plus: g.position.clone().add(V3(-0.5, plusTop, -0.33)),
    minus: g.position.clone().add(V3(0.5, minusTop, -0.33)),
    setVoltage: (v) => top.redraw(v),
  };
}

/* ============================ Switch (хутганы унтраалга) ============================ */

const BLADE_ON = 0;
const BLADE_OFF = 1.15;

function buildSwitch(root, interactives) {
  const g = new THREE.Group();
  g.position.set(-1.55, 0, -0.75);
  root.add(g);

  box(g, 1.6, 0.1, 0.95, std(0x3a2a1e, { roughness: 0.55 }), 0, 0.05, 0);

  // Нугас тал
  box(g, 0.2, 0.16, 0.36, M.brass, -0.62, 0.18, 0);
  const bolt = cyl(g, 0.05, 0.46, M.steel, -0.62, 0.3, 0, 16);
  bolt.rotation.x = Math.PI / 2;
  // Хавчаарын тал
  box(g, 0.26, 0.14, 0.36, M.brass, 0.6, 0.17, 0);
  box(g, 0.2, 0.14, 0.04, M.brass, 0.6, 0.31, 0.13);
  box(g, 0.2, 0.14, 0.04, M.brass, 0.6, 0.31, -0.13);

  // Терминалууд ба холбоос хуудас
  const leftTop = bindingPost(g, -0.62, 0.1, 0.33, 0xc0262b);
  const rightTop = bindingPost(g, 0.6, 0.1, 0.33, 0xc0262b);
  box(g, 0.1, 0.02, 0.3, M.brass, -0.62, 0.11, 0.17);
  box(g, 0.1, 0.02, 0.3, M.brass, 0.6, 0.11, 0.19);

  // Хутга (эргэдэг хэсэг)
  const pivot = new THREE.Group();
  pivot.position.set(-0.62, 0.3, 0);
  g.add(pivot);
  box(pivot, 1.2, 0.04, 0.16, M.brass, 0.6, 0, 0);
  const handle = new THREE.Group();
  handle.position.set(1.1, 0, 0);
  pivot.add(handle);
  cyl(handle, 0.065, 0.32, M.bakelite, 0, 0.18, 0, 20);
  add(handle, new THREE.SphereGeometry(0.1, 20, 16), std(0x8a1a1a, { roughness: 0.3 }), 0, 0.37, 0);

  // Төлөвийн LED
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xff2a2a, emissiveIntensity: 1, roughness: 0.3 });
  cyl(g, 0.07, 0.06, M.dark, 0, 0.13, -0.34, 16);
  add(g, new THREE.SphereGeometry(0.055, 16, 12), ledMat, 0, 0.17, -0.34);

  // Үл үзэгдэх дарах талбарууд (хутга, суурь)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitBlade = add(pivot, new THREE.BoxGeometry(1.4, 0.6, 0.5), hitMat, 0.65, 0.2, 0);
  const hitBase = add(g, new THREE.BoxGeometry(1.6, 0.6, 0.95), hitMat, 0, 0.3, 0);
  for (const h of [hitBlade, hitBase]) {
    h.userData = { action: 'toggle', hover: handle };
    interactives.push(h);
  }

  return {
    pivot, ledMat,
    left: g.position.clone().add(V3(-0.62, leftTop, 0.33)),
    right: g.position.clone().add(V3(0.6, rightTop, 0.33)),
  };
}

/* ============================ Resistor ============================ */

const CODE = [0x111111, 0x6b3a1a, 0xd32f2f, 0xf57c00, 0xfdd835, 0x388e3c, 0x1976d2, 0x7b1fa2, 0x757575, 0xf5f5f5];
const GOLD = 0xcfa84a;

function bodyRadius(x) {
  return 0.112 + 0.045 * Math.pow(Math.abs(x) / 0.5, 4);
}

function buildResistor(root, interactives) {
  const g = new THREE.Group();
  g.position.set(1.55, 0, -0.75);
  root.add(g);

  // PCB суурь
  add(g, new RoundedBoxGeometry(1.8, 0.08, 0.95, 3, 0.02), M.board, 0, 0.04, 0);

  // Резисторын бие (dog-bone хэлбэртэй)
  const pts = [new THREE.Vector2(0, -0.5)];
  for (let i = 0; i <= 40; i++) {
    const x = -0.5 + i / 40;
    pts.push(new THREE.Vector2(bodyRadius(x), x));
  }
  pts.push(new THREE.Vector2(0, 0.5));
  const bodyGeo = new THREE.LatheGeometry(pts, 32);
  bodyGeo.rotateZ(Math.PI / 2);
  const bodyY = 0.3, bodyZ = -0.18;
  add(g, bodyGeo, M.resistor, 0, bodyY, bodyZ);

  // Өнгөт цагираг: 3 тоо/үржвэр + 1 хүлцэл
  const bandX = [-0.3, -0.19, -0.08, 0.3];
  const bandMats = bandX.map(() => new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 }));
  bandX.forEach((x, i) => {
    const r = bodyRadius(x) + 0.004;
    const geo = new THREE.CylinderGeometry(r, r, 0.06, 32, 1, true);
    geo.rotateZ(Math.PI / 2);
    add(g, geo, bandMats[i], x, bodyY, bodyZ);
  });

  // Терминал ба хөл
  const leftTop = bindingPost(g, -0.78, 0.08, bodyZ, 0xb8b8b8, 0.3);
  const rightTop = bindingPost(g, 0.78, 0.08, bodyZ, 0xb8b8b8, 0.3);
  for (const s of [-1, 1]) {
    const lead = cyl(g, 0.022, 0.3, M.steel, s * 0.64, bodyY, bodyZ, 8);
    lead.rotation.z = Math.PI / 2;
  }

  // Утга харуулах жижиг дэлгэц
  const lcd = tex(288, 216, (c, w, h, r = 10) => {
    c.fillStyle = '#08170e';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#555';
    c.lineWidth = 8;
    c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#ffb347';
    c.font = 'bold 84px "Courier New", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(`${r} Ω`, w / 2, h / 2 + 4);
  });
  const lcdMesh = add(g, new THREE.PlaneGeometry(0.34, 0.255),
    new THREE.MeshBasicMaterial({ map: lcd.texture }), 0, 0.082, 0.27);
  lcdMesh.rotation.x = -Math.PI / 2;

  makeButton(g, '−', '#b03a2e', -0.42, 0.08, 0.27, 'r-', interactives);
  makeButton(g, '+', '#1e8449', 0.42, 0.08, 0.27, 'r+', interactives);

  function setResistance(r) {
    lcd.redraw(r);
    // 4 зурвасын код: r = (d1 d2) × 10^m
    let digits, mult;
    if (r < 10) { digits = [Math.round(r * 10 / 10), 0]; mult = GOLD; }       // 5 Ω → 5,0 × 0.1
    else { digits = [Math.floor(r / 10), r % 10]; mult = CODE[0]; }           // 10 Ω → 1,0 × 1
    bandMats[0].color.setHex(CODE[digits[0]]);
    bandMats[1].color.setHex(CODE[digits[1]]);
    bandMats[2].color.setHex(mult);
    bandMats[3].color.setHex(GOLD);
  }

  return {
    left: g.position.clone().add(V3(-0.78, leftTop, bodyZ)),
    right: g.position.clone().add(V3(0.78, rightTop, bodyZ)),
    setResistance,
  };
}

/* ============================ Lamp ============================ */

class Helix extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const a = t * 14 * Math.PI * 2;
    return target.set((t - 0.5) * 0.26, 0.03 * Math.sin(a), 0.03 * Math.cos(a));
  }
}

function buildLamp(root) {
  const g = new THREE.Group();
  g.position.set(1.55, 0, 0.95);
  root.add(g);

  box(g, 1.7, 0.1, 0.9, std(0x3a2a1e, { roughness: 0.55 }), 0, 0.05, 0);

  // Цоколь
  cyl(g, 0.3, 0.05, M.porcelain, 0, 0.125, 0, 32);
  cyl(g, 0.22, 0.14, M.porcelain, 0, 0.22, 0, 32);
  // Резьбэтэй металл хэсэг
  const sp = [new THREE.Vector2(0, 0.28)];
  for (let i = 0; i <= 40; i++) {
    const y = 0.28 + (i / 40) * 0.18;
    sp.push(new THREE.Vector2(0.15 + 0.012 * Math.sin(i * 1.6), y));
  }
  sp.push(new THREE.Vector2(0, 0.46));
  add(g, new THREE.LatheGeometry(sp, 28), M.steel, 0, 0, 0);

  // Терминалууд
  const leftTop = bindingPost(g, -0.65, 0.1, 0, 0xb8b8b8);
  const rightTop = bindingPost(g, 0.65, 0.1, 0, 0xb8b8b8);
  box(g, 0.4, 0.02, 0.08, M.brass, -0.43, 0.11, 0);
  box(g, 0.4, 0.02, 0.08, M.brass, 0.43, 0.11, 0);

  // Шилэн колбо
  const gp = [[0.16, 0.44], [0.17, 0.5], [0.22, 0.58], [0.3, 0.68], [0.34, 0.8], [0.33, 0.93], [0.26, 1.05], [0.12, 1.12], [0.0, 1.14]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18,
    side: THREE.DoubleSide, depthWrite: false, emissive: 0xffc866, emissiveIntensity: 0,
  });
  const glass = add(g, new THREE.LatheGeometry(gp, 40), glassMat, 0, 0, 0);
  glass.renderOrder = 2;

  // Утас ба сүвэлж (filament)
  const supMat = std(0x9a9a9a, { metalness: 1, roughness: 0.4 });
  link(g, V3(-0.04, 0.46, 0), V3(-0.13, 0.8, 0), 0.007, supMat);
  link(g, V3(0.04, 0.46, 0), V3(0.13, 0.8, 0), 0.007, supMat);
  const filMat = new THREE.MeshStandardMaterial({ color: 0x8a7f70, metalness: 0.8, roughness: 0.4, emissive: 0xff8a1f, emissiveIntensity: 0 });
  add(g, new THREE.TubeGeometry(new Helix(), 220, 0.006, 6, false), filMat, 0, 0.8, 0);

  // Гэрлийн туяа (halo) ба цэгэн гэрэл
  const haloTex = tex(128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,225,140,1)');
    gr.addColorStop(0.35, 'rgba(255,190,80,0.45)');
    gr.addColorStop(1, 'rgba(255,170,60,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 128, 128);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex.texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
  }));
  halo.position.set(0, 0.8, 0);
  g.add(halo);

  const light = new THREE.PointLight(0xffd27a, 0, 0, 2);
  light.position.set(0, 0.85, 0);
  g.add(light);

  return {
    left: g.position.clone().add(V3(-0.65, leftTop, 0)),
    right: g.position.clone().add(V3(0.65, rightTop, 0)),
    glassMat, filMat, halo, light,
  };
}

/* ============================ Monitor (U, R, I, P) ============================ */

function drawDisplay(g, w, h, s = { voltage: 6, resistance: 10, current: 0, power: 0, switchOn: false }) {
  g.fillStyle = '#0e1626';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1f6f9a';
  g.lineWidth = 6;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#00d9ff';
  g.font = 'bold 36px Arial';
  g.fillText('CIRCUIT MONITOR', w / 2, 52);
  const rows = [
    ['U  VOLTAGE', `${s.voltage.toFixed(1)} V`, '#ffffff'],
    ['R  RESISTOR', `${s.resistance.toFixed(0)} Ω`, '#ff9f43'],
    ['I  CURRENT', `${s.current.toFixed(2)} A`, '#00ff99'],
    ['P  LAMP', `${s.power.toFixed(2)} W`, '#ffd23f'],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = 122 + i * 74;
    g.textAlign = 'left';
    g.fillStyle = '#8fa3bf';
    g.font = 'bold 28px Arial';
    g.fillText(label, 36, y);
    g.textAlign = 'right';
    g.fillStyle = color;
    g.font = 'bold 44px "Courier New", monospace';
    g.fillText(value, w - 36, y);
  });
  g.textAlign = 'center';
  g.fillStyle = s.switchOn ? '#00ff66' : '#ff4444';
  g.font = 'bold 46px Arial';
  g.fillText(`SWITCH  ${s.switchOn ? 'ON' : 'OFF'}`, w / 2, 450);
}

function buildMonitor(root) {
  const g = new THREE.Group();
  g.position.set(0, 0, 0.05);
  root.add(g);
  box(g, 0.9, 0.1, 0.5, M.dark, 0, 0.05, 0);
  cyl(g, 0.05, 0.75, M.steel, 0, 0.45, 0, 16);

  const tilt = new THREE.Group();
  tilt.position.set(0, 0.85, 0);
  tilt.rotation.x = -0.7;   // дэлгэц дээш, харагчийн зүг хазайна
  g.add(tilt);
  box(tilt, 1.46, 1.36, 0.06, M.dark, 0, 0, 0);
  const disp = tex(560, 520, drawDisplay);
  add(tilt, new THREE.PlaneGeometry(1.4, 1.3), new THREE.MeshBasicMaterial({ map: disp.texture }), 0, 0, 0.032);
  return { redraw: (s) => disp.redraw(s) };
}

/* ============================ Бүх хэлхээ ============================ */

export function createCircuit(root) {
  const interactives = [];

  buildTable(root);
  const battery = buildBattery(root, interactives);
  const sw = buildSwitch(root, interactives);
  const res = buildResistor(root, interactives);
  const lamp = buildLamp(root);
  const monitor = buildMonitor(root);

  // Урьдчилан холбогдсон утаснууд: Battery(+) → Switch → Resistor → Lamp → Battery(−)
  makeWire(root, battery.plus, sw.left, [V3(-2.12, 0.08, 0.1)], M.wireRed);
  makeWire(root, sw.right, res.left, [V3(-0.1, 0.08, -0.7)], M.wireRed);
  makeWire(root, res.right, lamp.right, [V3(2.62, 0.08, 0.0)], M.wireRed);
  makeWire(root, lamp.left, battery.minus, [V3(0.3, 0.12, 0.8), V3(-0.6, 0.62, 0.7)], M.wireBlack);

  // Шошго (ширээн дээр хэвтээ)
  flatLabel(root, 'SWITCH', -1.55, -1.5);
  flatLabel(root, 'RESISTOR', 1.55, -1.5);
  flatLabel(root, 'BATTERY', -1.55, 1.58);
  flatLabel(root, 'LAMP  20 Ω', 1.55, 1.58);

  /* ---- Хөдөлгөөн, төлөв ---- */
  const anim = { glowTarget: 0, glow: 0, bladeTarget: BLADE_OFF, blade: BLADE_OFF };
  let worldScale = 1;

  function setState(s) {
    battery.setVoltage(s.voltage);
    res.setResistance(s.resistance);
    monitor.redraw(s);
    anim.bladeTarget = s.switchOn ? BLADE_ON : BLADE_OFF;
    anim.glowTarget = s.switchOn && s.power > 0 ? Math.min(1, Math.pow(s.power / MAX_LAMP_POWER, 0.6)) : 0;
    sw.ledMat.emissive.setHex(s.switchOn ? 0x2aff6a : 0xff2a2a);
  }

  function update(dt) {
    const k = Math.min(1, dt * 8);
    anim.glow += (anim.glowTarget - anim.glow) * k;
    anim.blade += (anim.bladeTarget - anim.blade) * Math.min(1, dt * 10);
    sw.pivot.rotation.z = anim.blade;

    const gl = anim.glow;
    lamp.filMat.emissiveIntensity = gl * 3;
    lamp.glassMat.emissiveIntensity = gl * 0.35;
    lamp.glassMat.opacity = 0.18 + gl * 0.12;
    lamp.halo.material.opacity = Math.min(1, gl * 1.2);
    lamp.halo.scale.setScalar(0.5 + gl * 1.6);
    lamp.light.intensity = gl * 2.5 * worldScale * worldScale;
  }

  // Товчийг дарсан мэт доош нь шахна
  function press(mesh) {
    if (!mesh.userData.pressable) return;
    mesh.position.y = mesh.userData.restY - 0.05;
    setTimeout(() => { mesh.position.y = mesh.userData.restY; }, 130);
  }

  return {
    interactives, setState, update, press,
    setWorldScale: (s) => { worldScale = s; },
  };
}
