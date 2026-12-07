# Plan-to-interior sources

Plan-to-interior sources (tools/plans/extract.mjs). footprint/exclude/tops copy the hotspot module's world rings (exclude = recesses and yards that stay outside); floors: y (module height of the finished floor) and ceil (clear height) per floor, ground first. code/ground name the FMS plan (reference/floorplans/<code>/<ground>.*, internal). Never list hero buildings with hand-built interiors, WALC, Ross-Ade or Mackey.

One file per building (`<id>.json`), so batches can add buildings in parallel. tools/plans/extract.mjs reads every file here.
