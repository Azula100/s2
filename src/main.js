import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCircuit } from './circuit.js';
import { setupInteraction } from './interaction.js';
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202b3c);
const camera = new THREE.PerspectiveCamera(70,window.innerWidth / window.innerHeight,0.1,100);
camera.position.set(0, 2, 4);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;

document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 1.3, -1);
controls.update();

const light = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
scene.add(light);

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(2, 5, 3);
scene.add(directionalLight);

const circuit = createCircuit(scene);
setupInteraction({ renderer, scene, camera, circuit });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );
});

renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
