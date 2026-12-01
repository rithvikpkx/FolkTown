# props-diversity-tree references

| file | what | source URL | author | licence |
|---|---|---|---|---|
| tour-diversity-tree.jpg | brief reference: painted trunk (black band + white letters, white stripe, red with vertical ΔΣΘ / 1913), perforated black benches around it, Schleman/CL50 brick behind | (repo `reference/desktop-campus-map/Research/exterior-references/`, Purdue tour imagery) | Purdue | needs-clearance |
| google-topdown-crop.jpg | 49 m crop of the project's Google top-down tiles centred on (-70.9, 138.4): ~17 m crown in the plaza south of CL50, east of Schleman's red roof | project data `data/google/topdown/c_0_2.png` | Google | needs-clearance (reference only) |

Location / facts:
- Purdue Arboretum "Diversity Tree": https://www.arboretum.purdue.edu/explorer/features/diversity-tree/ (American Planetree, outside the Class of 1950 Lecture Hall; NPHC + Multicultural Greek Council paint their letters; inspired by HBCU "plots"). The page's photos sit behind a WAF ("The requested URL was rejected") and were **not** downloaded.
- Exact position: Purdue ArcGIS feature service `https://services.arcgis.com/Mh1AYiEF22sva4s8/arcgis/rest/services/CampusLandscapeFeatures_Public/FeatureServer/0` → OBJECTID 1978 "Diversity Tree", LOCATION CL50, 40.4260469 N, -86.9149094 E = local (-71.3, 137.1); nearest OSM tree node (-70.9, 138.4).
- No freely licensed extra photo of the tree was found on Wikimedia Commons / Flickr CC in the time box.

Textures (`bake-tree.py`): ambientCG CC0 `Bark009` (plane-tree bark), `Bark004` (rough bark relief under the paint), `LeafSet010` (palmate leaves → leaf-cluster card). https://ambientcg.com/view?id=Bark009 , https://ambientcg.com/view?id=Bark004 , https://ambientcg.com/view?id=LeafSet010 (CC0, Lennart Demes).
