import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildFemaleFigure } from './female-figure.js?v=5';

const canvas = document.getElementById('scene');
const statusEl = document.getElementById('status');
const dropOverlay = document.getElementById('drop-overlay');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 1000);
const HOME_POSITION = new THREE.Vector3(3.2, 1.9, 4.2);
camera.position.copy(HOME_POSITION);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;
controls.minDistance = 0.5;
controls.maxDistance = 60;

const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
keyLight.position.set(4, 7, 5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.0002;
scene.add(keyLight);
scene.add(keyLight.target);
scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2f3d, 0.5));

// Ground: soft shadow catcher plus a faint grid, repositioned under each model.
const ground = new THREE.Group();
const shadowCatcher = new THREE.Mesh(
  new THREE.CircleGeometry(30, 64),
  new THREE.ShadowMaterial({ opacity: 0.22 }),
);
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.receiveShadow = true;
ground.add(shadowCatcher);
const grid = new THREE.GridHelper(20, 40, 0x6ee7c8, 0x8a94ad);
grid.material.transparent = true;
grid.material.opacity = 0.14;
grid.position.y = 0.001;
ground.add(grid);
scene.add(ground);

const holder = new THREE.Group(); // loaded model, recentred on the origin
scene.add(holder);

let mixer = null;
let wireframe = false;
let isDemo = true;

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle('error', isError);
}

function disposeObject(root) {
  root.traverse((node) => {
    node.geometry?.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value?.isTexture) value.dispose();
      }
      material.dispose();
    }
  });
}

function clearHolder() {
  for (const child of [...holder.children]) {
    holder.remove(child);
    disposeObject(child);
  }
  mixer = null;
}

function applyWireframe(root) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      if ('wireframe' in material) material.wireframe = wireframe;
    }
  });
}

function countTriangles(root) {
  let triangles = 0;
  root.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;
    const { index, attributes } = node.geometry;
    triangles += (index ? index.count : attributes.position.count) / 3;
  });
  return Math.round(triangles);
}

/**
 * Bounding box of the model as posed. Skinned meshes are sampled through
 * their bones, because their geometry bounding box is the rest (A-)pose,
 * which would frame a rigged character far too wide.
 */
function computeBox(object) {
  let box = null;
  object.updateMatrixWorld(true);
  object.traverse((node) => {
    if (!node.isSkinnedMesh) return;
    node.skeleton.update();
    const positions = node.geometry.attributes.position;
    const step = Math.max(1, Math.floor(positions.count / 4000));
    const vertex = new THREE.Vector3();
    const local = new THREE.Box3();
    for (let i = 0; i < positions.count; i += step) {
      vertex.fromBufferAttribute(positions, i);
      // applyBoneTransform returns points in the model's root space;
      // the root's own transform is applied once, here.
      node.applyBoneTransform(i, vertex);
      vertex.applyMatrix4(object.matrixWorld);
      local.expandByPoint(vertex);
    }
    box = box ? box.union(local) : local;
  });
  return box ?? new THREE.Box3().setFromObject(object);
}

