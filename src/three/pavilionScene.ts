import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CameraPreset, EventPhoto, LightingMood } from '../types/events';
import {
  createBrushedRoughnessTexture,
  createContactShadowTexture,
  createDarkPlinthLogoTexture,
  createFallbackFrameTexture,
  createLumiereBrandCrestTexture,
  createLumiereSkyBackdropTexture,
  createMarbleFloorTexture,
} from './proceduralTextures';

export interface PavilionController {
  setCameraPreset: (preset: CameraPreset) => void;
  setLightingMood: (mood: LightingMood) => void;
  setAutoRotate: (enabled: boolean) => void;
  zoomBy: (factor: number) => void;
  nudgeAzimuth: (radians: number) => void;
  syncPhotos: (photos: EventPhoto[]) => void;
  focusPhotoById: (photoId: string) => void;
  dispose: () => void;
}

interface PavilionCallbacks {
  onSelectPhoto: (photo: EventPhoto | null) => void;
  onContextLostChange?: (lost: boolean) => void;
}

interface FrameSlot {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  photoMesh: THREE.Mesh;
  brassTrimMat: THREE.MeshPhysicalMaterial;
  photoMat: THREE.MeshStandardMaterial;
  photo: EventPhoto | null;
  focusCameraPos: THREE.Vector3;
  focusTargetPos: THREE.Vector3;
  currentHover: number;
}

interface MoodPalette {
  bg: number;
  groundColor: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  candleIntensity: number;
}

const MOOD_PALETTES: Record<LightingMood, MoodPalette> = {
  candlelight: {
    bg: 0xe6e6e6,
    groundColor: 0xdadada,
    fogDensity: 0.013,
    keyColor: 0xffffff,
    keyIntensity: 2.05,
    hemiSky: 0xffffff,
    hemiGround: 0xbcbcbc,
    hemiIntensity: 1.05,
    rimColor: 0xffffff,
    rimIntensity: 1.35,
    candleIntensity: 2.2,
  },
  champagne: {
    bg: 0xd0d0d0,
    groundColor: 0xbdbdbd,
    fogDensity: 0.015,
    keyColor: 0xf4f4f4,
    keyIntensity: 2.15,
    hemiSky: 0xe8e8e8,
    hemiGround: 0x9c9c9c,
    hemiIntensity: 0.98,
    rimColor: 0xffffff,
    rimIntensity: 1.45,
    candleIntensity: 2.2,
  },
  midnight: {
    bg: 0x020204,
    groundColor: 0x020204,
    fogDensity: 0.025,
    keyColor: 0xf4f6ff,
    keyIntensity: 1.55,
    hemiSky: 0x454858,
    hemiGround: 0x050508,
    hemiIntensity: 0.58,
    rimColor: 0xffffff,
    rimIntensity: 1.85,
    candleIntensity: 3.6,
  },
};

const CAMERA_PRESETS: Record<
  CameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  overview: { position: [0, 3.25, 11.1], target: [0, 2.05, -0.4] },
  cake: { position: [2.1, 2.55, 3.3], target: [0, 1.9, 0] },
  rotunda: { position: [0, 3.15, 8.8], target: [0, 1.75, -1.6] },
  chandelier: { position: [4.2, 2.1, 4.9], target: [0, 5.1, 0] },
};

function createCurvedPanelGeometry(
  arcWidth: number,
  height: number,
  radius: number,
  widthSegments = 36,
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(arcWidth, height, widthSegments, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const angle = x / radius;
    pos.setX(i, Math.sin(angle) * radius);
    pos.setZ(i, -Math.cos(angle) * radius);
  }
  geo.computeVertexNormals();
  return geo;
}

