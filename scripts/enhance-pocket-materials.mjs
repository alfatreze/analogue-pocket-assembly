/*
 * Adds deliberately subtle manufacturing relief to the Pocket GLBs.
 *
 * This is a material-only pass: it does not touch node names, meshes, scene
 * hierarchy, or animation channels. The front shell's supplied normal map
 * already contains its mould edge and embossed FPGA mark, so it is preserved.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const files = [
  'models/Analogue Pocket.glb',
  'public/scene/pocket-body.glb',
  'public/scene/analogue-pocket-animated.glb',
];

// The boards have UVs; the other mechanical parts intentionally keep their
// authored geometry/normal treatment. A normal map on an unwrapped mechanical
// part would create a constant, incorrect normal where TEXCOORD_0 is absent.
const pcbMaterials = new Set([
  'PCB face • supplied teardown',
  'Main PCB • rear solder mask',
  'Rear switch PCB • component side',
]);

function pcbNormal(size = 512) {
  const data = Buffer.alloc(size * size * 4);
  // Fine solder-mask orange peel plus shallow, orthogonal etch texture. The
  // amplitude is intentionally small; the printed board photography remains
  // the primary visual source and the relief only catches grazing light.
  const height = (x, y) => {
    const grain = Math.sin(x * 1.71 + y * 2.37) * Math.sin(x * 3.13 - y * 1.19);
    const weave = Math.sin(x * 48.0) * 0.18 + Math.sin(y * 61.0) * 0.14;
    const traces = Math.pow(Math.sin(x * 13.0), 18) * 0.10 + Math.pow(Math.sin(y * 17.0), 20) * 0.08;
    return grain * 0.16 + weave + traces;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, step = 1 / size;
      const dx = (height(u + step, v) - height(u - step, v)) * 1.05;
      const dy = (height(u, v + step) - height(u, v - step)) * 1.05;
      const length = Math.hypot(-dx, -dy, 1);
      const i = (y * size + x) * 4;
      data[i] = Math.round(((-dx / length) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  return sharp(data, { raw: { width: size, height: size, channels: 4 } })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

async function addMoldedGrain(normalTexture) {
  const { data: source, info } = await sharp(normalTexture.getImage())
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const data = Buffer.alloc(source.length);
  // The added mould grain is only a few degrees of normal variation. Blending
  // vectors rather than replacing pixels leaves the authored deck edge and
  // embossed FPGA/logo normals intact.
  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return (n - Math.floor(n)) * 2 - 1;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const noise = (x, y, scale) => {
    const px = x / scale, py = y / scale;
    const ix = Math.floor(px), iy = Math.floor(py);
    const fx = smooth(px - ix), fy = smooth(py - iy);
    const a = hash(ix, iy), b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
  };
  // Isotropic multi-scale orange-peel grain. 0.14 maps to approximately a
  // 2° RMS perturbation after the central-difference derivative below.
  const grain = (x, y) =>
    noise(x, y, 3.7) * 0.58 + noise(x + 73, y - 41, 7.9) * 0.28 + noise(x - 19, y + 97, 15.3) * 0.14;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gx = (grain(x + 1, y) - grain(x - 1, y)) * 0.14;
      const gy = (grain(x, y + 1) - grain(x, y - 1)) * 0.14;
      const i = (y * width + x) * channels;
      const nx = source[i] / 255 * 2 - 1 + gx;
      const ny = source[i + 1] / 255 * 2 - 1 + gy;
      const nz = source[i + 2] / 255 * 2 - 1;
      const length = Math.hypot(nx, ny, nz) || 1;
      data[i] = Math.round(((nx / length) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((nz / length) * 0.5 + 0.5) * 255);
      data[i + 3] = source[i + 3];
    }
  }
  return sharp(data, { raw: { width, height, channels } })
    .png({ compressionLevel: 9, palette: false })
    .toBuffer();
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const normalImage = await pcbNormal();

for (const path of files) {
  const document = await io.read(path);
  const root = document.getRoot();
  const shell = root.listMaterials().find((material) => material.getName() === 'Molded front polycarbonate');
  let shellUpdated = false;
  const grainName = 'Molded front edge and embossed FPGA mark + fine grain v2';
  if (shell?.getNormalTexture() && shell.getNormalTexture().getName() !== grainName) {
    const texture = shell.getNormalTexture();
    const materialParents = texture.listParents().filter((parent) => parent !== root);
    const exclusiveToShell = materialParents.length === 1 && materialParents[0] === shell;
    if (exclusiveToShell) {
      // Reusing the shell-exclusive source texture avoids serializing a stale
      // normal image beside the enhanced one.
      texture.setName(grainName).setImage(await addMoldedGrain(texture));
    } else {
      const enhanced = document.createTexture(grainName)
        .setMimeType('image/png')
        .setImage(await addMoldedGrain(texture));
      shell.setNormalTexture(enhanced);
    }
    shellUpdated = true;
  }
  const boards = root.listMaterials().filter((material) =>
    pcbMaterials.has(material.getName()) && !material.getNormalTexture());
  if (boards.length) {
    const texture = document.createTexture('PCB fine solder-mask relief')
      .setMimeType('image/png')
      .setImage(normalImage);
    for (const material of boards) material.setNormalTexture(texture).setNormalScale(0.24);
  }
  if (shellUpdated || boards.length) await io.write(path, document);
  console.log(`${path}: deck grain ${shellUpdated ? 'added' : 'present'}, PCB relief ${boards.length ? 'added' : 'present'}`);
}
