# Using the Pocket on the web

Load **Analogue Pocket.glb** for the assembled device with the GBA cartridge and microSD seated. Geometry, labels, the glass print and board textures are embedded. The root is upright, faces +Z, and uses metres in world space. Its 0.001 scale converts the local modelling units to metres. The Blender file contains the exploded animation.

## Drive the LCD

The node with `extras.role = "interactive_screen"` owns the LCD. Only its front primitive uses the material `LCD_CONTENT`. UV set 0 spans the full active rectangle. The separate `Cover glass` node carries the printed border. The downloadable smoke model uses black ink. In the web viewer, Original White switches to white ink and every other finish uses black. The LCD and the clear aperture share the same alignment across finishes. A renderer with glTF transmission support displays content through the center of the glass.

For Three.js, apply your existing canvas to the LCD primitive after loading the GLB. An unlit material keeps the canvas brightness independent of the scene lighting.

```js
const texture = new THREE.CanvasTexture(canvas);
texture.flipY = false;
texture.colorSpace = THREE.SRGBColorSpace;
const liveScreen = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });

gltf.scene.traverse((object) => {
  if (object.isMesh && object.material.name === 'LCD_CONTENT') {
    object.material = liveScreen;
  }
});

// After drawing a new frame on the canvas:
texture.needsUpdate = true;
```

The screen aspect ratio is 10:9. A 1600 × 1440 canvas matches the Pocket panel. A smaller canvas at the same aspect ratio also fills it.

## Bind controls

Each control node has `extras.role = "button"` and a stable `extras.control` value. Three.js exposes these as `object.userData.role` and `object.userData.control`. Walk up from a raycast hit to its nearest ancestor with the button role.

| Controls | Values |
| --- | --- |
| Face | A, B, X, Y, D-pad |
| System | Select, Analogue, Start |
| Side | Power, Volume up, Volume down |
| Shoulder | L shoulder, R shoulder |

Store the rest transform for each button. For a face or system key, subtracting 0.45 from its parent-local Y position gives a 0.45 mm inward press with the shipped hierarchy. Tilt the D-pad around its centered origin. Both shoulder caps press toward the bottom of the device. Their `extras.pressAxis` is +Z in parent-local space. A translation of 0.20 local units moves the cap 0.20 mm toward its switch from the assembled rest pose. This is the approach checked in CAD. The full switch travel and spring stiffness are estimates.

## Swap the media

The nodes `GBA cartridge • movement` and `microSD card • movement` each parent a complete accessory. Both carry the role `removable_media`, with `extras.media` set to `gba` or `microSD`. These values also work with loaders that sanitize node names. Hide or move the parent to affect the shell, contacts and artwork together. Use the assembled GLB for runtime control or author another animation in Blender.

### Use the original Game Boy cartridge

Load `Game Boy/Game Boy Game Pak.glb` to swap in Night Signal. It shares the Pocket asset’s seat position, orientation and units. Add both loaded scenes to the same parent and give them the same transform. The complete GB cartridge has `extras.media = "gb"`. Its foil label uses glTF iridescence and clearcoat.

```js
let gbaMedia;
pocket.scene.traverse(node => {
  if (node.userData.media === 'gba') gbaMedia = node;
});
const gb = await loader.loadAsync('Game Boy/Game Boy Game Pak.glb');
gb.scene.position.copy(pocket.scene.position);
gb.scene.quaternion.copy(pocket.scene.quaternion);
gb.scene.scale.copy(pocket.scene.scale);
pocket.scene.parent.add(gb.scene);
gbaMedia.visible = false;
```

In Blender, enable the **Night Signal • GB cartridge** collection in both the viewport and render, and disable **GBA cartridge** to swap media. Frame 1 seats the cartridge. Frame 96 separates its shell, sticker, populated board and screw.

## Website and separate accessories

The viewer loads the Pocket body, Kestrel Run and Night Signal from separate GLBs. The microSD remains available as a standalone model. Each uses the same registered coordinate system. When combining the scenes, keep a single millimetre-to-metre transform per mesh. The accessory folders also include standalone STEP, SolidCraft and Blender files.

On the assembled Pocket, the battery cover hides the broad rear face of the cartridge connector. Removing the cover reveals the connector and the U-shaped board carrying the two shoulder switches. Each hollow shoulder cap has its own actuator stem and return spring.

The assembled Kestrel Run STEP spans 60 × 35 × 9 mm including the pull lip. The modeled connector mouth overlaps 12.72 mm of the insertion axis, leaving about 0.93 mm to the channel floor. Those seating depths are visual estimates. The GBA envelope agrees with the [cartridge tray designer’s dimensions](https://github.com/gabuz0me/gb-box-template).

The GLB embeds molded grain, the embossed FPGA mark and the 0.30 mm edge profile in the front deck’s normal map. The main and shoulder-switch boards use a finer normal map for their solder mask. The lighting dropdown offers six HDR environments. Stripbox casts light across the side contours, Window gives a directional daylight highlight, and Overcast spreads softer light across the shell. The Low, Medium and High occlusion settings control the reach and darkness of contact shadows around the keys, seams and exploded parts. Technical settings offer single-frame screen-space ray-traced reflections on compatible GPUs. This traces visible geometry during movement. The viewer restores studio rendering if the measured frame rate falls below 28 FPS. Swatches approximate illuminated product photographs. The Classic colors were sampled from the front-panel lineup.
