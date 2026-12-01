import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gbaUrl from '../models/Game Boy Advance/Game Boy Advance animated.glb?url';
import gbUrl from '../models/Game Boy/Game Boy animated.glb?url';
import './style.css';

const canvas = document.querySelector('#scene-canvas');
const status = document.querySelector('#scene-status');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const studio = new RoomEnvironment();
const fallbackEnvironment = pmrem.fromScene(studio, 0.04);
scene.environment = fallbackEnvironment.texture;
studio.dispose();

const camera = new THREE.PerspectiveCamera(30, 1, 0.005, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 0.045;
controls.maxDistance = 1.2;
controls.target.set(0, 0, 0);

const context = renderer.getContext();
const msaaSamples = Array.from(context.getInternalformatParameter(context.RENDERBUFFER, context.RGBA16F, context.SAMPLES))
  .find(count => count <= 4) || 0;
const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const composer = new EffectComposer(renderer);
composer.renderTarget1.samples = msaaSamples;
composer.renderTarget2.samples = msaaSamples;
let reflectionPass;
const beautyPass = new RenderPass(scene, camera);
composer.addPass(beautyPass);
const ambientOcclusion = new GTAOPass(scene, camera, 1, 1, undefined, {
  radius: 0.0045,
  distanceExponent: 1.25,
  thickness: 0.0025,
  distanceFallOff: 0.16,
  scale: 1.35,
  samples: 16,
});
ambientOcclusion.blendIntensity = 0.5;
composer.addPass(ambientOcclusion);
const smaaPass = new SMAAPass(1, 1);
smaaPass.enabled = false;
composer.addPass(smaaPass);
composer.addPass(new OutputPass());

const hemisphere = new THREE.HemisphereLight(0xe9fff4, 0x252c2a, 0.62);
scene.add(hemisphere);
const keyLight = new THREE.DirectionalLight(0xfff6e8, 2.4);
keyLight.position.set(-0.16, 0.40, 0.23);
keyLight.castShadow = true;
keyLight.shadow.autoUpdate = false;
keyLight.shadow.needsUpdate = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.01;
keyLight.shadow.camera.far = 1.2;
keyLight.shadow.camera.left = -0.22;
keyLight.shadow.camera.right = 0.22;
keyLight.shadow.camera.top = 0.22;
keyLight.shadow.camera.bottom = -0.22;
keyLight.shadow.bias = -0.00008;
keyLight.shadow.normalBias = 0.00012;
keyLight.shadow.radius = 2;
scene.add(keyLight);
const coolFill = new THREE.DirectionalLight(0xc6d8ff, 0.72);
coolFill.position.set(0.24, 0.10, -0.22);
scene.add(coolFill);
const softFill = new THREE.DirectionalLight(0xd5f1bd, 0.28);
softFill.position.set(0.06, -0.18, 0.18);
scene.add(softFill);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.ShadowMaterial({ color: 0x050807, opacity: 0.22 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
ground.position.y = -0.08;
scene.add(ground);

const loader = new GLTFLoader();
const basePath = import.meta.env.BASE_URL;
const lightingEnvironments = {
  studio: {
    title: 'Studio',
    caption: 'Soft neutral product light',
    file: 'studio-small-03.hdr',
    rotation: 0.35,
    intensity: 1.05,
    exposure: 0.88,
    sky: '#fcfbf7', ground: '#343536', hemi: 0.23,
    key: '#fff6e8', keyPower: 2.4,
    cool: '#c6d8ff', coolPower: 0.48,
    soft: '#f2eee7', softPower: 0.16,
    keyPosition: [-0.16, 0.40, 0.23], coolPosition: [0.24, 0.10, -0.22], softPosition: [0.06, -0.18, 0.18],
  },
  neon: {
    title: 'Neon',
    caption: 'Saturated violet and cyan reflections',
    file: 'colorful-studio.hdr',
    rotation: 1.2,
    intensity: 0.9,
    exposure: 0.82,
    sky: '#d8d4ff', ground: '#231b2d', hemi: 0.46,
    key: '#ff9bd7', keyPower: 1.55,
    cool: '#74c8ff', coolPower: 1.2,
    soft: '#9bffd4', softPower: 0.52,
    keyPosition: [-0.30, 0.10, 0.12], coolPosition: [0.28, 0.24, -0.24], softPosition: [0.04, -0.20, 0.22],
  },
  sunset: {
    title: 'Sunset',
    caption: 'Warm amber daylight and long highlights',
    file: 'venice-sunset.hdr',
    rotation: -0.7,
    intensity: 0.85,
    exposure: 0.86,
    sky: '#ffe1bb', ground: '#34251f', hemi: 0.52,
    key: '#ffbd83', keyPower: 2.55,
    cool: '#9cbaff', coolPower: 0.36,
    soft: '#ffd281', softPower: 0.48,
    keyPosition: [-0.34, 0.12, -0.06], coolPosition: [0.18, 0.28, 0.26], softPosition: [0.12, -0.12, 0.20],
  },
  stripbox: {
    title: 'Stripbox',
    caption: 'Hard raking highlight across molded edges',
    file: 'ferndale-studio-08.hdr',
    rotation: 2.25,
    intensity: 1.12,
    exposure: 0.78,
    sky: '#f1e7d8', ground: '#18191b', hemi: 0.18,
    key: '#fff2db', keyPower: 3.25,
    cool: '#aebeff', coolPower: 0.22,
    soft: '#ffc99d', softPower: 0.12,
    keyPosition: [-0.42, 0.05, 0.04], coolPosition: [0.30, 0.04, -0.28], softPosition: [0.10, -0.24, 0.10],
  },
  window: {
    title: 'Window',
    caption: 'Directional morning light through an interior opening',
    file: 'vulture-hide.hdr',
    rotation: -1.65,
    intensity: 0.96,
    exposure: 0.84,
    sky: '#e8eef5', ground: '#332b25', hemi: 0.28,
    key: '#ffe0b5', keyPower: 2.85,
    cool: '#b8d5ff', coolPower: 0.38,
    soft: '#d6be9e', softPower: 0.18,
    keyPosition: [0.38, 0.32, 0.08], coolPosition: [-0.24, 0.02, -0.26], softPosition: [-0.04, -0.22, 0.18],
  },
  overcast: {
    title: 'Overcast',
    caption: 'Broad cool skylight with gentle grounding shadows',
    file: 'overcast-soil.hdr',
    rotation: 0.1,
    intensity: 1.18,
    exposure: 0.92,
    sky: '#d9e3e7', ground: '#34302d', hemi: 0.72,
    key: '#e7f2f5', keyPower: 0.82,
    cool: '#c9dce6', coolPower: 0.48,
    soft: '#d8d1c6', softPower: 0.34,
    keyPosition: [0.02, 0.48, 0.04], coolPosition: [-0.30, 0.16, -0.16], softPosition: [0.26, -0.04, 0.22],
  },
};
const environmentTargets = new Map();
const environmentLoads = new Map();
let selectedEnvironment = 'studio';
function captureStudioEnvironment(hdr) {
  const rig = new THREE.Scene();
  rig.background = hdr;
  const plane = new THREE.PlaneGeometry();
  const diffuser = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.15, 3.05), toneMapped: false });
  // A broad key and a narrow strip give the molded edges distinct reflections at grazing angles.
  for (const [x, y, z, width, height] of [[-3, 3, 2, 2.4, 1.4], [3, 1, -2, 0.45, 3.2]]) {
    const panel = new THREE.Mesh(plane, diffuser);
    panel.position.set(x, y, z);
    panel.scale.set(width, height, 1);
    panel.lookAt(0, 0, 0);
    rig.add(panel);
  }
  try {
    return pmrem.fromScene(rig, 0);
  } finally {
    plane.dispose();
    diffuser.dispose();
    hdr.dispose();
  }
}
function loadEnvironment(id) {
  if (environmentTargets.has(id)) {
    const target = environmentTargets.get(id);
    scene.environment = target.texture;
    return Promise.resolve(target);
  }
  if (environmentLoads.has(id)) return environmentLoads.get(id);
  const load = new HDRLoader().loadAsync(`${basePath}environments/${lightingEnvironments[id].file}`).then(hdr => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const target = id === 'studio' ? captureStudioEnvironment(hdr) : pmrem.fromEquirectangular(hdr);
    if (id !== 'studio') hdr.dispose();
    environmentTargets.set(id, target);
    if (selectedEnvironment === id) scene.environment = target.texture;
    return target;
  }).finally(() => environmentLoads.delete(id));
  environmentLoads.set(id, load);
  return load;
}
function setLightingEnvironment(id) {
  selectedEnvironment = id;
  const preset = lightingEnvironments[id];
  const environmentSelect = document.querySelector('#environment-select');
  environmentSelect.value = id;
  environmentSelect.setAttribute('aria-busy', String(!environmentTargets.has(id)));
  document.querySelector('#environment-value').textContent = preset.title.toUpperCase();
  document.querySelector('#environment-caption').textContent = preset.caption;
  scene.environmentIntensity = preset.intensity;
  scene.environmentRotation.set(0, preset.rotation, 0);
  renderer.toneMappingExposure = preset.exposure;
  hemisphere.color.set(preset.sky);
  hemisphere.groundColor.set(preset.ground);
  hemisphere.intensity = preset.hemi;
  keyLight.color.set(preset.key);
  keyLight.intensity = preset.keyPower;
  keyLight.position.fromArray(preset.keyPosition);
  keyLight.shadow.needsUpdate = true;
  coolFill.color.set(preset.cool);
  coolFill.intensity = preset.coolPower;
  coolFill.position.fromArray(preset.coolPosition);
  softFill.color.set(preset.soft);
  softFill.intensity = preset.softPower;
  softFill.position.fromArray(preset.softPosition);
  loadEnvironment(id).then(() => {
    if (selectedEnvironment === id) {
      environmentSelect.setAttribute('aria-busy', 'false');
    }
  }).catch(error => {
    console.error(`Unable to load ${preset.title} HDR environment`, error);
    if (selectedEnvironment === id) {
      environmentSelect.setAttribute('aria-busy', 'false');
      scene.environment = environmentTargets.get('studio')?.texture ?? fallbackEnvironment.texture;
      setStatus(`${preset.title} HDR unavailable · using studio fallback`);
    }
  });
}
document.querySelector('#environment-select').addEventListener('change', event => {
  setLightingEnvironment(event.currentTarget.value);
});
setLightingEnvironment(selectedEnvironment);

