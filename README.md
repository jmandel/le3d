# Section Studies

[Open the studio](https://joshuamandel.com/le3d/) · [Browse the atlas](https://joshuamandel.com/le3d/#atlas) · [Download the offline bundle](https://joshuamandel.com/le3d/exports/Section-Studies.zip) · [Open the DICOM viewer](https://joshuamandel.com/le3d/dicom.html) · [Download the RGB samples](https://joshuamandel.com/le3d/exports/Section-Studies-DICOM.zip)

![A folded sheet in three dimensions and its section](exports/Studio.png)

To run locally, open **index.html** directly in a modern browser. The studio works offline. Its self-contained HTML includes the drawing rules, 3D renderer, section viewer, gallery and DICOM writer. No archive, login or data service is required.

**Share** captures the cube and its current section together. From the enlarged 2D view it captures just the slice, slab or projection. Copy the link, copy or save the PNG, or use your device’s share sheet where available. The link restores the drawing, seed, palette, density, camera, treatment, clipping and section settings with motion paused. Offline copies generate links to the hosted studio. The image travels separately from the link.

## Synthetic DICOM viewer

Open **dicom.html** online or offline. The collection includes 36 monochrome studies selected from three variations of each drawing system and eight original full-color cubes. The viewer generates Part 10 files locally and decodes them for display. There are no patient images. The simulated measurements are for artwork and software tests only.

- [RGB](https://joshuamandel.com/le3d/dicom.html#RGB-01) preserves the original colors in one [Multi-frame True Color Secondary Capture](https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_A.8.5.html) file per artwork. Each 320 × 320 × 320 volume stores Z slices with 0.6 mm simulated spacing. Choose X or Y to reconstruct another plane. Other viewers may offer only Z playback. [Download all eight cubes](https://joshuamandel.com/le3d/exports/Color-Cubes.zip), extract the ZIP and open one file at a time.
- [XR](https://joshuamandel.com/le3d/dicom.html#XR-01) has 12 studies with three 640 × 640 projections each. Strands brighten where they overlap. The DICOM modality is CR.
- [MR](https://joshuamandel.com/le3d/dicom.html#MR-02) has 12 studies with paired T1 and T2 series. Each has 64 slices at 3 mm, each 384 × 384. Switching contrast keeps the same position.
- [CT](https://joshuamandel.com/le3d/dicom.html#CT-05) has 12 studies with 96 slices at 2 mm, each 384 × 384. Narrow the window to separate similar densities.

Choose **Materials** in CT or MR to compare the original ink slots with their simulated signals. Each slot has fixed CT attenuation, relative proton density and T1 and T2 relaxation times. A palette change only affects the visible ink. CT averages four layers and MR averages six. Both use 0.5 mm in-plane spacing. Signal is interpolated before texture, noise and blur.

Six CT and five MR studies tilt the object inside the scan volume so parallel planes cut across its repeated structures. The DICOM grid stays fixed. Run `bun continuity.js` to compare neighboring noiseless slabs over the middle 70% of each tilted series with the original axis-aligned version. It checks for fewer or equal identical pairs and a lower ratio of peak change to average change.

Scroll, swipe vertically, use the arrow keys or press play. Drag to change window and level. Shift-drag to pan after zooming. **Tags** shows metadata for the current image. **Download** saves the original image, series or study. Reopening a generated study from its URL recreates the same pixels with fresh DICOM identifiers.

**Open files** reads the RGB cubes individually and local single-frame uncompressed little-endian grayscale or interleaved 8-bit RGB DICOM. Select multiple files or a ZIP of .dcm files up to 165 MB uncompressed. The viewer groups files by series and orders them by instance number. Files stay in your browser.

## A short tour

Open **Index** for twelve original drawing systems inspired by Sol LeWitt’s use of rules, serial variation and open cubes. Each row compares a solid, contours, sampled points and three axis-aligned slabs. Click any image to open that view. **Adjust** changes the seed, density and palette. The star saves a variation and its current camera and section locally in the browser. Bookmarks depend on the browser profile and origin.

- **01 Counterpoint** uses one family of parallel rods at each height. Compare the X slab with the Z projection. A full projection hides the order of the rods behind the first visible color.
- **03 Soft union** uses overlapping fields of influence. Play through the Z slices and watch one island divide into several. Contours make the narrow connections easier to see.
- **06 Interference** is a thickened gyroid. In a Y slab the color bands reveal the height of the surface. A Z slice turns the same structure into a flat two-color print.
- **07 Chromatic rain** varies the radius of a lattice of dots. Play through the slab to follow the wave. A single slice can pass entirely between dots.
- **10 Braided light** is a set of helices winding around other helices. Compare the Z slab with a side view.

Drag the cube to orbit and use the wheel or plus and minus controls to zoom. The plane marks the center layer. Cut away removes the positive side of the chosen axis. The 3D treatment changes the rendering only. **Contours** traces occupied cells every seventh layer on the chosen axis. **Points** samples a regular lattice with four-voxel spacing. WebGL draws rods, dots and blocks directly. For curved surfaces it interpolates the original field values before thresholding, with a separate surface for each droplet color. Interference and Negative space use separate surfaces for rims and tunnel walls. After each camera move, four offset renders smooth the intersections. Sharing and PNG export finish this pass before capture. The drawing buffer adapts to display density and window size from 1,050 to 2,048 pixels per side. The software fallback draws sampled voxels at 1,050 pixels. The flat view shows native voxel samples while scrubbing, then renders the drawing at 1,536 × 1,536 with antialiased edges. PNG export and sharing wait for this render. RGB DICOM exports sample the geometry at 640³ and average eight subvoxels per stored pixel in a 320³ volume.

Drag vertically or scroll over the flat view to move between layers. Use the arrow keys for single steps, X/Y/Z for axes, and the expand control for a large section viewer. Escape returns to the two-panel view. Slice is one layer. Slab projects up to 15 layers centered at the chosen index. Projection looks through the whole cube. Both projections show the first occupied voxel seen from the positive end of the chosen axis. At the edges a slab is clipped to the cube.

## Exports

- **exports/Atlas.png** shows all 72 comparisons. The small labels identify the center of each slab, counting from 1.
- **exports/Studio.png** shows the two linked views of Interference.
- **exports/Interference-Y-100.dcm** is a single Y slice. The closest studio view is Interference, Y, Slice, 60.
- **exports/Section-Studies-DICOM.zip** contains four studies, six series and 1,920 single-frame Part 10 files. Counterpoint uses X, Soft union uses Z, Interference uses X/Y/Z and Chromatic rain uses Z. The sample above is also in the ZIP. Import the extracted directory into a viewer that supports color Secondary Capture. Some viewers display each file separately.
- **Export** in the studio saves the current cube or flat canvas as PNG, or all 320 individual slices along the chosen axis as a DICOM ZIP. Changing the camera, clipping plane, projection mode or drawing treatment leaves the underlying data intact. Color, density and seed affect the exported artwork.

The studio’s RGB files are synthetic art, with an invented subject and arbitrary 0.6 mm spacing for illustration. They use modality OT, RGB Secondary Capture, explicit VR little endian and interleaved unsigned 8-bit pixels. Each artwork has its own coordinate frame. The X series has column direction −Y and row direction −Z. Y uses +X and −Z. Z uses +X and +Y. All three stack in ascending axis order. Coordinates refer to sample centers. No medical images or patient data were used.

## Rebuild and check

The source directory is the project root. Bun builds the HTML locally. Three.js and fflate licenses are embedded in the result. Browser tests and preview generation also need Chromium on PATH or CHROME_PATH.

```sh
bun install --frozen-lockfile
bun run build
bun test
bun smoke.js
bun reader-smoke.js
bun scan-tests.js
bun color-tests.js
CPU=1 bun smoke.js
bun collection.js
bun match.js
python verify.py
```

The Python verification uses numpy and pydicom. It decodes every instance, checks identifiers, positions and spacing, and compares three reconstructions of Interference. The browser comparison reads three slices per series and checks pixel agreement with the DICOM export at corresponding locations, allowing for antialiasing at boundaries. Collection generation assigns new UIDs each time.

To regenerate the study index after editing the geometry, run `bun plates.js`, then `bun run build` and `bun preview.js`. The thumbnails and their chosen layer numbers are cached in plates.json. Open `index.html#atlas` to start at the board.

Run `bun curate.js` with ImageMagick installed to rebuild the viewer thumbnails and opening slices from the choices in editions.js, then rebuild both HTML files. Set `DICOM_DIR` to an empty directory when running `bun scan-tests.js` to save all 2,724 generated instances.

Run `bun color-picks.js` to rebuild colors.json with ImageMagick. The color test checks every decoded cube against the sampled RGB bytes and tests orientation on every slice along all three axes. Set `DICOM_DIR` to write the eight volumes to disk.
