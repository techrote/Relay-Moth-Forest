# Art recovery and reproducibility

The execution host restarted during integration and removed its temporary disk, including the first local specialist branches. The original upstream repository and owner assets were unaffected. The surviving integration contracts recorded all 34 sprite identities, atlas coordinates, semantic roles, source material rules, and authoring anchors.

The recovery edition deliberately carries a new source identity. Its original pixel illustrations were reauthored coherently from those contracts. Earlier screenshots and local commit IDs are not evidence for the recovered pixels. The source generator, presentation code, and fresh regression tests are preserved in the recovery branch before large generated images are published.

## Reproduction

Dependencies: Python 3, Pillow 13.0.0, NumPy 2.3.5. The established `tools/generate_material_maps_413.py` supplies the deterministic material derivation. Run:

```sh
python tools/build_living_forest_assets.py
node tests/current/forest_presentation_regression.js
python tests/current/living_forest_assets_regression.py
```

The generator creates `assets/forest_sprite_runtime_atlas.png`, `forest_sprite_bumpmap.png`, `forest_sprite_normalmap.png`, and `forest_sprite_specularmap.png`; all remain 4096×4096. It also creates the editable colour/height source sheets, an explicit versioned art contract, and additive atlas/sheet/effects metadata.

The first thirty cells are 256×256 in two rows below y3340. The final four narrative props are 192×192 in the last free strip starting at y3872. Before writing, every new rectangle is checked against every preserved region. Images are staged and verified before replacement. Original atlas files are never replaced.

The exact audit compares all 544 legacy region/role/material records, hashes all four original files, compares every pixel outside the new rectangles, checks every new runtime crop against its editable source, rederives each material, verifies equal alpha boundaries, and checks encoded unit normals.