/** Centre the model on the origin, sit the ground under it, frame the camera. */
function frameModel(object) {
  const box = computeBox(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  ground.position.set(center.x, box.min.y, center.z);

  const radius = Math.max(size.x, size.y, size.z) / 2 || 1;
  const distance = (radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.45;
  camera.position.copy(center)
    .addScaledVector(HOME_POSITION.clone().normalize(), distance);
  camera.near = distance / 100;
  camera.far = distance * 100;
  camera.updateProjectionMatrix();
  controls.target.copy(center);
  keyLight.target.position.copy(center);
  keyLight.target.updateMatrixWorld();
  controls.minDistance = radius * 0.4;
  controls.maxDistance = distance * 6;
  controls.update();

  const shadowCam = keyLight.shadow.camera;
  shadowCam.left = shadowCam.bottom = -radius * 2;
  shadowCam.right = shadowCam.top = radius * 2;
  shadowCam.far = 40;
  shadowCam.updateProjectionMatrix();
}

function present(object, label) {
  clearHolder();
  object.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        if (material?.transparent) {
          // glTF exports hair/clothes as alpha-blended; in WebGL that sorts
          // badly (hair veils the face, clothes tear). Alpha-test cutout
          // renders the same textures correctly.
          material.transparent = false;
          material.alphaTest = 0.45;
          material.depthWrite = true;
          if (!/bob|hair/i.test(material.name)) material.side = THREE.FrontSide;
        }
      }
    }
  });
  applyWireframe(object);
  holder.add(object);
  frameModel(object);
  const triangles = countTriangles(object);
  setStatus(`${label} · ${triangles.toLocaleString()} triangles — drag to orbit, drop another model to replace it.`);
}

function buildDemoModel() {
  const group = new THREE.Group();
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1, 0.32, 220, 36),
    new THREE.MeshPhysicalMaterial({
      color: 0x7c5cff,
      metalness: 0.15,
      roughness: 0.22,
      clearcoat: 0.7,
      clearcoatRoughness: 0.25,
    }),
  );
  group.add(knot);

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.MeshStandardMaterial({ color: 0x6ee7c8, metalness: 0.6, roughness: 0.3, flatShading: true }),
  );
  group.add(core);

  const orbiters = new THREE.Group();
  const orbiterGeometry = new THREE.SphereGeometry(0.11, 32, 16);
  const orbiterMaterial = new THREE.MeshStandardMaterial({ color: 0xffb86b, metalness: 0.4, roughness: 0.3 });
  for (let i = 0; i < 6; i += 1) {
    const sphere = new THREE.Mesh(orbiterGeometry, orbiterMaterial);
    const angle = (i / 6) * Math.PI * 2;
    sphere.position.set(Math.cos(angle) * 1.85, Math.sin(angle * 2) * 0.35, Math.sin(angle) * 1.85);
    orbiters.add(sphere);
  }
  group.add(orbiters);
  group.userData.animate = (elapsed) => {
    knot.rotation.y = elapsed * 0.25;
    knot.rotation.x = Math.sin(elapsed * 0.4) * 0.25;
    core.rotation.y = -elapsed * 0.6;
    orbiters.rotation.y = elapsed * 0.45;
  };
  return group;
}

const loader = new GLTFLoader();

async function loadModel(url, label) {
  setStatus(`Loading ${label}…`);
  try {
    const gltf = await loader.loadAsync(url);
    isDemo = false;
    present(gltf.scene, label);
    if (gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(gltf.scene);
      for (const clip of gltf.animations) mixer.clipAction(clip).play();
      setStatus(`${label} · ${gltf.animations.length} animation(s) playing — drag to orbit.`);
    }
  } catch (error) {
    console.error(error);
    setStatus(
      `Could not load ${label}. Check the file is a valid .glb/.gltf and, for URLs, that the host allows cross-origin access (CORS).`,
      true,
    );
  }
}

async function loadFile(file) {
  if (!/\.(glb|gltf)$/i.test(file.name)) {
    setStatus(`"${file.name}" is not a .glb or .gltf file.`, true);
    return;
  }
  const url = URL.createObjectURL(file);
  await loadModel(url, file.name);
  URL.revokeObjectURL(url);
}

// --- Controls ---------------------------------------------------------------

const rotateButton = document.getElementById('toggle-rotate');
rotateButton.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  rotateButton.setAttribute('aria-pressed', String(controls.autoRotate));
});
// Pause auto-rotation while the user is dragging, resume afterwards if enabled.
controls.addEventListener('start', () => { controls.autoRotate = false; });
controls.addEventListener('end', () => {
  controls.autoRotate = rotateButton.getAttribute('aria-pressed') === 'true';
});