const qualityProfiles = {
  performance: { pixelRatio: 1, samples: 8 },
  balanced: { pixelRatio: 2, samples: 16 },
  high: { pixelRatio: 2, samples: 32 },
};
function setQuality(id) {
  const profile = qualityProfiles[id];
  document.querySelectorAll('[data-quality]').forEach(button => {
    const active = button.dataset.quality === id;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelector('#quality-value').textContent = id.toUpperCase();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatio));
  ambientOcclusion.updateGtaoMaterial({ samples: profile.samples });
  resize();
}
document.querySelectorAll('[data-quality]').forEach(button => {
  button.addEventListener('click', () => setQuality(button.dataset.quality));
});
// Vary the sampling radius as well as the final blend so the levels change the
// reach of contact shadows, rather than looking like tiny exposure changes.
const occlusionProfiles = {
  low: { radius: 0.0024, thickness: 0.0016, scale: 0.9, blendIntensity: 0.16 },
  medium: { radius: 0.0045, thickness: 0.0025, scale: 1.35, blendIntensity: 0.5 },
  high: { radius: 0.0075, thickness: 0.004, scale: 1.8, blendIntensity: 0.92 },
};
const occlusionButtons = document.querySelectorAll('[data-occlusion]');
for (const button of occlusionButtons) {
  button.addEventListener('click', () => {
    const profile = occlusionProfiles[button.dataset.occlusion];
    ambientOcclusion.updateGtaoMaterial(profile);
    ambientOcclusion.blendIntensity = profile.blendIntensity;
    for (const option of occlusionButtons) {
      option.classList.toggle('is-active', option === button);
      option.setAttribute('aria-pressed', String(option === button));
    }
    document.querySelector('#occlusion-value').textContent = button.dataset.occlusion.toUpperCase();
  });
}
setQuality('balanced');
document.querySelector('#antialias-toggle').addEventListener('change', event => {
  const enabled = event.currentTarget.checked;
  smaaPass.enabled = enabled && focus !== 'pocket';
  for (const target of [composer.renderTarget1, composer.renderTarget2, reflectionPass?.beautyRenderTarget]) {
    if (target) {
      target.dispose();
      target.samples = enabled ? msaaSamples : 0;
    }
  }
});

