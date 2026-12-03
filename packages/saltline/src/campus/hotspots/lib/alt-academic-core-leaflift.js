// academic-core: lift the shaded side of a buildWalkTrees() group's 3D crowns (and its trunks), or of any one material.
// The near/mid crowns get only the weak noon fill + environment on the side away from the sun, so seen against the light
// (Wetherill's plaza linden, Knoy's court trees) half the crown read as a near-black dithered blob beside the evenly lit
// impostors. liftMaterial multiplies the indirect diffuse and adds a little transmission (leaves) on that material only,
// under its own program key, so other modules' materials are untouched (each buildWalkTrees call makes its own).
export function liftMaterial(m, { gain = 2.0, through = 0.06 } = {}) {
  if (!m || m.userData.acLift) return m;
  m.userData.acLift = true;
  const ob = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    ob?.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>',
      `reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * ${gain.toFixed(2)} + diffuseColor.rgb * ${through.toFixed(3)};\n#include <aomap_fragment>`);
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${key()}_ac_lift_${gain}_${through}`;
  m.needsUpdate = true;
  return m;
}

/** trees: a buildWalkTrees group. Leaves (vertex-coloured, no map) get { gain, through }; trunks (bark map) get `wood`
 *  ({ gain, tint }: tint multiplies the bark colour, e.g. 1.5 to read grey-brown instead of a black stick), if given. */
export function liftLeaves(trees, { gain = 2.0, through = 0.06, wood = null } = {}) {
  trees.traverse((o) => {
    const m = o.isInstancedMesh && o.material;
    if (!m) return;
    if (!m.map && m.vertexColors) liftMaterial(m, { gain, through });
    else if (m.map && wood && !m.userData.acLift) { if (wood.tint) m.color.multiplyScalar(wood.tint); liftMaterial(m, { gain: wood.gain ?? gain, through: 0 }); }
  });
  return trees;
}
