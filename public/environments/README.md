# Lighting environments

The viewer lazily loads each 1K Radiance HDR map the first time its lighting scene is selected, then converts it to a PMREM for Three.js image based lighting. This keeps initial loading lighter while retaining useful environment reflections on the translucent shell.

All three source assets are from Poly Haven and are CC0:

- `studio-small-03.hdr` — [Studio Small 03](https://polyhaven.com/a/studio_small_03), Greg Zaal.
- `colorful-studio.hdr` — [Colorful Studio](https://polyhaven.com/a/colorful_studio), Sergej Majboroda.
- `venice-sunset.hdr` — [Venice Sunset](https://polyhaven.com/a/venice_sunset), Greg Zaal.

The original 1K HDR downloads are included locally so the viewer works from GitHub Pages without a runtime dependency on Poly Haven.
