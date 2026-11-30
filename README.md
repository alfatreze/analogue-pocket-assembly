# Analogue Pocket assembly

An editable clear-smoke Analogue Pocket model with exploded poses, individually movable controls, a separate LCD and printed cover glass, removable microSD, and two detailed cartridges. Kestrel Run (GBA) is installed by default. Night Signal (original Game Boy) is a swappable alternative.

![Exploded Pocket and assembled views](models/Assembly%20preview.png)

## Open the models

Open the Blender scene for materials and animation. Frame 1 seats the components and frame 96 shows the exploded assembly. SolidCraft files include editable CAD components and saved exploded views. STEP files open in other CAD applications. The GLB exports contain embedded textures for web viewers. See the [web integration guide](models/Web%20model.md) for button bindings, LCD content and cartridge swapping.

![Kestrel Run cartridge layers](models/GBA%20cartridge%20preview.png)

![Night Signal cartridge layers](models/Game%20Boy/Game%20Boy%20Game%20Pak%20preview.png)

## Rear controls and cartridge slot

The shoulder caps, return springs and switches are separate parts. The upper edge of the battery cover forms the rear lip of the cartridge opening. The preview shows the opening from above with both cartridges removed.

![Clear-smoke Pocket shoulder caps and empty cartridge slot](models/Rear%20assembly%20preview.png)

## CAD source

The two Python construction scripts target CadQuery 2.8. The Pocket script also requires fontTools and the original dimensioned outline SVG in a sibling research directory. That external input is required only to regenerate the Pocket STEP. Internal dimensions are visual estimates.

## License

Original project contributions are available under the [MIT License](LICENSE). Product names and marks belong to their respective owners.
