import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const source = join(process.cwd(), 'models');
const sceneSource = join(process.cwd(), 'public', 'scene', 'analogue-pocket-animated.glb');
const destination = join(process.cwd(), 'dist', 'downloads');
await mkdir(destination, { recursive: true });
for (const [from, to] of [
  ['Analogue Pocket.step', 'Analogue-Pocket.step'],
  ['Analogue Pocket.blend', 'Analogue-Pocket.blend'],
  [sceneSource, 'Analogue-Pocket.glb'],
]) {
  await copyFile(from.startsWith('/') ? from : join(source, from), join(destination, to));
}