function resetView() {
  frameModel(holder.children[0] ?? holder);
}
document.getElementById('reset-view').addEventListener('click', resetView);
window.addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r' && !event.metaKey && !event.ctrlKey) resetView();
});

const wireframeButton = document.getElementById('toggle-wireframe');
wireframeButton.addEventListener('click', () => {
  wireframe = !wireframe;
  wireframeButton.setAttribute('aria-pressed', String(wireframe));
  applyWireframe(holder);
});

const themeButton = document.getElementById('toggle-theme');
themeButton.addEventListener('click', () => {
  const light = document.body.classList.toggle('light');
  themeButton.setAttribute('aria-pressed', String(light));
  themeButton.textContent = light ? 'Dark background' : 'Light background';
  grid.material.opacity = light ? 0.25 : 0.14;
});

document.getElementById('snapshot').addEventListener('click', () => {
  renderer.render(scene, camera);
  const link = document.createElement('a');
  link.download = '360-degree-model.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
});

document.getElementById('fullscreen').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.getElementById('app').requestFullscreen();
});

document.getElementById('file-input').addEventListener('change', (event) => {
  const [file] = event.target.files;
  if (file) loadFile(file);
  event.target.value = '';
});

let dragDepth = 0;
window.addEventListener('dragenter', (event) => {
  event.preventDefault();
  dragDepth += 1;
  dropOverlay.hidden = false;
});
window.addEventListener('dragleave', () => {
  dragDepth -= 1;
  if (dragDepth <= 0) { dragDepth = 0; dropOverlay.hidden = true; }
});
window.addEventListener('dragover', (event) => event.preventDefault());
window.addEventListener('drop', (event) => {
  event.preventDefault();
  dragDepth = 0;
  dropOverlay.hidden = true;
  const [file] = event.dataTransfer.files;
  if (file) loadFile(file);
});

// --- Sizing + render loop ---------------------------------------------------

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;
  if (isDemo) holder.children[0]?.userData.animate?.(elapsed);
  mixer?.update(delta);
  controls.update();
  renderer.render(scene, camera);
});

// --- Built-in models ----------------------------------------------------------

async function fetchFigureGlb() {
  // A plain .glb in models/ wins if present (e.g. uploaded via GitHub's web
  // UI or git). Otherwise fall back to the base64 copy committed alongside,
  // which exists because some tooling can only push text files to the repo.
  const plain = await fetch('models/female-figure.glb');
  if (plain.ok) {
    const buffer = await plain.arrayBuffer();
    const magic = new TextDecoder().decode(buffer.slice(0, 4));
    if (magic === 'glTF') return buffer;
  }
  const encoded = await (await fetch('models/female-figure.glb.b64?v=5')).text();
  const binary = atob(encoded.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function showFigure() {
  isDemo = false;
  setStatus('Loading female figure…');
  try {
    const gltf = await loader.parseAsync(await fetchFigureGlb(), '');
    present(gltf.scene, 'Female figure');
    setStatus('Female figure (Blender/MPFB) — drop a .glb / .gltf file to present your own model.');
  } catch (error) {
    console.error(error);
    present(buildFemaleFigure(), 'Female figure (procedural fallback)');
    setStatus('Could not load the Blender figure; showing the procedural fallback.', true);
  }
}

function showDemo() {
  isDemo = true;
  present(buildDemoModel(), 'Demo shape');
  setStatus('Demo shape — drop a .glb / .gltf file anywhere, open one below, or pass ?model=<url>.');
}

document.getElementById('show-figure').addEventListener('click', showFigure);
document.getElementById('show-demo').addEventListener('click', showDemo);

// --- Start: ?model=<url> if given, otherwise the figure -----------------------

const modelParam = new URLSearchParams(window.location.search).get('model');
if (modelParam) {
  loadModel(modelParam, modelParam.split('/').pop() || modelParam);
} else {
  showFigure();
}
