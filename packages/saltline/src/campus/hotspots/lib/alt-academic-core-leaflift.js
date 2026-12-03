// academic-core: lift the shaded side of a buildWalkTrees() group's 3D crowns.
// The near/mid crowns get only the weak noon fill + environment on the side away from the sun, so seen against the light
// (Wetherill's plaza linden, Knoy's court trees) half the crown read as a near-black dithered blob beside the evenly lit
// impostors. This doubles the indirect diffuse and adds a little leaf transmission on that group's own leaf material
// (each buildWalkTrees call makes its own), under its own program key so other modules' trees are untouched.
export function liftLeaves(trees, { gain = 2.0, through = 0.06 } = {}) {
  const done = new Set();
  trees.traverse((o) => {
    const m = o.isInstancedMesh && o.material;
    if (!m || m.map || !m.vertexColors || done.has(m)) return; // leaf material only (the wood one has the bark map)
    done.add(m);
    const ob = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      ob?.(s, r);
      s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>',
        `reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * ${gain.toFixed(2)} + diffuseColor.rgb * ${through.toFixed(3)};\n#include <aomap_fragment>`);
    };
    const key = m.customProgramCacheKey.bind(m);
    m.customProgramCacheKey = () => `${key()}_ac_lift_${gain}_${through}`;
  });
  return trees;
}
