import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCircuit, VR_SCALE, VR_TABLE_HEIGHT } from './circuit.js';
import { setupInteraction } from './interaction.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202b3c);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.05, 200);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

// Металл гадаргуу бодитой харагдуулах орчны гэрэлтүүлэг
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.8;

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(3, 8, 4);
scene.add(sun);

// Лабораторийн бүх объект энэ бүлэгт байна (VR үед жижигрүүлж байрлуулна)
const lab = new THREE.Group();
scene.add(lab);
const circuit = createCircuit(lab);
const interaction = setupInteraction({ renderer, scene, camera, circuit });

/* ---------- Desktop камер: ширээг дээрээс нь харна ---------- */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.minDistance = 1.5;
controls.maxDistance = 14;
controls.maxPolarAngle = Math.PI * 0.48;

const VIEWS = {
  default: { pos: [0, 4.0, 2.4], target: [0, 0, 0.1] },
  top:     { pos: [0, 5.2, 0.35], target: [0, 0, 0.1] },
  close:   { pos: [0, 2.2, 4.2], target: [0, 0.3, 0] },
};
function setView(name) {
  const v = VIEWS[name];
  camera.position.set(...v.pos);
  controls.target.set(...v.target);
  controls.update();
}
setView('default');
document.getElementById('viewTop')?.addEventListener('click', () => setView('top'));
document.getElementById('viewDefault')?.addEventListener('click', () => setView('default'));
document.getElementById('viewClose')?.addEventListener('click', () => setView('close'));

/* ---------- VR: эхлэх байрлал ----------
   Ширээг бодит хэмжээнд ойртуулж (VR_SCALE), хүний өмнө бэлхүүс түвшинд
   (VR_TABLE_HEIGHT) байрлуулна. Ингэснээр хэрэглэгч ширээг дээрээс нь харна. */
renderer.xr.addEventListener('sessionstart', () => {
  lab.scale.setScalar(VR_SCALE);
  lab.position.set(0, VR_TABLE_HEIGHT, -0.7);
  circuit.setWorldScale(VR_SCALE);
  controls.enabled = false;
});
renderer.xr.addEventListener('sessionend', () => {
  lab.scale.setScalar(1);
  lab.position.set(0, 0, 0);
  circuit.setWorldScale(1);
  controls.enabled = true;
  setView('default');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (controls.enabled) controls.update();
  circuit.update(dt);
  interaction.update();
  renderer.render(scene, camera);
});
