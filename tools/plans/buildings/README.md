# Plan-to-interior sources

Plan-to-interior sources (tools/plans/extract.mjs). footprint/exclude/tops copy the hotspot module's world rings (exclude = recesses and yards that stay outside); floors: y (module height of the finished floor) and ceil (clear height) per floor, ground first. register (optional): extra world rings used only to register the plan (e.g. low wings whose roofs are below the ceiling), never masked, massed or skinned. exits (optional): [{a, b, g?, cut?}] world door endpoints replacing the detected plan exits (g = grade there above the module base, cut = aperture depth, stoop = collider-only steps under drawn ones; see ../README.md Auto mode). code/ground name the FMS plan (reference/floorplans/<code>/<ground>.*, internal). Never list hero buildings with hand-built interiors, WALC, Ross-Ade or Mackey.

One file per building (`<id>.json`), so batches can add buildings in parallel. tools/plans/extract.mjs reads every file here.