// Reusable math scratch objects (zero per-frame GC)
const _dummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _colorScratch = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createPavilionScene(
  container: HTMLElement,
  initialPhotos: EventPhoto[],
  callbacks: PavilionCallbacks,
): PavilionController {
  let isDisposed = false;
  let cameraTransitionActive = false;
  let targetMood: MoodPalette = MOOD_PALETTES.midnight;

  const isSoftwareGl = detectSoftwareWebGL();
  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 320);

  const scene = new THREE.Scene();
  const initialMood = MOOD_PALETTES.midnight;
  scene.fog = new THREE.FogExp2(initialMood.bg, initialMood.fogDensity);

  const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
  camera.position.set(...CAMERA_PRESETS.overview.position);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Lumière Twinkle logo-inspired equirectangular sky textures
  const skyTextures: Record<LightingMood, THREE.CanvasTexture> = {
    candlelight: createLumiereSkyBackdropTexture('pearl', maxAniso),
    champagne: createLumiereSkyBackdropTexture('champagne', maxAniso),
    midnight: createLumiereSkyBackdropTexture('midnight', maxAniso),
  };
  scene.background = skyTextures.midnight;

  // Studio PBR reflection environment on every device
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  pmremGenerator.dispose();

  // OrbitControls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 2.6;
  controls.maxDistance = 16.5;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  controls.target.set(...CAMERA_PRESETS.overview.target);
  controls.autoRotate = !isSoftwareGl;
  controls.autoRotateSpeed = 0.45;
  controls.update();

  // Track active disposables
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Shared Textures & Materials
  const floorTex = trackTex(createMarbleFloorTexture(maxAniso));
  const shadowTex = trackTex(createContactShadowTexture());
  const brushedTex = trackTex(createBrushedRoughnessTexture(maxAniso));
  trackTex(skyTextures.candlelight);
  trackTex(skyTextures.champagne);
  trackTex(skyTextures.midnight);

  const brassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcdcdc,
      metalness: 0.92,
      roughness: 0.18,
      roughnessMap: brushedTex,
      anisotropy: 0.75,
      clearcoat: 0.3,
    }),
  );

  const darkWalnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.4,
      metalness: 0.15,
    }),
  );

  const travertineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1c22,
      roughness: 0.5,
      metalness: 0.08,
    }),
  );

  const frostingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.0,
      sheen: 0.45,
      sheenColor: new THREE.Color(0xffffff),
      clearcoat: 0.2,
    }),
  );

  const crystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xc48b22),
      emissiveIntensity: 0.44,
      metalness: 0.8,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 1.0,
    }),
  );

  // Lighting Rig (3-point + centerpiece candle point)
  const hemiLight = new THREE.HemisphereLight(
    initialMood.hemiSky,
    initialMood.hemiGround,
    initialMood.hemiIntensity,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    initialMood.keyColor,
    initialMood.keyIntensity,
  );
  keyLight.position.set(6, 11, 7);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 30;
  const d = 8.5;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(
    initialMood.rimColor,
    initialMood.rimIntensity,
  );
  rimLight.position.set(-6, 7, -8);
  scene.add(rimLight);

  const candleLight = new THREE.PointLight(
    0xffffff,
    initialMood.candleIntensity,
    11,
    1.8,
  );
  candleLight.position.set(0, 3.15, 0);
  scene.add(candleLight);

  // 1. Ground Stage & Marble Floor
  const floorGroup = new THREE.Group();
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialMood.groundColor,
      roughness: 0.85,
      metalness: 0.04,
    }),
  );
  const outerGround = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(36, 64)),
    outerGroundMat,
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = true;
  floorGroup.add(outerGround);

  const stageDisk = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(7.2, 7.5, 0.08, 64)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.28,
        metalness: 0.14,
      }),
    ),
  );
  stageDisk.position.y = -0.04;
  stageDisk.receiveShadow = true;
  floorGroup.add(stageDisk);

  const stageRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(7.22, 0.045, 16, 96)),
    brassMat,
  );
  stageRim.rotation.x = Math.PI / 2;
  stageRim.position.y = 0.01;
  floorGroup.add(stageRim);

  // Contact shadow under centerpiece
  const centerContactShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.4, 3.4)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
    ),
  );
  centerContactShadow.rotation.x = -Math.PI / 2;
  centerContactShadow.position.y = 0.02;
  floorGroup.add(centerContactShadow);

  scene.add(floorGroup);

  // 1B. Curved Lumière Twinkle Events Logo & Brand Text Backdrop Arch
  const backdropGroup = new THREE.Group();
  const backdropWallRadius = 6.38;
  const backdropWallWidth = 7.4;
  const backdropWallHeight = 5.45;

  const backdropWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x07070a,
      roughness: 0.56,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );
  const backdropWallMesh = new THREE.Mesh(
    trackGeo(
      createCurvedPanelGeometry(
        backdropWallWidth,
        backdropWallHeight,
        backdropWallRadius,
        40,
      ),
    ),
    backdropWallMat,
  );
  backdropWallMesh.position.y = backdropWallHeight / 2;
  backdropWallMesh.receiveShadow = true;
  backdropGroup.add(backdropWallMesh);

  // Brass pilasters flanking left & right edges of the curved wall
  const edgeAngle = backdropWallWidth / 2 / backdropWallRadius;
  [-edgeAngle, edgeAngle].forEach((ang) => {
    const px = Math.sin(ang) * backdropWallRadius;
    const pz = -Math.cos(ang) * backdropWallRadius;
    const pilaster = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.085, 0.1, backdropWallHeight, 20)),
      brassMat,
    );
    pilaster.position.set(px, backdropWallHeight / 2, pz);
    pilaster.castShadow = true;
    backdropGroup.add(pilaster);
  });

  // Curved brushed-brass cornice & base molding rails
  [0.08, backdropWallHeight - 0.04].forEach((ry) => {
    const rail = new THREE.Mesh(
      trackGeo(
        createCurvedPanelGeometry(
          backdropWallWidth + 0.12,
          0.11,
          backdropWallRadius - 0.04,
          40,
        ),
      ),
      brassMat,
    );
    rail.position.y = ry;
    backdropGroup.add(rail);
  });

  // Illuminated Lumière Twinkle Events Logo & Text Crest Panel
  const brandCrestTex = trackTex(
    createLumiereBrandCrestTexture(maxAniso, () => {
      requestRender();
    }),
  );
  const brandCrestMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: brandCrestTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: brandCrestTex,
      emissiveIntensity: 0.78,
      roughness: 0.34,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const crestRadius = 6.29;
  const crestWidth = 4.6;
  const crestHeight = 2.3;
  const brandCrestMesh = new THREE.Mesh(
    trackGeo(createCurvedPanelGeometry(crestWidth, crestHeight, crestRadius, 36)),
    brandCrestMat,
  );
  brandCrestMesh.position.y = 3.92;
  backdropGroup.add(brandCrestMesh);

  // Brass crest top & bottom trim bars framing the logo plaque
  [3.92 - crestHeight / 2 - 0.03, 3.92 + crestHeight / 2 + 0.03].forEach((ty) => {
    const trimBar = new THREE.Mesh(
      trackGeo(
        createCurvedPanelGeometry(crestWidth + 0.14, 0.055, crestRadius - 0.02, 36),
      ),
      brassMat,
    );
    trimBar.position.y = ty;
    backdropGroup.add(trimBar);
  });

  scene.add(backdropGroup);

  // 2. Composite Hero Centerpiece: Fluted Plinth + 3-Tier Cake + Taper Candles + Floral Arch
  const centerpieceGroup = new THREE.Group();

  // Fluted Lathe Pedestal (bottom at y = 0)
  const plinthPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.86, 0),
    new THREE.Vector2(0.84, 0.1),
    new THREE.Vector2(0.62, 0.16),
    new THREE.Vector2(0.56, 0.92),
    new THREE.Vector2(0.76, 1.02),
    new THREE.Vector2(0.8, 1.12),
    new THREE.Vector2(0, 1.12),
  ];
  const plinthMesh = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(plinthPoints, 32)),
    travertineMat,
  );
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  centerpieceGroup.add(plinthMesh);

  // Brass pedestal accent rings
  const plinthLowerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.62, 0.02, 12, 48)),
    brassMat,
  );
  plinthLowerRing.rotation.x = Math.PI / 2;
  plinthLowerRing.position.y = 0.17;
  centerpieceGroup.add(plinthLowerRing);

  const plinthUpperRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.8, 0.022, 12, 48)),
    brassMat,
  );
  plinthUpperRing.rotation.x = Math.PI / 2;
  plinthUpperRing.position.y = 1.12;
  centerpieceGroup.add(plinthUpperRing);

  // Dark Crest Medallion displaying the Lumière Twinkle Logo on front of Cake Table
  const plinthLogoTex = trackTex(
    createDarkPlinthLogoTexture(maxAniso, () => {
      requestRender();
    }),
  );
  const crestRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.24, 0.016, 12, 48)),
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe5b869,
        metalness: 0.88,
        roughness: 0.2,
        clearcoat: 0.35,
      }),
    ),
  );
  crestRim.position.set(0, 0.56, 0.6);
  centerpieceGroup.add(crestRim);

  const crestMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plinthLogoTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: plinthLogoTex,
      emissiveIntensity: 0.68,
      roughness: 0.35,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const crestFace = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.23, 48)),
    crestMat,
  );
  crestFace.position.set(0, 0.56, 0.605);
  centerpieceGroup.add(crestFace);

  // Premier Brushed Gold Cake Trim Material
  const cakeGoldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xebbd58,
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 0.45,
      clearcoatRoughness: 0.1,
    }),
  );

  // Luxury Black & Gold Cake Stand Plate
  const cakeStand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.64, 0.05, 48)),
    cakeGoldMat,
  );
  cakeStand.position.y = 1.15;
  cakeStand.castShadow = true;
  centerpieceGroup.add(cakeStand);

  const cakeStandInset = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.014, 48)),
    darkWalnutMat,
  );
  cakeStandInset.position.y = 1.178;
  centerpieceGroup.add(cakeStandInset);

  // Premier Three-Tier Black & Gold Couture Birthday Cake
  const blackVelvetCakeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x131319,
      roughness: 0.3,
      metalness: 0.08,
      sheen: 0.72,
      sheenColor: new THREE.Color(0x463d52),
      clearcoat: 0.38,
      clearcoatRoughness: 0.18,
    }),
  );
  const goldCoutureCakeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6b54c,
      roughness: 0.2,
      metalness: 0.86,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
    }),
  );
  const tierMaterials = [
    blackVelvetCakeMat, // Tier 1: Deep Obsidian Velvet Black
    goldCoutureCakeMat, // Tier 2: Brushed Metallic Gold Leaf
    blackVelvetCakeMat, // Tier 3: Deep Obsidian Velvet Black Crown
  ];

  const tiers = [
    { r: 0.56, h: 0.36, y: 1.365 },
    { r: 0.42, h: 0.32, y: 1.705 },
    { r: 0.28, h: 0.28, y: 2.005 },
  ];

  // Beaded Gold Pearl Borders around each tier base
  const pearlGeo = trackGeo(new THREE.SphereGeometry(0.018, 10, 10));
  const totalPearls = 36 + 28 + 20;
  const pearlInst = new THREE.InstancedMesh(pearlGeo, cakeGoldMat, totalPearls);
  let pearlIdx = 0;

  tiers.forEach((t, idx) => {
    const tierMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(t.r, t.r * 1.015, t.h, 48)),
      tierMaterials[idx] || frostingMat,
    );
    tierMesh.position.y = t.y;
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    centerpieceGroup.add(tierMesh);

    // Metallic gold trim band at base & top crown edge of each tier
    const collar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(t.r + 0.008, 0.015, 10, 48)),
      cakeGoldMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = t.y - t.h / 2 + 0.014;
    centerpieceGroup.add(collar);

    const upperRim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(t.r + 0.004, 0.009, 10, 48)),
      cakeGoldMat,
    );
    upperRim.rotation.x = Math.PI / 2;
    upperRim.position.y = t.y + t.h / 2 - 0.008;
    centerpieceGroup.add(upperRim);

    const ringPearls = idx === 0 ? 36 : idx === 1 ? 28 : 20;
    for (let p = 0; p < ringPearls; p++) {
      const a = (p / ringPearls) * Math.PI * 2;
      _dummy.position.set(
        Math.cos(a) * (t.r + 0.015),
        t.y - t.h / 2 + 0.02,
        Math.sin(a) * (t.r + 0.015),
      );
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      pearlInst.setMatrixAt(pearlIdx++, _dummy.matrix);
    }
  });
  pearlInst.instanceMatrix.needsUpdate = true;
  pearlInst.computeBoundingSphere();
  centerpieceGroup.add(pearlInst);

  // Premier Gold & Obsidian Leaf / Petal Cascade Accents around cake tiers
  const petalGeo = trackGeo(new THREE.SphereGeometry(0.03, 10, 10));
  petalGeo.scale(1, 0.45, 1.45);
  const petalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.55,
      clearcoat: 0.75,
    }),
  );
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, 18);
  const petalPalette = [0xf5c85c, 0x181820, 0xe2ab40, 0xffe291];
  for (let i = 0; i < 18; i++) {
    const tier = tiers[i % 3];
    const angle = (i / 18) * Math.PI * 2 * 2.2;
    const radius = tier.r + 0.012;
    _dummy.position.set(
      Math.cos(angle) * radius,
      tier.y + ((i % 5) - 2) * 0.038,
      Math.sin(angle) * radius,
    );
    _dummy.rotation.set(0.2, -angle, 0.3);
    _dummy.scale.setScalar(0.85 + (i % 3) * 0.16);
    _dummy.updateMatrix();
    petalInst.setMatrixAt(i, _dummy.matrix);
    _colorScratch.setHex(petalPalette[i % petalPalette.length]);
    petalInst.setColorAt(i, _colorScratch);
  }
  petalInst.instanceMatrix.needsUpdate = true;
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;
  petalInst.computeBoundingSphere();
  centerpieceGroup.add(petalInst);

  // 7 Premier Black & Gold Taper Candles + Warm Golden Flame Tips
  const flameMeshes: THREE.Mesh[] = [];
  const candleMats = [
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xefc058,
        roughness: 0.22,
        metalness: 0.78,
        clearcoat: 0.45,
      }),
    ),
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x16161d,
        roughness: 0.28,
        metalness: 0.14,
        clearcoat: 0.6,
      }),
    ),
  ];
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd26a,
    }),
  );
  const flameProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.022, 0.025),
    new THREE.Vector2(0.014, 0.065),
    new THREE.Vector2(0, 0.095),
  ];
  const flameGeo = trackGeo(new THREE.LatheGeometry(flameProfile, 12));

  for (let i = 0; i < 7; i++) {
    const isCenter = i === 0;
    const angle = (i / 6) * Math.PI * 2;
    const r = isCenter ? 0 : 0.16;
    const candleH = isCenter ? 0.34 : 0.26 + (i % 2) * 0.04;
    const cx = Math.cos(angle) * r;
    const cz = Math.sin(angle) * r;

    const cup = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.022, 12)),
      cakeGoldMat,
    );
    cup.position.set(cx, 2.156, cz);
    centerpieceGroup.add(cup);

    const candleBody = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.014, 0.017, candleH, 12)),
      candleMats[isCenter ? 0 : i % 2],
    );
    candleBody.position.set(cx, 2.156 + candleH / 2, cz);
    centerpieceGroup.add(candleBody);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(cx, 2.156 + candleH + 0.01, cz);
    flame.userData.phase = i * 1.17;
    centerpieceGroup.add(flame);
    flameMeshes.push(flame);
  }

  // Celebration Balloon Garland Arch Curve Behind Cake (no exposed black pipe)
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.75, 0.08, -0.75),
    new THREE.Vector3(-1.62, 1.6, -0.78),
    new THREE.Vector3(-0.88, 2.58, -0.82),
    new THREE.Vector3(0, 2.88, -0.85),
    new THREE.Vector3(0.88, 2.58, -0.82),
    new THREE.Vector3(1.62, 1.6, -0.78),
    new THREE.Vector3(1.75, 0.08, -0.75),
  ]);

  // Subtle gold floor anchors beneath the balloon garland columns
  [-1.75, 1.75].forEach((bx) => {
    const shoe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.09, 24)),
      cakeGoldMat,
    );
    shoe.position.set(bx, 0.045, -0.75);
    shoe.castShadow = true;
    centerpieceGroup.add(shoe);
  });

  // Full, Equal Black & Gold Balloons in a Symmetrical 3D Spiral Arch
  const balloonGeo = trackGeo(new THREE.SphereGeometry(0.115, 18, 14));
  balloonGeo.scale(1, 1.16, 1);
  const balloonMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.26,
      clearcoat: 0.96,
      clearcoatRoughness: 0.07,
      reflectivity: 0.98,
    }),
  );

  const BLACK_BALLOON = 0x16161d;
  const GOLD_BALLOON = 0xf0bc4e;
  const balloonPalette = [
    GOLD_BALLOON,
    BLACK_BALLOON,
    GOLD_BALLOON,
    BLACK_BALLOON,
  ];

  const ringsPerSide = 20;
  const balloonsPerRing = 4;
  const balloonCount = ringsPerSide * balloonsPerRing * 2; // 160 equal balloons
  const archBalloonInst = new THREE.InstancedMesh(
    balloonGeo,
    balloonMat,
    balloonCount,
  );
  archBalloonInst.castShadow = true;
  const bulbGeo = trackGeo(new THREE.SphereGeometry(0.026, 10, 10));
  const bulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe19c }));
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, 28);

  const curveTangent = new THREE.Vector3();
  const curveNormal = new THREE.Vector3();
  const curveBinormal = new THREE.Vector3();
  const frontAxis = new THREE.Vector3(0, 0, 1);
  const ringRadius = 0.105;

  let instIdx = 0;
  for (let r = 0; r < ringsPerSide; r++) {
    const tLeft = 0.015 + (r / (ringsPerSide - 1)) * 0.478;
    const tRight = 1 - tLeft;
    const spiralTwist = r * 0.42;

    // Left-side spiral ring
    const ptL = archCurve.getPoint(tLeft);
    archCurve.getTangent(tLeft, curveTangent).normalize();
    curveNormal.crossVectors(frontAxis, curveTangent).normalize();
    curveBinormal.crossVectors(curveTangent, curveNormal).normalize();

    for (let k = 0; k < balloonsPerRing; k++) {
      const theta = spiralTwist + k * (Math.PI / 2);
      const nx = Math.cos(theta) * ringRadius;
      const bx = Math.sin(theta) * ringRadius;
      _dummy.position.set(
        ptL.x + curveNormal.x * nx + curveBinormal.x * bx,
        ptL.y + curveNormal.y * nx + curveBinormal.y * bx,
        ptL.z + curveNormal.z * nx + curveBinormal.z * bx,
      );
      _dummy.rotation.set(0, theta, 0);
      _dummy.scale.setScalar(1.18);
      _dummy.updateMatrix();
      archBalloonInst.setMatrixAt(instIdx, _dummy.matrix);
      _colorScratch.setHex(k % 2 === 0 ? BLACK_BALLOON : GOLD_BALLOON);
      archBalloonInst.setColorAt(instIdx, _colorScratch);
      instIdx++;
    }

    // Mirrored right-side spiral ring (equal size, height & spiral symmetry)
    const ptR = archCurve.getPoint(tRight);
    archCurve.getTangent(tRight, curveTangent).normalize();
    curveNormal.crossVectors(frontAxis, curveTangent).normalize();
    curveBinormal.crossVectors(curveTangent, curveNormal).normalize();

    for (let k = 0; k < balloonsPerRing; k++) {
      const theta = -spiralTwist - k * (Math.PI / 2);
      const nx = Math.cos(theta) * ringRadius;
      const bx = Math.sin(theta) * ringRadius;
      _dummy.position.set(
        ptR.x + curveNormal.x * nx + curveBinormal.x * bx,
        ptR.y + curveNormal.y * nx + curveBinormal.y * bx,
        ptR.z + curveNormal.z * nx + curveBinormal.z * bx,
      );
      _dummy.rotation.set(0, theta, 0);
      _dummy.scale.setScalar(1.18);
      _dummy.updateMatrix();
      archBalloonInst.setMatrixAt(instIdx, _dummy.matrix);
      _colorScratch.setHex(k % 2 === 0 ? BLACK_BALLOON : GOLD_BALLOON);
      archBalloonInst.setColorAt(instIdx, _colorScratch);
      instIdx++;
    }
  }
  archBalloonInst.instanceMatrix.needsUpdate = true;
  if (archBalloonInst.instanceColor) archBalloonInst.instanceColor.needsUpdate = true;
  archBalloonInst.computeBoundingSphere();
  centerpieceGroup.add(archBalloonInst);

  for (let i = 0; i < 28; i++) {
    const t = 0.04 + (i / 27) * 0.92;
    const pt = archCurve.getPoint(t);
    _dummy.position.set(pt.x, pt.y - 0.02, pt.z + 0.23);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    bulbInst.setMatrixAt(i, _dummy.matrix);
  }
  bulbInst.instanceMatrix.needsUpdate = true;
  bulbInst.computeBoundingSphere();
  centerpieceGroup.add(bulbInst);

  // Two Equal Symmetrical Black & Gold Balloon Bouquets Flanking the Stage
  const bouquetGroups: THREE.Group[] = [];
  const bouquetConfigs = [
    { x: -2.35, z: -0.55, dir: 1 },
    { x: 2.35, z: -0.55, dir: -1 },
  ];
  const bouquetOffsets: [number, number, number, number][] = [
    [0, 2.32, 0, 1.28],
    [-0.25, 2.02, 0.12, 1.28],
    [0.25, 2.02, 0.12, 1.28],
    [-0.18, 1.74, -0.14, 1.28],
    [0.18, 1.74, -0.14, 1.28],
  ];
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe5b869,
      metalness: 0.72,
      roughness: 0.25,
    }),
  );

  bouquetConfigs.forEach((cfg) => {
    const standGroup = new THREE.Group();
    standGroup.position.set(cfg.x, 0, cfg.z);

    // Weighted gold balloon anchor base on floor
    const weight = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.09, 20)),
      cakeGoldMat,
    );
    weight.position.y = 0.045;
    weight.castShadow = true;
    standGroup.add(weight);

    const floatCluster = new THREE.Group();
    floatCluster.userData.dir = cfg.dir;

    bouquetOffsets.forEach(([ox, oy, oz, scale], k) => {
      const hex = balloonPalette[k % balloonPalette.length];
      const isGold = hex === GOLD_BALLOON;
      const bMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: isGold ? 0.16 : 0.14,
          metalness: isGold ? 0.65 : 0.12,
          clearcoat: 0.96,
          clearcoatRoughness: 0.06,
          reflectivity: 0.98,
        }),
      );
      const bMesh = new THREE.Mesh(balloonGeo, bMat);
      bMesh.position.set(ox, oy, oz);
      bMesh.scale.setScalar(scale);
      bMesh.castShadow = true;
      floatCluster.add(bMesh);

      // Ribbon connecting balloon down to anchor base
      const endVec = new THREE.Vector3(ox, oy - 0.11 * scale, oz);
      const startVec = new THREE.Vector3(0, 0.09, 0);
      const len = startVec.distanceTo(endVec);
      const ribbon = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.004, 0.004, len, 6)),
        ribbonMat,
      );
      ribbon.position.copy(startVec).add(endVec).multiplyScalar(0.5);
      ribbon.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        endVec.clone().sub(startVec).normalize(),
      );
      floatCluster.add(ribbon);
    });

    standGroup.add(floatCluster);
    bouquetGroups.push(floatCluster);
    centerpieceGroup.add(standGroup);
  });

  scene.add(centerpieceGroup);

  // 3. Suspended Twinkle Chandelier Overhead
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(0, 5.42, 0);

  const ringRadii = [2.2, 1.45, 0.75];
  const ringOffsets = [0, -0.35, -0.68];
  ringRadii.forEach((r, idx) => {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(r, 0.025, 12, 72)),
      brassMat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ringOffsets[idx];
    chandelierGroup.add(ring);

    const dropCount = Math.round(r * 10);
    const dropGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 0));
    dropGeo.scale(0.72, 1.75, 0.72);
    const dropInst = new THREE.InstancedMesh(dropGeo, crystalMat, dropCount);
    const goldDiamondShades = [0xffe28a, 0xffc94b, 0xf2be54];
    for (let j = 0; j < dropCount; j++) {
      const a = (j / dropCount) * Math.PI * 2;
      _dummy.position.set(
        Math.cos(a) * r,
        ringOffsets[idx] - 0.15 - (j % 2) * 0.06,
        Math.sin(a) * r,
      );
      _dummy.rotation.set(0, a, 0);
      _dummy.scale.setScalar(0.88 + (j % 3) * 0.16);
      _dummy.updateMatrix();
      dropInst.setMatrixAt(j, _dummy.matrix);
      _colorScratch.setHex(goldDiamondShades[j % goldDiamondShades.length]);
      dropInst.setColorAt(j, _colorScratch);
    }
    dropInst.instanceMatrix.needsUpdate = true;
    if (dropInst.instanceColor) dropInst.instanceColor.needsUpdate = true;
    dropInst.computeBoundingSphere();
    chandelierGroup.add(dropInst);
  });

  // Suspension cables
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 3.2, 8)),
      brassMat,
    );
    rod.position.set(Math.cos(a) * 2.2, 1.6, Math.sin(a) * 2.2);
    chandelierGroup.add(rod);
  }
  scene.add(chandelierGroup);

  // 4. Curved 3D Photo Exhibition Rotunda (up to 7 interactive gallery frames)
  const MAX_FRAMES = 7;
  const frameSlots: FrameSlot[] = [];
  const clickableTargets: THREE.Mesh[] = [];
  const rotundaRadius = 4.65;
  const frameBaseAngles = [-1.58, -1.06, -0.53, 0, 0.53, 1.06, 1.58];

  const textureLoader = new THREE.TextureLoader();

  for (let i = 0; i < MAX_FRAMES; i++) {
    const angle = frameBaseAngles[i];
    const x = Math.sin(angle) * rotundaRadius;
    const z = -Math.cos(angle) * rotundaRadius;

    const frameGroup = new THREE.Group();
    frameGroup.position.set(x, 0, z);
    frameGroup.lookAt(0, 0, 0);

    // Weighted brass easel base (bottom-center grounded at y=0)
    const easelBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.15, 0.07, 0.42)),
      darkWalnutMat,
    );
    easelBase.position.y = 0.035;
    easelBase.castShadow = true;
    easelBase.receiveShadow = true;
    frameGroup.add(easelBase);

    // Two vertical brass stanchions
    [-0.58, 0.58].forEach((sx) => {
      const post = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 1.95, 12)),
        brassMat,
      );
      post.position.set(sx, 0.98, 0);
      post.castShadow = true;
      frameGroup.add(post);
    });

    // Outer walnut backing board
    const backBoard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.56, 1.2, 0.055)),
      darkWalnutMat,
    );
    backBoard.position.set(0, 1.56, 0);
    backBoard.castShadow = true;
    frameGroup.add(backBoard);

    // Brushed silver inner bevel trim
    const brassTrimMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd8d8d8,
        metalness: 0.9,
        roughness: 0.2,
        emissive: new THREE.Color(0x000000),
      }),
    );
    const frameRim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.62, 1.26, 0.035)),
      brassTrimMat,
    );
    frameRim.position.set(0, 1.56, -0.01);
    frameGroup.add(frameRim);

    // Warm ivory mat border
    const matBoard = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.44, 1.08)),
      travertineMat,
    );
    matBoard.position.set(0, 1.56, 0.032);
    frameGroup.add(matBoard);

    // Photo surface with polygonOffset to avoid Z-fighting
    const photoMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.42,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const photoMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.28, 0.96)),
      photoMat,
    );
    photoMesh.position.set(0, 1.56, 0.038);
    frameGroup.add(photoMesh);

    // Contact shadow under frame
    const frameShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.75, 0.8)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      ),
    );
    frameShadow.rotation.x = -Math.PI / 2;
    frameShadow.position.y = 0.022;
    frameGroup.add(frameShadow);

    // Dedicated raycasting hit proxy on layer 1
    const hitMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.65, 1.32, 0.18)),
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitMesh.position.set(0, 1.56, 0.02);
    hitMesh.layers.set(1);
    hitMesh.userData.slotIndex = i;
    frameGroup.add(hitMesh);
    clickableTargets.push(hitMesh);

    // Pre-compute ideal focus camera & look-at world positions
    const dirToCenter = new THREE.Vector3(-x, 0, -z).normalize();
    const focusCamPos = new THREE.Vector3(
      x + dirToCenter.x * 2.55,
      1.68,
      z + dirToCenter.z * 2.55,
    );
    const focusTgtPos = new THREE.Vector3(x, 1.56, z);

    scene.add(frameGroup);
    frameSlots.push({
      group: frameGroup,
      hitMesh,
      photoMesh,
      brassTrimMat,
      photoMat,
      photo: null,
      focusCameraPos: focusCamPos,
      focusTargetPos: focusTgtPos,
      currentHover: 0,
    });
  }

  // 5. Constellation of Monochrome Twinkle Starlight Motes (InstancedMesh)
  const MOTE_COUNT = 140;
  const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.03, 0));
  const moteMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf7cf6e,
      transparent: true,
      opacity: 0.86,
    }),
  );
  const moteInst = new THREE.InstancedMesh(moteGeo, moteMat, MOTE_COUNT);
  moteInst.frustumCulled = false;

  const moteSeeds = new Float32Array(MOTE_COUNT * 4);
  for (let i = 0; i < MOTE_COUNT; i++) {
    const r = 1.6 + ((i * 73) % 100) * 0.068;
    const a = i * 2.39996; // Golden angle distribution
    moteSeeds[i * 4 + 0] = Math.cos(a) * r;
    moteSeeds[i * 4 + 1] = 0.4 + ((i * 37) % 100) * 0.055;
    moteSeeds[i * 4 + 2] = Math.sin(a) * r;
    moteSeeds[i * 4 + 3] = 0.5 + (i % 7) * 0.25;
  }
  scene.add(moteInst);

  // Texture Cache for user photos & curated images
  const loadedPhotoTextures = new Map<string, THREE.Texture>();

  function applyTextureToSlot(slot: FrameSlot, photo: EventPhoto | null) {
    slot.photo = photo;
    slot.group.visible = Boolean(photo);
    slot.hitMesh.visible = Boolean(photo);
    if (!photo) return;

    const cached = loadedPhotoTextures.get(photo.src);
    if (cached) {
      slot.photoMat.map = cached;
      slot.photoMat.needsUpdate = true;
      requestRender();
      return;
    }

    // Immediate crisp fallback while loading
    const fallback = trackTex(createFallbackFrameTexture(photo.title, maxAniso));
    slot.photoMat.map = fallback;
    slot.photoMat.needsUpdate = true;

    textureLoader.load(
      photo.src,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        trackTex(tex);
        loadedPhotoTextures.set(photo.src, tex);
        if (slot.photo?.src === photo.src) {
          slot.photoMat.map = tex;
          slot.photoMat.needsUpdate = true;
          requestRender();
        }
      },
      undefined,
      () => {
        // Keep fallback texture cleanly if image fails
      },
    );
  }

  function syncPhotos(photos: EventPhoto[]) {
    for (let i = 0; i < MAX_FRAMES; i++) {
      const photo =
        photos.length > 0 ? (photos[i] ?? photos[i % photos.length]) : null;
      applyTextureToSlot(frameSlots[i], photo);
    }
    requestRender();
  }

  syncPhotos(initialPhotos);

  // Camera & Mood Transition Targets
  const desiredCameraPos = new THREE.Vector3().copy(camera.position);
  const desiredTargetPos = new THREE.Vector3().copy(controls.target);

  const cancelCameraTransition = () => {
    cameraTransitionActive = false;
  };
  controls.addEventListener('start', cancelCameraTransition);

  // Raycasting on layer 1
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointerNdc = new THREE.Vector2();
  let hoveredSlotIdx: number | null = null;
  let lastMoveTs = 0;
  let pointerDownPos = { x: 0, y: 0 };

  const updatePointerNdc = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  };

  const onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - lastMoveTs < 50) return;
    lastMoveTs = now;

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    const activeTargets = clickableTargets.filter((m) => m.visible);
    const hits = raycaster.intersectObjects(activeTargets, false);
    if (hits.length > 0) {
      hoveredSlotIdx = hits[0].object.userData.slotIndex as number;
      renderer.domElement.style.cursor = 'pointer';
    } else {
      hoveredSlotIdx = null;
      renderer.domElement.style.cursor = 'grab';
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    if (hoveredSlotIdx === null) {
      renderer.domElement.style.cursor = 'grabbing';
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    renderer.domElement.style.cursor = hoveredSlotIdx !== null ? 'pointer' : 'grab';
    const dist = Math.hypot(
      e.clientX - pointerDownPos.x,
      e.clientY - pointerDownPos.y,
    );
    if (dist > 6) return; // Was an orbit drag, not a click

    updatePointerNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(pointerNdc, camera);
    const activeTargets = clickableTargets.filter((m) => m.visible);
    const hits = raycaster.intersectObjects(activeTargets, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.slotIndex as number;
      const slot = frameSlots[idx];
      if (slot && slot.photo) {
        desiredCameraPos.copy(slot.focusCameraPos);
        desiredTargetPos.copy(slot.focusTargetPos);
        cameraTransitionActive = true;
        controls.autoRotate = false;
        callbacks.onSelectPhoto(slot.photo);
      }
    }
  };

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  // Context Loss / Restore
  const onContextLost = (event: Event) => {
    event.preventDefault();
    callbacks.onContextLostChange?.(true);
  };
  const onContextRestored = () => {
    callbacks.onContextLostChange?.(false);
    requestRender();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  // Resize observer
  const handleResize = () => {
    if (isDisposed) return;
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 320);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    requestRender();
  };
  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);

  // Pre-warm shaders on GPU devices
  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Animation Loop with Software-WebGL afterDraw() Pacing
  let frameId = 0;
  const clock = new THREE.Clock();
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  function afterDraw(cb: () => void) {
    if (isDisposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (isDisposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function requestRender() {
    if (isDisposed) return;
    // Continuous loop already handles rendering
  }

  function tick() {
    if (isDisposed) return;
    const delta = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.getElapsedTime();

    // Smoothly damp camera transitions when preset/frame selected
    if (cameraTransitionActive) {
      const lambda = 4.8;
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        desiredCameraPos.x,
        lambda,
        delta,
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        desiredCameraPos.y,
        lambda,
        delta,
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        desiredCameraPos.z,
        lambda,
        delta,
      );
      controls.target.x = THREE.MathUtils.damp(
        controls.target.x,
        desiredTargetPos.x,
        lambda,
        delta,
      );
      controls.target.y = THREE.MathUtils.damp(
        controls.target.y,
        desiredTargetPos.y,
        lambda,
        delta,
      );
      controls.target.z = THREE.MathUtils.damp(
        controls.target.z,
        desiredTargetPos.z,
        lambda,
        delta,
      );
      if (
        camera.position.distanceToSquared(desiredCameraPos) < 0.002 &&
        controls.target.distanceToSquared(desiredTargetPos) < 0.002
      ) {
        cameraTransitionActive = false;
      }
    }

    // Smoothly damp lighting mood transitions
    const moodLambda = 3.2;
    _colorScratch.setHex(targetMood.bg);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_colorScratch, 1 - Math.exp(-moodLambda * delta));
      scene.fog.density = THREE.MathUtils.damp(
        scene.fog.density,
        targetMood.fogDensity,
        moodLambda,
        delta,
      );
    }
    _colorScratch.setHex(targetMood.groundColor);
    outerGroundMat.color.lerp(_colorScratch, 1 - Math.exp(-moodLambda * delta));

    _colorScratch.setHex(targetMood.keyColor);
    keyLight.color.lerp(_colorScratch, 1 - Math.exp(-moodLambda * delta));
    keyLight.intensity = THREE.MathUtils.damp(
      keyLight.intensity,
      targetMood.keyIntensity,
      moodLambda,
      delta,
    );

    _colorScratch.setHex(targetMood.hemiSky);
    hemiLight.color.lerp(_colorScratch, 1 - Math.exp(-moodLambda * delta));
    hemiLight.intensity = THREE.MathUtils.damp(
      hemiLight.intensity,
      targetMood.hemiIntensity,
      moodLambda,
      delta,
    );

    _colorScratch.setHex(targetMood.rimColor);
    rimLight.color.lerp(_colorScratch, 1 - Math.exp(-moodLambda * delta));
    rimLight.intensity = THREE.MathUtils.damp(
      rimLight.intensity,
      targetMood.rimIntensity,
      moodLambda,
      delta,
    );

    // Subtle candlelight flicker & chandelier gentle sway
    if (!prefersReducedMotion) {
      const flicker =
        Math.sin(elapsed * 7.5) * 0.14 + Math.cos(elapsed * 12.3) * 0.08;
      candleLight.intensity = targetMood.candleIntensity + flicker;

      for (let i = 0; i < flameMeshes.length; i++) {
        const f = flameMeshes[i];
        const phase = f.userData.phase as number;
        const s = 1 + Math.sin(elapsed * 8.5 + phase) * 0.12;
        f.scale.set(1, s, 1);
        f.rotation.z = Math.sin(elapsed * 5.2 + phase) * 0.08;
      }

      chandelierGroup.rotation.y = elapsed * 0.06;

      for (let i = 0; i < bouquetGroups.length; i++) {
        const bg = bouquetGroups[i];
        const dir = (bg.userData.dir as number) || 1;
        bg.rotation.z = dir * Math.sin(elapsed * 0.9) * 0.035;
        bg.rotation.x = Math.cos(elapsed * 0.75) * 0.025;
        bg.position.y = Math.sin(elapsed * 1.15) * 0.035;
      }

      // Floating twinkle starlight motes (Zero-GC matrix update)
      for (let i = 0; i < MOTE_COUNT; i++) {
        const bx = moteSeeds[i * 4 + 0];
        const by = moteSeeds[i * 4 + 1];
        const bz = moteSeeds[i * 4 + 2];
        const speed = moteSeeds[i * 4 + 3];

        const floatY = ((by + elapsed * 0.16 * speed) % 5.6) + 0.3;
        const swayX = bx + Math.sin(elapsed * 0.7 * speed + i) * 0.14;
        const swayZ = bz + Math.cos(elapsed * 0.6 * speed + i) * 0.14;
        const twinkleScale =
          0.55 + Math.abs(Math.sin(elapsed * 2.1 * speed + i * 0.7)) * 0.75;

        _dummy.position.set(swayX, floatY, swayZ);
        _dummy.rotation.set(elapsed * 0.5, elapsed * 0.8 + i, 0);
        _dummy.scale.setScalar(twinkleScale);
        _dummy.updateMatrix();
        moteInst.setMatrixAt(i, _dummy.matrix);
      }
      moteInst.instanceMatrix.needsUpdate = true;
    }

    // Hover glow & gentle elevation on hovered 3D photo frame
    for (let i = 0; i < frameSlots.length; i++) {
      const slot = frameSlots[i];
      const targetHover = hoveredSlotIdx === i ? 1 : 0;
      slot.currentHover = THREE.MathUtils.damp(
        slot.currentHover,
        targetHover,
        10,
        delta,
      );
      slot.brassTrimMat.emissive.setRGB(
        0.32 * slot.currentHover,
        0.32 * slot.currentHover,
        0.32 * slot.currentHover,
      );
    }

    controls.update();
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  tick();

  return {
    setCameraPreset(preset: CameraPreset) {
      const p = CAMERA_PRESETS[preset];
      _targetPos.set(...p.position);
      _targetLook.set(...p.target);
      desiredCameraPos.copy(_targetPos);
      desiredTargetPos.copy(_targetLook);
      cameraTransitionActive = true;
    },
    setLightingMood(mood: LightingMood) {
      targetMood = MOOD_PALETTES[mood];
      scene.background = skyTextures[mood];
      moteMat.color.setHex(mood === 'midnight' ? 0xf7cf6e : 0x1a1a1a);
    },
    setAutoRotate(enabled: boolean) {
      controls.autoRotate = enabled && !isSoftwareGl;
    },
    zoomBy(factor: number) {
      _vec3.copy(camera.position).sub(controls.target);
      const currentDist = _vec3.length();
      const nextDist = THREE.MathUtils.clamp(
        currentDist * factor,
        controls.minDistance,
        controls.maxDistance,
      );
      if (currentDist > 0.0001) {
        _vec3.multiplyScalar(nextDist / currentDist);
      }
      desiredCameraPos.copy(controls.target).add(_vec3);
      desiredTargetPos.copy(controls.target);
      cameraTransitionActive = true;
    },
    nudgeAzimuth(radians: number) {
      _vec3.copy(camera.position).sub(controls.target);
      const cosA = Math.cos(radians);
      const sinA = Math.sin(radians);
      const nx = _vec3.x * cosA - _vec3.z * sinA;
      const nz = _vec3.x * sinA + _vec3.z * cosA;
      _vec3.x = nx;
      _vec3.z = nz;
      desiredCameraPos.copy(controls.target).add(_vec3);
      desiredTargetPos.copy(controls.target);
      cameraTransitionActive = true;
      controls.autoRotate = false;
    },
    syncPhotos,
    focusPhotoById(photoId: string) {
      const slot = frameSlots.find((s) => s.photo?.id === photoId);
      if (slot && slot.photo) {
        desiredCameraPos.copy(slot.focusCameraPos);
        desiredTargetPos.copy(slot.focusTargetPos);
        cameraTransitionActive = true;
        controls.autoRotate = false;
        callbacks.onSelectPhoto(slot.photo);
      }
    },
    dispose() {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelCameraTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored,
      );

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTexture.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