const tabs = [...document.querySelectorAll('[role="tab"]')];
tabs.forEach(tab => tab.addEventListener('click', () => {
  tabs.forEach(candidate => {
    const active = candidate === tab;
    candidate.setAttribute('aria-selected', String(active));
    candidate.tabIndex = active ? 0 : -1;
    candidate.classList.toggle('is-active', active);
    document.querySelector(`#${candidate.getAttribute('aria-controls')}`).hidden = !active;
  });
}));
tabs.forEach((tab, index) => tab.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const nextIndex = event.key === 'Home' ? 0
    : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
  tabs[nextIndex].focus();
  tabs[nextIndex].click();
}));

const scopeNames = { pocket: 'Pocket', gba: 'GBA', gb: 'GB' };
const pose = { pocket: 0, gba: 0, gb: 0 };
const targetPose = { ...pose };
const materialFamilies = {
  standard: [
    { id: 'black', name: 'Black', color: '#191b1d' },
    { id: 'white', name: 'White', color: '#e5e6e4' },
  ],
  classic: [
    { id: 'classic-blue', name: 'Blue', color: '#003485' },
    { id: 'classic-green', name: 'Green', color: '#187a53' },
    { id: 'classic-indigo', name: 'Indigo', color: '#474a86' },
    { id: 'classic-orange', name: 'Orange', color: '#e6861f' },
    { id: 'classic-pink', name: 'Pink', color: '#eb87ae' },
    { id: 'classic-red', name: 'Red', color: '#a90514' },
    { id: 'classic-silver', name: 'Silver', color: '#cac8ca' },
    { id: 'classic-yellow', name: 'Yellow', color: '#e8b419' },
  ],
  gbc: [
    { id: 'gbc-berry', name: 'Berry', color: '#a23968' },
    { id: 'gbc-dandelion', name: 'Dandelion', color: '#e5be35' },
    { id: 'gbc-grape', name: 'Grape', color: '#514184' },
    { id: 'gbc-gold', name: 'Gold', color: '#b2a771' },
    { id: 'gbc-kiwi', name: 'Kiwi', color: '#89aa24' },
    { id: 'gbc-teal', name: 'Teal', color: '#14656d' },
  ],
  transparent: [
    { id: 'clear', name: 'Clear', color: '#f4fbf8' },
    { id: 'smoke', name: 'Smoke', color: '#959094' },
    { id: 'transparent-red', name: 'Red', color: '#b63845' },
    { id: 'transparent-blue', name: 'Blue', color: '#286196' },
    { id: 'transparent-orange', name: 'Orange', color: '#cf6d2b' },
    { id: 'transparent-green', name: 'Green', color: '#2b855b' },
    { id: 'transparent-purple', name: 'Purple', color: '#7048a0' },
  ],
  aluminum: [
    { id: 'natural', name: 'Natural', color: '#c0c3c2', metalness: 0.74, roughness: 0.28 },
    { id: 'noir', name: 'Noir', color: '#34383a', metalness: 0.74, roughness: 0.28 },
    { id: 'aluminum-black', name: 'Black', color: '#242628', metalness: 0.74, roughness: 0.28 },
    { id: 'aluminum-indigo', name: 'Indigo', color: '#464483', metalness: 0.74, roughness: 0.28 },
  ],
  glow: [
    { id: 'glow', name: 'Glow in the Dark', color: '#c3d69e', emissive: '#57834a' },
  ],
};
const lastSwatch = new Map([['transparent', 'smoke']]);
const whiteResin = new THREE.Color(0xffffff);
let selectedMaterial = 'smoke';
let selectedFamily = 'transparent';
let pocketShellMaterials = [];
const whiteSilkscreen = { value: false };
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
let cameraTransition = null;
let userIsInteracting = false;
let lastCameraInteraction = performance.now();

