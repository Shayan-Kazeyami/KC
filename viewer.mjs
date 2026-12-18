import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const viewport = document.querySelector('#viewport');
const status = document.querySelector('#status');
const statusTitle = document.querySelector('#status-title');
const statusDetail = document.querySelector('#status-detail');
const progress = document.querySelector('#progress');
const retry = document.querySelector('#retry');
const viewButtons = [...document.querySelectorAll('[data-view]')];
const layerButtons = [...document.querySelectorAll('[data-layer]')];
const fullscreen = document.querySelector('#fullscreen');
const params = new URLSearchParams(location.search);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const toGlTF = ([x, y, z]) => new THREE.Vector3(x, z, y);
const cadBounds = (min, max) => new THREE.Box3().setFromPoints([toGlTF(min), toGlTF(max)]);
const views = {
  overview: { direction: [-.83, 1.51, .72], fill: .95 },
  hall: { direction: [-.72, .90, .68], fill: .82, bounds: cadBounds([-.4, .30, -.1], [12.5, 8.9, 1.6]) },
  raised: { direction: [-.51, .94, -.94], fill: .83, bounds: cadBounds([-.4, 7.1, .7], [12.6, 17.75, 2.3]) },
  upper: { direction: [.57, .98, .92], fill: .81, bounds: cadBounds([0, -4.43, 3.35], [12.35, 8.85, 4.7]) },
  dj: { direction: [1.0, .35, -.14], fill: .88, bounds: cadBounds([1.2, 11.25, .95], [3.35, 13.95, 2.75]) },
};
let activeView = Object.hasOwn(views, params.get('view')) ? params.get('view') : 'overview';
const layerState = {
  upper: params.get('upper') !== '0',
  fixtures: params.get('fixtures') !== '0',
};
const layerNodes = { upper: [], fixtures: [] };
let autoHidden = false;
let renderer;
let controls;
let assetBounds;
let transition;
let nextFrame = null;
let atPreset = true;
let hasSize = false;
let contextAvailable = true;
let djBounds;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, .075, 280);
const worldUp = new THREE.Vector3(0, 1, 0);
camera.position.set(-12, 15, -15);

function showError(title, detail, canRetry = true) {
  status.hidden = false;
  progress.hidden = true;
  statusTitle.textContent = title;
  statusDetail.textContent = detail;
  statusDetail.hidden = false;
  retry.hidden = !canRetry;
}

function updateUi() {
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.view === activeView));
  }
  for (const button of layerButtons) {
    button.setAttribute('aria-pressed', String(layerState[button.dataset.layer]));
  }
}

function draw(now) {
  nextFrame = null;
  if (!contextAvailable || !hasSize) return;
  if (transition) {
    const { from, to, start, angle } = transition;
    const elapsed = Math.min((now - start) / 620, 1);
    const eased = elapsed * elapsed * (3 - 2 * elapsed);
    controls.target.copy(from.target).lerp(to.target, eased);
    const size = THREE.MathUtils.lerp(from.distance, to.distance, eased);
    const orbit = new THREE.Quaternion().slerp(angle, eased);
    camera.position.copy(from.direction).applyQuaternion(orbit).multiplyScalar(size).add(controls.target);
    if (elapsed === 1) transition = undefined;
  }
  controls.update();
  renderer.render(scene, camera);
  if (transition) invalidate();
}

function invalidate() {
  if (nextFrame === null) nextFrame = requestAnimationFrame(draw);
}

function poseForView(key) {
  const preset = views[key];
  const bounds = (key === 'dj' && djBounds) || preset.bounds || assetBounds;
  const target = bounds.getCenter(new THREE.Vector3());
  const direction = new THREE.Vector3(...preset.direction).normalize();
  const right = new THREE.Vector3().crossVectors(worldUp, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * preset.fill;
  let distance = 1.6;
  // Every bounded corner must fit both axes of the perspective camera.
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        const offset = new THREE.Vector3(x, y, z).sub(target);
        const span = Math.max(Math.abs(offset.dot(up)), Math.abs(offset.dot(right)) / camera.aspect);
        distance = Math.max(distance, offset.dot(direction) + span / slope);
      }
    }
  }
  return { target, direction, distance };
}

function setView(key, animate = true) {
  activeView = key;
  if (key === "dj" && layerState.fixtures) { autoHidden = true; layerState.fixtures = false; applyLayers(); }
  atPreset = true;
  updateUi();
  if (!assetBounds || !hasSize) return;
  const to = poseForView(key);
  if (!animate || reducedMotion.matches) {
    transition = undefined;
    controls.target.copy(to.target);
    camera.position.copy(to.direction).multiplyScalar(to.distance).add(to.target);
    camera.lookAt(to.target);
  } else {
    const offset = camera.position.clone().sub(controls.target);
    const from = {
      target: controls.target.clone(),
      distance: offset.length(),
      direction: offset.normalize(),
    };
    const angle = new THREE.Quaternion().setFromUnitVectors(from.direction, to.direction);
    transition = { from, to, start: performance.now(), angle };
  }
  invalidate();
}

function applyLayers() {
  for (const key of Object.keys(layerState)) {
    for (const node of layerNodes[key]) node.visible = layerState[key];
  }
  updateUi();
  if (renderer) invalidate();
}

function resize() {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  hasSize = width > 0 && height > 0;
  if (!hasSize) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (atPreset) setView(activeView, false);
  invalidate();
}

function addShadow(bounds) {
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const surface = document.createElement('canvas');
  surface.width = surface.height = 128;
  const context = surface.getContext('2d');
  if (!context) return;
  const falloff = context.createRadialGradient(64, 64, 20, 64, 64, 63);
  falloff.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  falloff.addColorStop(.59, 'rgba(0, 0, 0, 0.48)');
  falloff.addColorStop(1, 'rgba(0, 0, 0, 0)');
  context.fillStyle = falloff;
  context.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(surface);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.47, size.z * 1.47),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(center.x, bounds.min.y - .02, center.z);
  scene.add(shadow);
}

