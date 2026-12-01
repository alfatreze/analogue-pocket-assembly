# Lighting environments

The viewer lazily loads each 1K Radiance HDR map the first time its lighting scene is selected, then converts it to a PMREM for Three.js image based lighting. This keeps initial loading lighter while retaining useful environment reflections on the translucent shell.

All six source assets are from Poly Haven and are released under its [CC0 asset license](https://polyhaven.com/license):

- `studio-small-03.hdr` — [Studio Small 03](https://polyhaven.com/a/studio_small_03), Greg Zaal.
- `colorful-studio.hdr` — [Colorful Studio](https://polyhaven.com/a/colorful_studio), Sergej Majboroda.
- `venice-sunset.hdr` — [Venice Sunset](https://polyhaven.com/a/venice_sunset), Greg Zaal.
- `ferndale-studio-08.hdr` — [Ferndale Studio 08](https://polyhaven.com/a/ferndale_studio_08), Dimitrios Savva and Jarod Guest.
- `vulture-hide.hdr` — [Vulture Hide](https://polyhaven.com/a/vulture_hide), Greg Zaal.
- `overcast-soil.hdr` — [Overcast Soil](https://polyhaven.com/a/overcast_soil), Sergej Majboroda.

The original 1K HDR downloads are included locally so the viewer works from GitHub Pages without a runtime dependency on Poly Haven.
Together they add 9.2 MB to the deployed site and are loaded on demand, one preset at a time. Every bundled file is a 1024 × 512 Radiance HDR image.

## Integrity

SHA-256 checksums for the bundled downloads:

- `studio-small-03.hdr`: `30933d55e45f0795daf49f3cbefbe0e5ebcb821ee04fb0a2818c02ffc3938817`
- `colorful-studio.hdr`: `a445d350bf7f83932c0a408f8a6d7c7380a2ee8e8b788cb9c38e0081c9cc3acd`
- `venice-sunset.hdr`: `92fe2b29b1957828fb8925a57633540bbba5bf380d9285ed553443e834249352`
- `ferndale-studio-08.hdr`: `28d8b17e014d4b1ae2491958381edd6f4595b3484cad3263f73482d497500a0d`
- `vulture-hide.hdr`: `c484b03ef523c6dc20e8991f49c8549fcfafed03bd8e2a65fd2e61e99bc9b6d3`
- `overcast-soil.hdr`: `8e1db1441e64b3b44c21ebcbbbafe607eb3c52c04508e4f3c21180f6f2cef619`
