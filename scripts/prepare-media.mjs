import { NodeIO, Accessor } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { readFile } from 'node:fs/promises';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const source = process.argv[2] || 'public/scene/analogue-pocket-animated.glb';
const published = 'public/scene/analogue-pocket-animated.glb';
const original = await io.read(source);
const gb = await io.read('models/Game Boy/Game Boy Game Pak.glb');
const reference = new Map(gb.getRoot().listNodes().map(n => [n.getName(), n]));
const root = original.getRoot();
const media = {'GBA cartridge • movement':'Game Boy Advance', 'GB cartridge • movement':'Game Boy', 'microSD card • movement':'microSD'};
for (const node of root.listNodes()) {
  if (!node.getMesh() || !reference.has(node.getName())) continue;
  const position = reference.get(node.getName()).getTranslation();
  node.setTranslation(position);
 }
for (const node of root.listNodes()) {
  const position = node.getTranslation();
  for (const clip of root.listAnimations()) for (const track of clip.listChannels()) {
    if (track.getTargetNode() !== node || track.getTargetPath() !== 'translation') continue;
    const sampler = track.getSampler().clone();
    clip.addSampler(sampler);track.setSampler(sampler);
    const out = sampler.getOutput().clone(), a = out.getArray().slice(), start = a.slice(0,3);
    sampler.setOutput(out);out.setArray(a);
    for(let i=0;i<a.length;i++) a[i] += position[i%3]-start[i%3];
  }
}
async function embossDeck(original) {
const root = original.getRoot();
  const front = root.listNodes().find(n=>n.getName()==='Front shell');
const logo = root.listNodes().find(n=>n.getName()==='FPGA deck mark');
if (logo) {
  const tex=original.createTexture('Molded front edge and embossed FPGA mark').setImage(await readFile('scripts/deck-normal.png')).setMimeType('image/png');
  for(const p of front.getMesh().listPrimitives()){
    const pos=p.getAttribute('POSITION'), norm=p.getAttribute('NORMAL'), uv=new Float32Array(pos.getCount()*2);
    for(let i=0;i<pos.getCount();i++){
      const [x,,z]=pos.getElement(i,[]);
      if(norm.getElement(i,[])[1]>.8){uv[i*2]=(x+45)/90;uv[i*2+1]=(z+76)/152;}
    }
    p.setAttribute('TEXCOORD_0',original.createAccessor().setType(Accessor.Type.VEC2).setArray(uv).setBuffer(root.listBuffers()[0]));
    p.setMaterial(p.getMaterial().clone().setName('Molded front polycarbonate').setNormalTexture(tex));
  }
  logo.dispose();
}
}
await embossDeck(original);
const assembledPath = 'models/Analogue Pocket.glb';
const assembled = await io.read(assembledPath);
await embossDeck(assembled);
await assembled.transform(prune({keepLeaves:true,keepAttributes:true}));
await io.write(assembledPath,assembled);
await original.transform(prune({keepLeaves:true,keepAttributes:true}));await io.write(published,original);
for(const [name,folder] of Object.entries(media).concat([['','']])) {
  const doc=await io.read(published),r=doc.getRoot(),wrap=r.listNodes().find(n=>n.getName()==='Website scene transform');
  for(const n of wrap.listChildren()){
    if(name ? n.getName()===name : !media[n.getName()])continue;
    const nodes=[];n.traverse(child=>nodes.push(child));
    for(const a of r.listAnimations()){
      for(const ch of a.listChannels())if(nodes.includes(ch.getTargetNode()))ch.dispose();
      if(!a.listChannels().length)a.dispose();
    }
    for(const obj of nodes.reverse())obj.dispose();
  }
  await doc.transform(prune({keepLeaves:true,keepAttributes:true}));
  await io.write(folder ? 'models/'+folder+'/'+folder+' animated.glb':'public/scene/pocket-body.glb',doc);
}
