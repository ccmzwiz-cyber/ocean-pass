// Export just the primitives used by this viewer so the rest of Three.js can be tree-shaken.
export {
  BackSide, DoubleSide, FrontSide, MathUtils, PerspectiveCamera, ShaderMaterial,
  Spherical, Vector3, WebGLRenderer
} from 'three'
export {OrbitControls} from 'three/addons/controls/OrbitControls.js'
export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
