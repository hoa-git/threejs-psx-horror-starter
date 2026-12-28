// The PS1 look, as a small patch on normal three.js materials. Works on any model you load:
//
//   const renderer = psxRenderer(canvas);        240 lines, no smoothing
//   psxify(gltf.scene);                          snapped corners, warped textures, 15 bit colour
//
// Lights, fog and alpha cutout stay the normal three.js ones.
import * as THREE from "three";

// Change these while the game runs, for example from the browser console: game.look.affine.value = 1
export const look = {
  lines: 240, // height of the picture in pixels
  snap: { value: new THREE.Vector2(320, 240) }, // corners land on whole pixels of this grid
  affine: { value: 0.6 }, // 0 = correct textures, 1 = full PS1 warping
  colors: { value: 31 }, // steps per colour channel. 31 is 15 bit colour, 255 turns it off
};

export function psxRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  return renderer;
}

// Draws few pixels and lets CSS (image-rendering: pixelated) enlarge them.
export function psxResize(renderer, camera, width, height) {
  const lines = look.lines, columns = Math.round(lines * Math.min(2.4, width / height));
  renderer.setSize(columns, lines, false);
  look.snap.value.set(columns, lines);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

export function psxTexture(texture) {
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX = `
#include <project_vertex>
if (gl_Position.w > 0.0) {
  vec2 grid = psxSnap * 0.5;
  gl_Position.xy = floor(gl_Position.xy / gl_Position.w * grid + 0.5) / grid * gl_Position.w;
}
#ifdef USE_MAP
  psxUv = vec3(vMapUv * gl_Position.w, gl_Position.w); // multiplied by depth, so the division below undoes the perspective
#endif`;

const MAP = `
#ifdef USE_MAP
  diffuseColor *= texture2D(map, mix(vMapUv, psxUv.xy / psxUv.z, psxAffine));
#endif`;

const COLOR = `
#include <dithering_fragment>
gl_FragColor.rgb = floor(gl_FragColor.rgb * psxColors + psxBayer(gl_FragCoord.xy)) / psxColors;`;

const BAYER = `
uniform float psxAffine, psxColors;
varying vec3 psxUv;
float psxBayer(vec2 p) { // 4 x 4 ordered dither
  p = mod(floor(p), 4.0);
  vec2 a = mod(p, 2.0), b = floor(p / 2.0);
  return (4.0 * mod(2.0 * a.x + 3.0 * a.y, 4.0) + mod(2.0 * b.x + 3.0 * b.y, 4.0) + 0.5) / 16.0;
}
void main() {`;

export function psxMaterial(options) {
  const material = new THREE.MeshLambertMaterial({ alphaTest: 0.5, ...options });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { psxSnap: look.snap, psxAffine: look.affine, psxColors: look.colors });
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "uniform vec2 psxSnap;\nvarying vec3 psxUv;\nvoid main() {")
      .replace("#include <project_vertex>", VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", BAYER)
      .replace("#include <map_fragment>", MAP)
      .replace("#include <dithering_fragment>", COLOR);
  };
  material.customProgramCacheKey = () => "psx";
  return material;
}

// Gives every mesh in a model the PS1 material and keeps its texture and colour. fallbackMap is for models without one.
export function psxify(object, fallbackMap = null) {
  object.traverse(node => {
    if (!node.isMesh) return;
    const convert = old => {
      const map = old.map ? psxTexture(old.map) : fallbackMap;
      return psxMaterial({ map, color: old.color, side: old.side, transparent: old.transparent, opacity: old.opacity });
    };
    node.material = Array.isArray(node.material) ? node.material.map(convert) : convert(node.material);
  });
  return object;
}
