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

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const ambientOcclusion = new GTAOPass(scene, camera, 1, 1, undefined, {
  radius: 0.035,
  distanceExponent: 1.25,
  thickness: 0.08,
  distanceFallOff: 0.12,
  scale: 1.15,
  samples: 16,
});
ambientOcclusion.blendIntensity = 0.9;
composer.addPass(ambientOcclusion);
const smaaPass = new SMAAPass(1, 1);
composer.addPass(smaaPass);
composer.addPass(new OutputPass());

const hemisphere = new THREE.HemisphereLight(0xe9fff4, 0x252c2a, 0.62);
scene.add(hemisphere);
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
const lightingEnvironments = {
  studio: {
    title: 'Studio',
    caption: 'Soft neutral product light',
    file: 'studio-small-03.hdr',
    rotation: 0.35,
    intensity: 1.05,
    exposure: 0.88,
    sky: '#e9fff4', ground: '#252c2a', hemi: 0.62,
    key: '#fff6e8', keyPower: 2.4,
    cool: '#c6d8ff', coolPower: 0.72,
    soft: '#d5f1bd', softPower: 0.28,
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
  },
};
const environmentTargets = new Map();
const environmentLoads = new Map();
let selectedEnvironment = 'studio';
function loadEnvironment(id) {
  if (environmentTargets.has(id)) {
    const target = environmentTargets.get(id);
    scene.environment = target.texture;
    return Promise.resolve(target);
  }
  if (environmentLoads.has(id)) return environmentLoads.get(id);
  const load = new HDRLoader().loadAsync(`${basePath}environments/${lightingEnvironments[id].file}`).then(hdr => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const target = pmrem.fromEquirectangular(hdr);
    hdr.dispose();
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
  document.querySelectorAll('[data-environment]').forEach(button => {
    const active = button.dataset.environment === id;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-busy', String(active && !environmentTargets.has(id)));
  });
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
  coolFill.color.set(preset.cool);
  coolFill.intensity = preset.coolPower;
  softFill.color.set(preset.soft);
  softFill.intensity = preset.softPower;
  loadEnvironment(id).then(() => {
    if (selectedEnvironment === id) {
      document.querySelectorAll('[data-environment]').forEach(button => button.setAttribute('aria-busy', 'false'));
    }
  }).catch(error => {
    console.error(`Unable to load ${preset.title} HDR environment`, error);
    if (selectedEnvironment === id) {
      document.querySelectorAll('[data-environment]').forEach(button => button.setAttribute('aria-busy', 'false'));
      setStatus(`${preset.title} HDR unavailable · using studio fallback`);
    }
  });
}
document.querySelectorAll('[data-environment]').forEach(button => {
  button.addEventListener('click', () => setLightingEnvironment(button.dataset.environment));
});
setLightingEnvironment(selectedEnvironment);

const qualityProfiles = {
  performance: { pixelRatio: 1, samples: 8, aoScale: 0.8, aoBlend: 0.72, shadowSize: 1024 },
  balanced: { pixelRatio: 1.5, samples: 16, aoScale: 1.15, aoBlend: 0.9, shadowSize: 2048 },
  high: { pixelRatio: 2, samples: 32, aoScale: 1.3, aoBlend: 1, shadowSize: 4096 },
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
  ambientOcclusion.updateGtaoMaterial({ samples: profile.samples, scale: profile.aoScale });
  ambientOcclusion.blendIntensity = profile.aoBlend;
  if (keyLight.shadow.mapSize.width !== profile.shadowSize) {
    keyLight.shadow.map?.dispose();
    keyLight.shadow.map = null;
    keyLight.shadow.mapSize.set(profile.shadowSize, profile.shadowSize);
    keyLight.shadow.needsUpdate = true;
  }
  resize();
}
document.querySelectorAll('[data-quality]').forEach(button => {
  button.addEventListener('click', () => setQuality(button.dataset.quality));
});
setQuality('balanced');
document.querySelector('#antialias-toggle').addEventListener('change', event => {
  smaaPass.enabled = event.currentTarget.checked;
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
    { id: 'classic-blue', name: 'Blue', color: '#4c719a' },
    { id: 'classic-green', name: 'Green', color: '#4e805e' },
    { id: 'classic-indigo', name: 'Indigo', color: '#49447f' },
    { id: 'classic-orange', name: 'Orange', color: '#d5783a' },
    { id: 'classic-pink', name: 'Pink', color: '#cf6385' },
    { id: 'classic-red', name: 'Red', color: '#bd3d3e' },
    { id: 'classic-silver', name: 'Silver', color: '#aeb4b7' },
    { id: 'classic-yellow', name: 'Yellow', color: '#d9b94c' },
  ],
  gbc: [
    { id: 'gbc-berry', name: 'Berry', color: '#a23968' },
    { id: 'gbc-dandelion', name: 'Dandelion', color: '#e5be35' },
    { id: 'gbc-grape', name: 'Grape', color: '#67449a' },
    { id: 'gbc-gold', name: 'Gold', color: '#b69a32' },
    { id: 'gbc-kiwi', name: 'Kiwi', color: '#8fae43' },
    { id: 'gbc-teal', name: 'Teal', color: '#338595' },
  ],
  transparent: [
    { id: 'clear', name: 'Clear', color: '#f4fbf8', transmission: 0.92, roughness: 0.2, ior: 1.54, thickness: 0.008, clearcoat: 0.72, clearcoatRoughness: 0.08, envMapIntensity: 2.05 },
    { id: 'smoke', name: 'Smoke', color: '#536168', transmission: 0.2, roughness: 0.22 },
    { id: 'transparent-red', name: 'Red', color: '#b63845', transmission: 0.3, roughness: 0.2 },
    { id: 'transparent-blue', name: 'Blue', color: '#286196', transmission: 0.3, roughness: 0.2 },
    { id: 'transparent-orange', name: 'Orange', color: '#cf6d2b', transmission: 0.3, roughness: 0.2 },
    { id: 'transparent-green', name: 'Green', color: '#2b855b', transmission: 0.3, roughness: 0.2 },
    { id: 'transparent-purple', name: 'Purple', color: '#7048a0', transmission: 0.3, roughness: 0.2 },
  ],
  aluminum: [
    { id: 'natural', name: 'Natural', color: '#c0c3c2', metalness: 0.74, roughness: 0.28 },
    { id: 'noir', name: 'Noir', color: '#34383a', metalness: 0.74, roughness: 0.28 },
    { id: 'aluminum-black', name: 'Black', color: '#242628', metalness: 0.74, roughness: 0.28 },
    { id: 'aluminum-indigo', name: 'Indigo', color: '#484258', metalness: 0.74, roughness: 0.28 },
  ],
  glow: [
    { id: 'glow', name: 'Glow in the Dark', color: '#c3d69e', emissive: '#57834a' },
  ],
};
let selectedMaterial = 'black';
let selectedFamily = 'standard';
let pocketShellMaterials = [];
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
function fitFocusedView(animate = false) {
  modelGroup?.updateMatrixWorld(true);
  const visible = visibleRoots();
  currentBounds.makeEmpty();
  for (const root of visible) currentBounds.union(new THREE.Box3().setFromObject(root));
  if (currentBounds.isEmpty()) return;
  const center = currentBounds.getCenter(new THREE.Vector3());
  const radius = currentBounds.getBoundingSphere(new THREE.Sphere()).radius;
  const fitDistance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.1;
  const distance = Math.max(fitDistance, 0.09);
  controls.minDistance = Math.max(radius * 1.15, 0.03);
  controls.maxDistance = Math.max(radius * 8, 0.35);
  const viewSide = focus === 'pocket' ? 1 : -1;
  const destination = center.clone().add(new THREE.Vector3(0.12, 0.08, viewSide * 0.99).normalize().multiplyScalar(distance));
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
  ground.position.y = currentBounds.min.y - Math.max(0.004, radius * 0.05);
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
  fitFocusedView(animate);
}
function setFocus(next) {
  focus = next;
  if (next === 'gba' || next === 'gb') currentCart = next;
  applyVisibility(true);
  applyControlState();
  setStatus(`${scopeNames[next]} view · ${targetPose[next] > 0.5 ? 'disassembled' : 'assembled'}`);
}
function setCart(next) {
  currentCart = next;
  if (focus !== 'pocket') focus = next;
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
  for (const shell of pocketShellMaterials) {
    shell.color.set(material.color);
    shell.metalness = material.metalness ?? 0;
    shell.roughness = material.roughness ?? 0.29;
    shell.transmission = material.transmission ?? 0.025;
    shell.ior = material.ior ?? 1.48;
    shell.thickness = material.thickness ?? 0.002;
    shell.clearcoat = material.clearcoat ?? (material.metalness ? 0.2 : 0.34);
    shell.clearcoatRoughness = material.clearcoatRoughness ?? 0.17;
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
    button.title = material.name;
    button.style.setProperty('--swatch-color', material.color);
    button.addEventListener('click', () => applyPocketMaterial(material));
    materialSwatches.append(button);
  }
  const selected = materialFamilies[selectedFamily].find(material => material.id === selectedMaterial) || materialFamilies[selectedFamily][0];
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

try {
  const gltf = await loader.loadAsync(`${basePath}scene/analogue-pocket-animated.glb`);
  modelRoot = gltf.scene;
  modelGroup = modelRoot.getObjectByName('Website scene transform') || modelRoot.children[0];
  assemblyRoots = [...modelGroup.children];
  gbaRoot = assemblyRoots.find(root => root.name.startsWith('GBA_cartridge_'));
  gbRoot = assemblyRoots.find(root => root.name.startsWith('GB_cartridge_'));
  for (const cartRoot of [gbaRoot, gbRoot]) {
    if (!cartRoot) continue;
    cartRoot.scale.setScalar(0.9);
  }
  const normalizedNodeName = name => name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const findModelNode = name => {
    const target = normalizedNodeName(name);
    let match = null;
    modelRoot.traverse(node => {
      if (!match && normalizedNodeName(node.name) === target) match = node;
    });
    return match;
  };
  const wrapWebsiteParts = (names, wrapperName, depthOffset, verticalOffset = 0) => {
    const nodes = names.map(findModelNode).filter(Boolean);
    if (!nodes.length) return;
    const parent = nodes[0].parent;
    if (!parent) return;
    const siblings = nodes.filter(node => node.parent === parent);
    if (!siblings.length) return;
    const wrapper = new THREE.Group();
    wrapper.name = wrapperName;
    wrapper.position.set(0, depthOffset, verticalOffset);
    parent.add(wrapper);
    for (const node of siblings) {
      parent.remove(node);
      wrapper.add(node);
    }
  };
  // The GLB's GB print was exported through the center of the shell. Move it to
  // the front surface, and seat the coin cell and its tabs against the PCB back.
  if (gbRoot) {
    wrapWebsiteParts(['GB printed label'], 'Website GB label surface adjustment', -2.8);
    wrapWebsiteParts(['GB CR1616 cell', 'GB CR1616 jacket', 'GB negative battery tab', 'GB positive battery tab'], 'Website GB battery board mount', 1.2, -10.5);
  }
  modelRoot.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
    let componentRoot = node;
    while (componentRoot.parent && componentRoot.parent !== modelGroup) componentRoot = componentRoot.parent;
    const isPocketMesh = componentRoot !== gbaRoot && componentRoot !== gbRoot;
    if (node.material) {
      const refineMaterial = source => {
        source.envMapIntensity = source.envMapIntensity ?? 1;
        if (isPocketMesh && source.name === 'Translucent smoke polycarbonate') {
          const physical = new THREE.MeshPhysicalMaterial().copy(source);
          physical.clearcoat = 0.34;
          physical.clearcoatRoughness = 0.17;
          // Keep the source shell's transmission/IOR as a baseline. The selected
          // material preset is applied after cloning and may override these.
          physical.transmission = source.transmission ?? 0.92;
          physical.thickness = 0.002;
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
  applyPocketMaterial(materialFamilies[selectedFamily].find(material => material.id === selectedMaterial) || materialFamilies[selectedFamily][0]);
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
  applyVisibility(false);
  applyControlState();
  resize();
  setStatus('Pocket · assembled view');
} catch (error) {
  console.error(error);
  setStatus(`Model error · ${error?.message || String(error)}`);
}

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
  composer.render();
}
frame();
