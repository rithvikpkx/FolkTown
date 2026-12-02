// ?season=autumn|summer|spring|winter |late (default late: full leaf with a few autumn accents; autumn matches walc-news-plant-wilmeth-now2LO.jpg). Pure data, read by trees, ground and shrubs.
const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export const SEASONS = {
  // leaf: fallen-leaf cover on ground; dry: lawn dormancy; cover: fraction of crown foliage left
  late: { leaf: 0.06, dry: 0.12, cover: 1 }, // late summer: in full leaf, a few early-turning accents (default)
  autumn: { leaf: 0.85, dry: 0.55, cover: 0.9 },
  summer: { leaf: 0, dry: 0, cover: 1 },
  spring: { leaf: 0.1, dry: 0.1, cover: 0.85 },
  winter: { leaf: 0.5, dry: 0.8, cover: 0 },
};
export const SEASON = SEASONS[q.get('season')] ? q.get('season') : 'late';
export const S = SEASONS[SEASON];
