// Surfaces in the same plane. The fourth byte of a vertex colour holds two things: the upper four bits how much ambient light reaches the
// vertex (`wear` in kit/geom.js), the lower four the layer (0–15) of its surface. Where two surfaces share a plane, tools/layers.mjs gives the one that
// belongs on top the higher layer, and the vertex shader (src/engine/archmat.js) moves it towards the eye, in depth only: nothing shifts on
// the screen, no gaps open, and it works at every distance.
export const LAYERS = 16
export const withLayer = (wear, layer = 0) => (Math.min(15, Math.round(wear / 17)) << 4) | layer
export const layerOf = (byte) => byte & 15
/** Depth gained per layer: share of the distance, and metres. */
export const STEP = 0.0003, NEAR = 0.001
