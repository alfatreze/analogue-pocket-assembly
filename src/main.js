import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';

const canvas = document.querySelector('#scene-canvas');
const status = document.querySelector('#scene-status');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const studio = new RoomEnvironment();
scene.environment = pmrem.fromScene(studio, 0.04).texture;
studio.dispose();
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(30, 1, 0.005, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 0.045;
controls.maxDistance = 1.2;
controls.target.set(0, 0, 0);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new GTAOPass(scene, camera, 1, 1));
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight(0xe9fff4, 0x252c2a, 0.62));
const keyLight = new THREE.DirectionalLight(0xfff6e8, 2.4);
keyLight.position.set(-0.22, 0.28, 0.30);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.01;
keyLight.shadow.camera.far = 1.2;
keyLight.shadow.camera.left = -0.22;
keyLight.shadow.camera.right = 0.22;
keyLight.shadow.camera.top = 0.22;
keyLight.shadow.camera.bottom = -0.22;
keyLight.shadow.bias = -0.00008;
keyLight.shadow.normalBias = 0.001;
keyLight.shadow.radius = 4;
scene.add(keyLight);
const coolFill = new THREE.DirectionalLight(0xc6d8ff, 0.72);
coolFill.position.set(0.24, 0.10, -0.22);
scene.add(coolFill);
const softFill = new THREE.DirectionalLight(0xd5f1bd, 0.28);
softFill.position.set(0.06, -0.18, 0.18);
scene.add(softFill);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.ShadowMaterial({ color: 0x050807, opacity: 0.34 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.position.y = -0.08;
scene.add(ground);

const loader = new GLTFLoader();
const basePath = import.meta.env.BASE_URL;
const scopeNames = { pocket: 'Pocket', gba: 'GBA', gb: 'GB' };
const pose = { pocket: 1, gba: 0, gb: 0 };
const targetPose = { ...pose };
let modelRoot;
let modelGroup;
let mixer;
let clipsByScope = { pocket: [], gba: [], gb: [] };
let assemblyRoots = [];
let gbaRoot;
let gbRoot;
let focus = 'pocket';
let currentCart = 'gba';
let currentBounds = new THREE.Box3();

function resize() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  renderer.setSize(rect.width, rect.height, false);
  composer.setSize(rect.width, rect.height);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
window.addEventListener('resize', resize);

function setStatus(message) { status.textContent = message; }
function scopeForClip(name) {
  if (name.startsWith('GBA ') || name.startsWith('Kestrel Run ')) return 'gba';
  if (name.startsWith('GB ')) return 'gb';
  return 'pocket';
}
function applyControlState() {
  document.querySelectorAll('[data-focus]').forEach(button => {
    const active = button.dataset.focus === focus;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-cart]').forEach(button => {
    const active = button.dataset.cart === currentCart;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelector('#focus-value').textContent = scopeNames[focus].toUpperCase();
  document.querySelector('#cart-value').textContent = currentCart === 'gba' ? 'GBA' : 'GAME BOY';
  const disassembled = targetPose[focus] > 0.5;
  document.querySelector('#assembly-title').textContent = `ASSEMBLY · ${scopeNames[focus].toUpperCase()}`;
  document.querySelector('#assembly-value').textContent = disassembled ? 'DISASSEMBLED' : 'ASSEMBLED';
  const actionButton = document.querySelector('#assembly-toggle');
  actionButton.textContent = `${disassembled ? 'Assemble' : 'Disassemble'} ${scopeNames[focus]}`;
  actionButton.setAttribute('aria-pressed', String(disassembled));
}
function visibleRoots() {
  if (!modelRoot) return [];
  return assemblyRoots.filter(root => root.visible);
}
function fitFocusedView() {
  modelGroup?.updateMatrixWorld(true);
  const visible = visibleRoots();
  currentBounds.makeEmpty();
  for (const root of visible) currentBounds.union(new THREE.Box3().setFromObject(root));
  if (currentBounds.isEmpty()) return;
  const center = currentBounds.getCenter(new THREE.Vector3());
  const radius = currentBounds.getBoundingSphere(new THREE.Sphere()).radius;
  const distance = Math.max(radius * 3.2, 0.09);
  controls.minDistance = Math.max(radius * 1.15, 0.03);
  controls.maxDistance = Math.max(radius * 8, 0.35);
  camera.position.copy(center).add(new THREE.Vector3(0.21, 0.14, 0.94).normalize().multiplyScalar(distance));
  camera.up.set(0, 1, 0);
  controls.target.copy(center);
  controls.update();
  ground.position.y = currentBounds.min.y - Math.max(0.004, radius * 0.05);
}
function applyVisibility() {
  if (!modelRoot) return;
  for (const root of assemblyRoots) {
    const isGba = root === gbaRoot;
    const isGb = root === gbRoot;
    if (focus === 'pocket') {
      root.visible = isGba ? currentCart === 'gba' : isGb ? currentCart === 'gb' : true;
    } else {
      root.visible = focus === 'gba' ? isGba : isGb;
    }
  }
  fitFocusedView();
}
function setFocus(next) {
  focus = next;
  if (next === 'gba' || next === 'gb') currentCart = next;
  applyVisibility();
  applyControlState();
  setStatus(`${scopeNames[next]} view · ${targetPose[next] > 0.5 ? 'disassembled' : 'assembled'}`);
}
function setCart(next) {
  currentCart = next;
  if (focus !== 'pocket') focus = next;
  applyVisibility();
  applyControlState();
  setStatus(`${next === 'gba' ? 'GBA' : 'Game Boy'} cartridge selected`);
}
function toggleAssembly() {
  targetPose[focus] = targetPose[focus] > 0.5 ? 0 : 1;
  applyControlState();
  setStatus(`${scopeNames[focus]} · ${targetPose[focus] > 0.5 ? 'disassembling' : 'assembling'}`);
}

document.querySelector('#assembly-toggle').addEventListener('click', toggleAssembly);
document.querySelectorAll('[data-focus]').forEach(button => button.addEventListener('click', () => setFocus(button.dataset.focus)));
document.querySelectorAll('[data-cart]').forEach(button => button.addEventListener('click', () => setCart(button.dataset.cart)));
document.querySelector('#reset-view').addEventListener('click', fitFocusedView);

try {
  const gltf = await loader.loadAsync(`${basePath}scene/analogue-pocket-animated.glb`);
  modelRoot = gltf.scene;
  modelGroup = modelRoot.getObjectByName('Website scene transform') || modelRoot.children[0];
  assemblyRoots = [...modelGroup.children];
  gbaRoot = assemblyRoots.find(root => root.name.startsWith('GBA_cartridge_'));
  gbRoot = assemblyRoots.find(root => root.name.startsWith('GB_cartridge_'));
  modelRoot.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    if (node.material) {
      const refineMaterial = source => {
        source.envMapIntensity = source.envMapIntensity ?? 1;
        if (source.name === 'Translucent smoke polycarbonate') {
          const physical = new THREE.MeshPhysicalMaterial().copy(source);
          physical.clearcoat = 0.34;
          physical.clearcoatRoughness = 0.17;
          physical.transmission = 0.03;
          physical.thickness = 0.002;
          physical.ior = 1.48;
          physical.color.multiplyScalar(0.58);
          physical.envMapIntensity = 1.25;
          physical.needsUpdate = true;
          return physical;
        }
        source.needsUpdate = true;
        return source;
      };
      node.material = Array.isArray(node.material)
        ? node.material.map(refineMaterial)
        : refineMaterial(node.material);
    }
  });
  scene.add(modelRoot);

  mixer = new THREE.AnimationMixer(modelRoot);
  for (const clip of gltf.animations) {
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    action.paused = true;
    clipsByScope[scopeForClip(clip.name)].push(action);
  }
  for (const group of Object.keys(pose)) {
    for (const action of clipsByScope[group]) action.time = pose[group] * action.getClip().duration;
  }
  mixer.update(0);
  applyVisibility();
  applyControlState();
  resize();
  setStatus('Pocket · exploded view');
} catch (error) {
  console.error(error);
  setStatus(`Model error · ${error?.message || String(error)}`);
}

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const delta = Math.min(clock.getDelta(), 0.05);
  let refitAfterAnimation = false;
  if (mixer) {
    for (const group of Object.keys(pose)) {
      pose[group] += (targetPose[group] - pose[group]) * (1 - Math.exp(-delta * 5.5));
      if (Math.abs(targetPose[group] - pose[group]) < 0.0003) {
        const justSettled = pose[group] !== targetPose[group];
        pose[group] = targetPose[group];
        if (justSettled && group === focus) refitAfterAnimation = true;
      }
      for (const action of clipsByScope[group]) action.time = pose[group] * action.getClip().duration;
    }
    mixer.update(0);
  }
  if (refitAfterAnimation) fitFocusedView();
  controls.update();
  composer.render();
}
frame();