function resize() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  renderer.setSize(rect.width, rect.height, false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(rect.width, rect.height);
}
new ResizeObserver(resize).observe(canvas);
window.addEventListener('resize', resize);

function setStatus(message) { status.textContent = message; }
function scopeForClip(name) {
  if (name.includes('• movement')) return 'pocket';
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
function fitFocusedView(animate = false) {
  modelGroup?.updateMatrixWorld(true);
  const visible = visibleRoots();
  currentBounds.makeEmpty();
  for (const root of visible) currentBounds.union(new THREE.Box3().setFromObject(root));
  if (currentBounds.isEmpty()) return;
  const center = currentBounds.getCenter(new THREE.Vector3());
  const radius = currentBounds.getBoundingSphere(new THREE.Sphere()).radius;
  const halfAngle = THREE.MathUtils.degToRad(camera.fov / 2);
  const fitDistance = radius / Math.sin(Math.min(halfAngle, Math.atan(Math.tan(halfAngle) * camera.aspect))) * 1.1;
  const distance = Math.max(fitDistance, 0.09);
  controls.minDistance = Math.max(radius * 1.15, 0.03);
  controls.maxDistance = Math.max(radius * 8, 0.35);
  const viewSide = focus === 'pocket' ? 1 : -1;
  const destination = center.clone().add(new THREE.Vector3(0.38, 0.19, viewSide * 0.91).normalize().multiplyScalar(distance));
  if (animate && modelRoot) {
    cameraTransition = {
      fromPosition: camera.position.clone(),
      fromTarget: controls.target.clone(),
      toPosition: destination,
      toTarget: center,
      duration: 1.25,
      elapsed: 0,
      lift: Math.max(radius * 0.42, 0.025),
    };
    controls.autoRotate = false;
  } else {
    camera.position.copy(destination);
    controls.target.copy(center);
    controls.update();
  }
  camera.up.set(0, 1, 0);
  lastCameraInteraction = performance.now();
  ground.position.y = currentBounds.min.y - Math.max(0.00008, radius * 0.001);
}
function applyVisibility(animate = false) {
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
  keyLight.shadow.needsUpdate = true;
  fitFocusedView(animate);
}
function setFocus(next) {
  focus = next;
  smaaPass.enabled = focus !== 'pocket' && document.querySelector('#antialias-toggle').checked;
  updateDownloads();
  if (next === 'gba' || next === 'gb') currentCart = next;
  applyVisibility(true);
  applyControlState();
  setStatus(`${scopeNames[next]} view · ${targetPose[next] > 0.5 ? 'disassembled' : 'assembled'}`);
}
function setCart(next) {
  currentCart = next;
  if (focus !== 'pocket') focus = next;
  updateDownloads();
  applyVisibility(true);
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
document.querySelector('#reset-view').addEventListener('click', () => fitFocusedView(true));

const familyButtons = [...document.querySelectorAll('[data-family]')];
const materialSwatches = document.querySelector('#material-swatches');
function applyPocketMaterial(material) {
  selectedMaterial = material.id;
  whiteSilkscreen.value = selectedFamily === 'standard' && material.id === 'white';
  lastSwatch.set(selectedFamily, material.id);
  const clearPlastic = selectedFamily === 'transparent';
  for (const shell of pocketShellMaterials) {
    shell.color.set(material.color);
    if (clearPlastic) shell.color.lerp(whiteResin, 0.76);
    shell.attenuationColor.set(clearPlastic ? material.color : 0xffffff);
    shell.attenuationDistance = clearPlastic ? 0.0028 : Infinity;
    shell.metalness = material.metalness ?? 0;
    shell.roughness = clearPlastic ? 0.12 : material.roughness ?? 0.29;
    shell.transmission = clearPlastic ? 0.94 : 0;
    shell.ior = clearPlastic ? 1.54 : 1.48;
    shell.thickness = material.thickness ?? 1.25;
    shell.clearcoat = clearPlastic ? 0.28 : (material.metalness ? 0.08 : 0.18);
    shell.clearcoatRoughness = clearPlastic ? 0.14 : 0.17;
    shell.emissive.set(material.emissive ?? '#000000');
    shell.emissiveIntensity = material.emissive ? 0.16 : 0;
    shell.envMapIntensity = material.envMapIntensity ?? (material.metalness ? 1.4 : 1.25);
  }
  document.querySelector('#material-value').textContent = material.name.toUpperCase();
  materialSwatches.querySelectorAll('[data-material]').forEach(button => {
    const active = button.dataset.material === selectedMaterial;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}
function renderMaterialSwatches() {
  materialSwatches.replaceChildren();
  familyButtons.forEach(button => {
    const active = button.dataset.family === selectedFamily;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  for (const material of materialFamilies[selectedFamily]) {
    const button = document.createElement('button');
    button.className = 'material-swatch';
    button.type = 'button';
    button.dataset.material = material.id;
    button.setAttribute('aria-label', material.name);
    button.setAttribute('aria-pressed', 'false');
    button.textContent = material.name;
    button.title = material.name;
    button.style.setProperty('--swatch-color', material.color);
    button.addEventListener('click', () => applyPocketMaterial(material));
    materialSwatches.append(button);
  }
  const selected = materialFamilies[selectedFamily].find(material => material.id === lastSwatch.get(selectedFamily)) || materialFamilies[selectedFamily][0];
  applyPocketMaterial(selected);
}
familyButtons.forEach(button => button.addEventListener('click', () => {
  selectedFamily = button.dataset.family;
  renderMaterialSwatches();
}));
renderMaterialSwatches();

const downloadToggle = document.querySelector('#download-menu-toggle');
const downloadOptions = document.querySelector('#download-options');
const primaryDownload = document.querySelector('#primary-download');
const files = import.meta.glob(['../models/**/*.{step,blend}', '!../models/microSD/**'], {query:'?url', import:'default', eager:true});
function updateDownloads() {
  const stem = {pocket:'Analogue Pocket',gba:'Game Boy Advance/Game Boy Advance',gb:'Game Boy/Game Boy Game Pak'}[focus];
  const web = {pocket:`${basePath}scene/analogue-pocket-animated.glb`, gba:gbaUrl,gb:gbUrl};
  const options = [...downloadOptions.querySelectorAll('a')];
  const urls = [files['../models/'+stem+'.step'],files['../models/'+stem+'.blend'],web[focus]];
  options.forEach((el,i)=>{el.href=urls[i];});
  primaryDownload.href=urls[0];
  primaryDownload.textContent='Download STEP';
}
updateDownloads();
downloadToggle.addEventListener('click', () => {
  const open = downloadToggle.getAttribute('aria-expanded') !== 'true';
  downloadToggle.setAttribute('aria-expanded', String(open));
  downloadOptions.hidden = !open;
});
downloadOptions.querySelectorAll('[role="menuitem"]').forEach(option => {
  option.addEventListener('click', () => {
    primaryDownload.href = option.href;
    primaryDownload.setAttribute('download', '');
    primaryDownload.textContent = `Download ${option.querySelector('span').textContent}`;
    downloadToggle.setAttribute('aria-expanded', 'false');
    downloadOptions.hidden = true;
  });
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.download-menu')) {
    downloadToggle.setAttribute('aria-expanded', 'false');
    downloadOptions.hidden = true;
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    downloadToggle.setAttribute('aria-expanded', 'false');
    downloadOptions.hidden = true;
  }
});

async function startScreenSlideshow(lcd) {
  const loader = new THREE.TextureLoader();
  const slides = await Promise.all(['Tau Alpha', 'Tau Gallery', 'Tau V'].map(async title => {
    const url = basePath + 'screens/' + title.toLowerCase().replace(' ', '-') + '.png';
    const texture = await loader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    // Keep each source LCD pixel discrete during magnification and minification.
    texture.generateMipmaps = false;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.anisotropy = 1;
    return { title, texture };
  }));
  lcd.color.setScalar(0.012);
  lcd.emissive.set(0xffffff);
  const canvasLabel = canvas.getAttribute('aria-label');
  let index = 0;
  function showSlide() {
    const slide = slides[index];
    lcd.emissiveMap = slide.texture;
    lcd.needsUpdate = true;
    canvas.setAttribute('aria-label', canvasLabel + ' Screen showing ' + slide.title + '.');
    index = (index + 1) % slides.length;
  }
  showSlide();
  window.setInterval(() => {
    if (!document.hidden && focus === 'pocket') showSlide();
  }, 8000);
}

try {
  const [gltf, ...accessories] = await Promise.all([`${basePath}scene/pocket-body.glb`, gbaUrl, gbUrl].map(url => loader.loadAsync(url)));
  modelRoot = gltf.scene;
  modelGroup = modelRoot.getObjectByName('Website scene transform') || modelRoot.children[0];
  for (const media of accessories) {
    modelGroup.add(...[...media.scene.children[0].children]);
    gltf.animations.push(...media.animations);
  }
  assemblyRoots = [...modelGroup.children];
  gbaRoot = assemblyRoots.find(root => root.name.startsWith('GBA_cartridge_'));
  gbRoot = assemblyRoots.find(root => root.name.startsWith('GB_cartridge_'));
  modelRoot.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    let componentRoot = node;
    while (componentRoot.parent && componentRoot.parent !== modelGroup) componentRoot = componentRoot.parent;
    const isPocketMesh = componentRoot !== gbaRoot && componentRoot !== gbRoot;
    if (node.material) {
      const refineMaterial = source => {
        if (source.name === 'Glass underside • printed aperture') {
          node.castShadow = false;
          // The transmission mask is white over the clear window and black over the ink.
          const ink = new THREE.MeshBasicMaterial({
            name: source.name, map: source.map, alphaMap: source.transmissionMap,
            alphaTest: 0.5, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
          });
          ink.onBeforeCompile = shader => {
            shader.uniforms.whiteSilkscreen = whiteSilkscreen;
            shader.fragmentShader = 'uniform bool whiteSilkscreen;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace('#include <alphamap_fragment>',
              `float windowCoverage = texture2D(alphaMap, vAlphaMapUv).r;
               diffuseColor.a *= 1.0 - windowCoverage;
               vec3 inkColor = max(vec3(0.0), diffuseColor.rgb - vec3(windowCoverage));
               diffuseColor.rgb = whiteSilkscreen ? mix(vec3(0.88, 0.89, 0.90), vec3(0.30), clamp(inkColor.g * 2.0, 0.0, 1.0)) : inkColor;`);
          };
          return ink;
        }
        if (source.name === 'Inactive LCD polarizer') {
          return new THREE.MeshBasicMaterial({name: source.name, color: 0x030303});
        }
        if (node.name === 'Display_shield' || node.name === 'Display shield') {
          // The metal carrier remains visible on teardown. Its LCD-facing surface is black-backed.
          const carrier = source.clone();
          carrier.onBeforeCompile = shader => {
            shader.vertexShader = 'varying float vPanelFacing;\n' + shader.vertexShader
              .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vPanelFacing = normal.y;');
            shader.fragmentShader = 'varying float vPanelFacing;\n' + shader.fragmentShader
              .replace('#include <opaque_fragment>', 'if (vPanelFacing > 0.9) outgoingLight = vec3(0.0005);\n#include <opaque_fragment>');
          };
          return carrier;
        }
        if (source.name === 'Optical cover glass') {
          node.castShadow = false;
          // A parallel cover over a flat LCD adds a reflection to the directly visible pixels.
          // Sampling the rough-transmission framebuffer here blurred the lettering twice.
          const glass = new THREE.MeshPhysicalMaterial({
            name: source.name, color: 0x000000, roughness: 0, ior: 1.5,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            opacity: 0.6, side: THREE.FrontSide,
          });
          // Compress the brightest HDR reflections in the additive glass layer.
          // The LCD underneath remains independently emissive and pixel-sharp.
          glass.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
              float peak = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
              outgoingLight /= 1.0 + peak / 0.065;
              #include <opaque_fragment>
            `);
          };
          return glass;
        }
        for (const tex of [source.map, source.normalMap, source.roughnessMap, source.metalnessMap, source.emissiveMap]) {
          if (tex?.image && tex.generateMipmaps && tex.anisotropy !== anisotropy) {
            tex.anisotropy = anisotropy;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.needsUpdate = true;
          }
        }
        source.envMapIntensity = source.envMapIntensity ?? 1;
        if (isPocketMesh && ['Molded front polycarbonate','Translucent smoke polycarbonate'].includes(source.name)) {
          const physical = new THREE.MeshPhysicalMaterial().copy(source);
          physical.clearcoat = 0.34;
          physical.clearcoatRoughness = 0.17;
          // Keep the source shell's transmission/IOR as a baseline. The selected
          // material preset is applied after cloning and may override these.
          physical.transmission = source.transmission ?? 0.92;
          physical.thickness = 1.25;
          physical.ior = source.ior ?? 1.54;
          physical.envMapIntensity = 1.25;
          physical.needsUpdate = true;
          pocketShellMaterials.push(physical);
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
  applyPocketMaterial(materialFamilies[selectedFamily].find(material => material.id === lastSwatch.get(selectedFamily)) || materialFamilies[selectedFamily][0]);
  scene.add(modelRoot);
  let lcd;
  modelRoot.traverse(node => {
    if (node.material?.name === 'LCD_CONTENT') lcd = node.material;
  });
  if (lcd) startScreenSlideshow(lcd).catch(error => console.warn('LCD slideshow unavailable', error));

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
  applyVisibility(false);
  applyControlState();
  resize();
  setStatus('Pocket · assembled view');
} catch (error) {
  console.error(error);
  setStatus(`Model error · ${error?.message || String(error)}`);
}

const traceToggle = document.querySelector('#trace-toggle');
const gl = renderer.getContext();
const gpuInfo = gl.getExtension('WEBGL_debug_renderer_info');
const softwareGPU = gpuInfo && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL));
const traceCaption = traceToggle.parentElement.querySelector('small');
traceToggle.disabled = !modelRoot || softwareGPU || !renderer.extensions.has('EXT_color_buffer_float');
traceCaption.textContent = traceToggle.disabled ? 'Unavailable on this renderer' : 'Reflect nearby on-screen parts in glossy surfaces';
let measureAfter = 0;
let measuredFrames = 0;
function disableReflections(reason) {
  traceToggle.checked = false;
  beautyPass.enabled = true;
  if (reflectionPass) reflectionPass.enabled = false;
  traceCaption.textContent = reason;
}
traceToggle.addEventListener('change', async () => {
  if (!traceToggle.checked) {
    disableReflections('Reflect nearby on-screen parts in glossy surfaces');
    return;
  }
  try {
    if (!reflectionPass) {
      const { SSRPass } = await import('three/addons/postprocessing/SSRPass.js');
      if (!traceToggle.checked) return;
      const selects = [];
      modelRoot.traverse(node => {
        if (node.isMesh && node.material.name !== 'Optical cover glass' && (node.material.isMeshPhysicalMaterial || node.material.metalness > 0.4)) selects.push(node);
      });
      reflectionPass = new SSRPass({renderer, scene, camera, selects, bouncing:false});
      // Resolve the closely spaced cover print and LCD at oblique viewing angles.
      reflectionPass.beautyRenderTarget.depthTexture.type = THREE.UnsignedIntType;
      reflectionPass.beautyRenderTarget.samples = document.querySelector('#antialias-toggle').checked ? msaaSamples : 0;
      // Keep enough resolution and ray tolerance for the narrow metal controls
      // and molded edges to produce a visible result while the cover glass stays
      // out of the SSR mask (avoiding a second, blurred reflection over the LCD).
      reflectionPass.resolutionScale = 0.75;
      reflectionPass.maxDistance = 0.16;
      reflectionPass.thickness = 0.003;
      reflectionPass.opacity = 0.62;
      composer.insertPass(reflectionPass, 0);
    }
    beautyPass.enabled = false;
    reflectionPass.enabled = true;
    measuredFrames = 0;
    measureAfter = performance.now() + 1500;
    traceCaption.textContent = 'Checking real-time performance';
  } catch (error) {
    console.warn(error);
    disableReflections('Unavailable on this renderer');
    traceToggle.disabled = true;
  }
});
function checkReflectionBudget(now) {
  if (!reflectionPass?.enabled) return;
  if (document.hidden) {
    measureAfter = now + 1000;
    measuredFrames = 0;
  }
  if (now < measureAfter) return;
  measuredFrames++;
  const elapsed = now - measureAfter;
  if (elapsed < 2000) return;
  const fps = measuredFrames * 1000 / elapsed;
  if (fps < 28) disableReflections('Reflections switched off to maintain frame rate');
  else traceCaption.textContent = 'Real-time reflections active';
  measureAfter = now;
  measuredFrames = 0;
}
document.addEventListener('visibilitychange', () => {
  measureAfter = performance.now() + 1000;
  measuredFrames = 0;
});
const clock = new THREE.Clock();
controls.autoRotate = false;
controls.autoRotateSpeed = 0.22;
controls.addEventListener('start', () => {
  userIsInteracting = true;
  cameraTransition = null;
  controls.autoRotate = false;
  lastCameraInteraction = performance.now();
});
controls.addEventListener('change', () => {
  if (!userIsInteracting && !cameraTransition && !controls.autoRotate) lastCameraInteraction = performance.now();
});
controls.addEventListener('end', () => {
  userIsInteracting = false;
  lastCameraInteraction = performance.now();
});
function activePose(group) {
  if (focus === 'pocket') return targetPose.pocket;
  return group === focus ? targetPose[group] : 0;
}
function frame() {
  requestAnimationFrame(frame);
  const delta = Math.min(clock.getDelta(), 0.05);
  let refitAfterAnimation = false;
  if (mixer) {
    for (const group of Object.keys(pose)) {
      const target = activePose(group);
      if (pose[group] !== target) keyLight.shadow.needsUpdate = true;
      pose[group] += (target - pose[group]) * (1 - Math.exp(-delta * 5.5));
      if (Math.abs(target - pose[group]) < 0.0003) {
        const justSettled = pose[group] !== target;
        pose[group] = target;
        if (justSettled && (group === focus || group === 'pocket')) refitAfterAnimation = true;
      }
      for (const action of clipsByScope[group]) action.time = pose[group] * action.getClip().duration;
    }
    mixer.update(0);
  }
  if (refitAfterAnimation) fitFocusedView(true);
  if (cameraTransition) {
    cameraTransition.elapsed += delta;
    const progress = Math.min(cameraTransition.elapsed / cameraTransition.duration, 1);
    const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    camera.position.lerpVectors(cameraTransition.fromPosition, cameraTransition.toPosition, eased);
    camera.position.y += Math.sin(progress * Math.PI) * cameraTransition.lift;
    controls.target.lerpVectors(cameraTransition.fromTarget, cameraTransition.toTarget, eased);
    controls.update();
    if (progress === 1) {
      cameraTransition = null;
      lastCameraInteraction = performance.now();
    }
  } else if (!userIsInteracting && performance.now() - lastCameraInteraction > 2600) {
    controls.autoRotate = true;
  }
  controls.update();
  try {
    composer.render();
  } catch (error) {
    if (!reflectionPass?.enabled) throw error;
    console.warn(error);
    disableReflections('Unavailable on this renderer');
    traceToggle.disabled = true;
    composer.render();
  }
  checkReflectionBudget(performance.now());
}
frame();