function handleKeyboard(event) {
  const supported = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'];
  if (!supported.includes(event.key) || !assetBounds) return;
  event.preventDefault();
  if (event.key === 'Home') {
    setView(activeView);
    return;
  }
  transition = undefined;
  atPreset = false;
  const offset = camera.position.clone().sub(controls.target);
  const orbit = new THREE.Spherical().setFromVector3(offset);
  const step = .11;
  switch (event.key) {
    case 'ArrowLeft': orbit.theta += step; break;
    case 'ArrowRight': orbit.theta -= step; break;
    case 'ArrowUp': orbit.phi -= step; break;
    case 'ArrowDown': orbit.phi += step; break;
    case '+':
    case '=': orbit.radius *= .88; break;
    case '-': orbit.radius /= .88; break;
  }
  orbit.phi = THREE.MathUtils.clamp(orbit.phi, controls.minPolarAngle, controls.maxPolarAngle);
  orbit.radius = THREE.MathUtils.clamp(orbit.radius, controls.minDistance, controls.maxDistance);
  camera.position.setFromSpherical(orbit).add(controls.target);
  invalidate();
}

function readModel(gltf) {
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  assetBounds = new THREE.Box3().setFromObject(model);
  if (assetBounds.isEmpty()) throw new Error('The GLB contains no bounded geometry.');
  const djFeatureBounds = new THREE.Box3();
  model.traverse((node) => {
    const indices = gltf.parser.associations.get(node);
    const originalName = gltf.parser.json.nodes?.[indices?.nodes]?.name ?? node.name;
    const [zone, part = ''] = originalName.split(/\s*(?:__|\u2022|\/)\s*/, 2);
    if (zone.toLowerCase() === 'upper' || /Mezzanine landing|Upper booth|Seasonal mezzanine|Seasonal booth/i.test(part)) layerNodes.upper.push(node);
    if (zone.toLowerCase() === 'fixtures') layerNodes.fixtures.push(node);
    if (/^DJ(?:\s|_|$)/i.test(part)) djFeatureBounds.expandByObject(node);
    if (!node.isMesh) return;
    const meshMaterials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of meshMaterials) {
      if (material?.map) material.map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    }
  });
  if (!djFeatureBounds.isEmpty()) {
    djFeatureBounds.expandByScalar(.35);
    djBounds = djFeatureBounds;
  }
  scene.add(model);
  addShadow(assetBounds);
}

async function start() {
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (error) {
    showError('3D graphics unavailable', 'Open this review in a browser with WebGL2 and hardware acceleration enabled.');
    console.error(error);
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Pretty Please KC model');
  canvas.setAttribute('aria-describedby', 'keyboard-hint');
  canvas.addEventListener('keydown', handleKeyboard);
  canvas.addEventListener('webglcontextlost', () => {
    contextAvailable = false;
    showError('3D graphics interrupted', 'The browser lost its connection to the graphics device.');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextAvailable = true;
    if (assetBounds) status.hidden = true;
    invalidate();
  });
  viewport.append(canvas);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = .10;
  controls.minDistance = 1.35;
  controls.maxDistance = 165;
  controls.minPolarAngle = .035;
  controls.maxPolarAngle = 1.53;
  controls.rotateSpeed = .68;
  controls.zoomSpeed = .85;
  controls.enableZoom = true;
  controls.addEventListener('change', invalidate);
  controls.addEventListener('start', () => {
    transition = undefined;
    atPreset = false;
  });
  new ResizeObserver(resize).observe(viewport);
  resize();

  const draco = new DRACOLoader();
  draco.setDecoderPath('./vendor/examples/jsm/libs/draco/gltf/');
  draco.setWorkerLimit(2);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  try {
    const gltf = await loader.loadAsync('./Pretty-Please-KC.glb', (event) => {
      if (event.lengthComputable) {
        progress.max = event.total;
        progress.value = event.loaded;
      }
      if (event.lengthComputable && event.loaded >= event.total) {
        progress.removeAttribute('value');
        statusTitle.textContent = 'Preparing the 3D venue';
      }
    });
    readModel(gltf);
    applyLayers();
    setView(activeView, false);
    status.hidden = true;
    requestAnimationFrame(() => {
      document.documentElement.dataset.viewerReady = 'true';
    });
  } catch (error) {
    showError('Could not open the venue', 'Serve this folder locally and check that Pretty-Please-KC.glb sits beside index.html.');
    console.error(error);
  } finally {
    draco.dispose();
  }
}

for (const button of viewButtons) {
  button.addEventListener('click', () => {
    const key = button.dataset.view;
    if (activeView === 'dj' && key !== 'dj' && autoHidden) {autoHidden = false; layerState.fixtures = true;applyLayers();}
    if (key === 'upper' && !layerState.upper) {
      layerState.upper = true;
      applyLayers();
    }
    setView(key);
  });
}
for (const button of layerButtons) {
  button.addEventListener('click', () => {
    const key = button.dataset.layer;
    if (key === 'fixtures') autoHidden = false; layerState[key] = !layerState[key];
    applyLayers();
  });
}
retry.addEventListener('click', () => location.reload());
if (document.fullscreenEnabled) {
  fullscreen.hidden = false;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      console.warn('Full screen is unavailable.', error);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const label = document.fullscreenElement ? 'Exit full screen' : 'Enter full screen';
    fullscreen.title = label;
    fullscreen.setAttribute('aria-label', label);
  });
}
updateUi();
start();


