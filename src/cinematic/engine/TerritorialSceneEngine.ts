import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BiomePreset, QualityProfile } from '../../state/AppStateContext';
import {
  BIOME_PRESETS,
  evaluateNarrativeTimeline,
  type ParcelLayerInfo,
} from '../timeline/narrativeTimeline';
import {
  createContourOverlayTexture,
  createSoftRadialTexture,
  createStrataSideTexture,
  createTerrainAlbedoTexture,
  createTerrainBumpTexture,
  groundHeightAt,
  groundSlopeAt,
  isPointInParcel,
  PARCEL_POLYGON_2D,
  riverCenterX,
  signedParcelDistance,
} from './proceduralTextures';

const _vec3A = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();
const _dummy = new THREE.Object3D();

export interface SceneCallbacks {
  onContextLost?: () => void;
  onFpsSample?: (fps: number) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = `
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunStrength;
  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 1.15 + 0.08, 0.0, 1.0);
    vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.58));

    // Warm atmospheric scattering glow around the directional sun azimuth
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 9.0) * 0.34 * uSunStrength;
    float disc = smoothstep(0.9965, 0.9994, sunDot) * 0.55 * uSunStrength;
    float horizonBand = exp(-abs(dir.y) * 7.5) * 0.16 * uSunStrength;

    vec3 col = sky + uSunColor * (halo + disc + horizonBand);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class TerritorialSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private isSoftwareGl: boolean;
  private quality: QualityProfile;
  private disposed = false;
  private paused = false;
  private frameId = 0;

  // Timeline state (smoothly damped)
  private targetProgress = 0;
  private currentProgress = 0;
  private isolatedLayer: ParcelLayerInfo['id'] | null = null;
  private currentBiome: BiomePreset = 'mata-atlantica';
  private pointerX = 0;
  private pointerY = 0;

  // Lights & atmospheric sky dome
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private fog!: THREE.FogExp2;
  private skyMat!: THREE.ShaderMaterial;

  // Parcel layer groups for deterministic exploded view
  private parcelRoot = new THREE.Group();
  private layerTerrain = new THREE.Group();
  private layerHydro = new THREE.Group();
  private layerVegetation = new THREE.Group();
  private layerApp = new THREE.Group();
  private layerReservaLegal = new THREE.Group();
  private layerPerimeter = new THREE.Group();
  private hexGridGroup = new THREE.Group();
  private mistGroup = new THREE.Group();
  private distantTerrainMesh!: THREE.Mesh;
  private distantMat!: THREE.MeshStandardMaterial;

  // Dynamic materials & instances
  private terrainMat!: THREE.MeshStandardMaterial;
  private skirtMat!: THREE.MeshStandardMaterial;
  private contourMat!: THREE.MeshBasicMaterial;
  private hydroMat!: THREE.MeshPhysicalMaterial;
  private appMat!: THREE.MeshStandardMaterial;
  private rlMat!: THREE.MeshStandardMaterial;
  private consolidatedMat!: THREE.MeshStandardMaterial;
  private boundaryLineMat!: THREE.LineBasicMaterial;
  private guideLineMat!: THREE.LineBasicMaterial;
  private guideLinesGroup = new THREE.Group();
  private canopyInstanced!: THREE.InstancedMesh;
  private understoryInstanced!: THREE.InstancedMesh;
  private trunkInstanced!: THREE.InstancedMesh;
  private hexInstanced!: THREE.InstancedMesh;
  private hexBaseData: Array<{ x: number; z: number; baseY: number; metricHeight: number }> = [];
  private mistMeshes: THREE.Mesh[] = [];
  private mistBasePositions: Array<[number, number, number]> = [];
  private currentTerrainTex: THREE.CanvasTexture | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private callbacks: SceneCallbacks;
  private frameCounter = 0;
  private fpsAccum = 0;

  constructor(
    container: HTMLElement,
    quality: QualityProfile,
    biome: BiomePreset,
    callbacks: SceneCallbacks = {},
  ) {
    this.container = container;
    this.quality = quality;
    this.currentBiome = biome;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    const initPreset = BIOME_PRESETS[biome];
    this.scene.background = new THREE.Color(initPreset.skyDay);
    this.fog = new THREE.FogExp2(initPreset.fogDay, 0.028);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
    this.camera.position.set(1.4, 7.6, 14.8);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && quality !== 'light',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    const dprCap = this.isSoftwareGl ? 1 : quality === 'high' ? 2 : quality === 'standard' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && quality !== 'light';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    // Studio PBR environment reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    pmrem.dispose();

    this.setupAtmosphericSky();
    this.setupLighting();
    this.buildContinuousSerraBackdrop(quality);
    this.buildLivingTerritorialParcel(quality);
    this.buildAnalyticalHexGrid();
    this.buildAtmosphericMist();

    this.scene.add(this.parcelRoot);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.applySceneState(0, 0);
    this.startLoop();
  }

  private setupAtmosphericSky(): void {
    const preset = BIOME_PRESETS[this.currentBiome];
    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: new THREE.Color(preset.skyZenith) },
        uHorizonColor: { value: new THREE.Color(preset.skyDay) },
        uSunColor: { value: new THREE.Color(preset.sunTint) },
        uSunDir: { value: new THREE.Vector3(0.55, 0.42, -0.72).normalize() },
        uSunStrength: { value: 1.0 },
      },
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(130, 32, 20), this.skyMat);
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight('#E3EEF0', '#3E4234', 0.88);
    this.hemiLight.position.set(0, 28, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF1D4', 1.78);
    this.keyLight.position.set(12, 15, -10);
    this.keyLight.castShadow = !this.isSoftwareGl && this.quality !== 'light';
    this.keyLight.shadow.mapSize.width = this.quality === 'high' ? 2048 : 1024;
    this.keyLight.shadow.mapSize.height = this.quality === 'high' ? 2048 : 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 45;
    const d = 9.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    // Cool sky fill from front-left to sculpt western Serra ridge cleanly
    this.rimLight = new THREE.DirectionalLight('#A6BBC4', 0.62);
    this.rimLight.position.set(-11, 9, 12);
    this.scene.add(this.rimLight);
  }

  /**
   * Expansive vertex-colored Brazilian Serra valley stretching continuously into the horizon fog,
   * depressed subtly inside the parcel perimeter so the living parcel emerges seamlessly in Movement I.
   */
  private buildContinuousSerraBackdrop(quality: QualityProfile): void {
    const segs = quality === 'high' ? 92 : quality === 'standard' ? 72 : 48;
    const geo = new THREE.PlaneGeometry(116, 116, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const preset = BIOME_PRESETS[this.currentBiome];
    const cValley = new THREE.Color(preset.terrainLow);
    const cMid = new THREE.Color(preset.terrainMid);
    const cRidge = new THREE.Color('#32483D');
    const cFarMist = new THREE.Color('#5A7476');

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const sd = signedParcelDistance(x, z);
      const rawY = groundHeightAt(x, z);
      // Gently recess strictly underneath the polygonal parcel to prevent z-fighting
      const underCut = sd > 0.05 ? THREE.MathUtils.smoothstep(sd, 0.05, 0.65) * 0.95 : 0;
      const y = rawY - underCut;
      pos.setY(i, y);

      const dist = Math.hypot(x, z);
      const distMix = THREE.MathUtils.smoothstep(dist, 12, 52);
      const elevMix = THREE.MathUtils.clamp((y + 0.2) / 5.5, 0, 1);

      _colorA.copy(cValley).lerp(cMid, Math.min(1, elevMix * 1.4));
      _colorA.lerp(cRidge, Math.max(0, elevMix - 0.35));
      _colorA.lerp(cFarMist, distMix * 0.58);

      colors[i * 3] = _colorA.r;
      colors[i * 3 + 1] = _colorA.g;
      colors[i * 3 + 2] = _colorA.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.distantMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.02,
      transparent: true,
      opacity: 1.0,
    });
    this.distantTerrainMesh = new THREE.Mesh(geo, this.distantMat);
    this.distantTerrainMesh.receiveShadow = true;
    this.scene.add(this.distantTerrainMesh);
  }

  /**
   * Builds an irregular polygonal terrain mesh clipped strictly to PARCEL_POLYGON_2D,
   * avoiding the cliché floating square island silhouette.
   */
  private createClippedParcelTerrainGeometry(segs: number): THREE.BufferGeometry {
    const size = 8.4;
    const step = size / segs;
    const gridN = segs + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= segs; iz++) {
      for (let ix = 0; ix <= segs; ix++) {
        const u = ix / segs;
        const v = iz / segs;
        const x = (u - 0.5) * size;
        const z = (v - 0.5) * size;
        const y = groundHeightAt(x, z);
        positions.push(x, y, z);
        uvs.push(u, 1 - v);
      }
    }

    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < segs; ix++) {
        const cx = ((ix + 0.5) / segs - 0.5) * size;
        const cz = ((iz + 0.5) / segs - 0.5) * size;
        // Include cell if centroid is inside or within half-cell of the irregular polygon edge
        if (signedParcelDistance(cx, cz) < -step * 0.45) continue;

        const a = iz * gridN + ix;
        const b = a + 1;
        const c = (iz + 1) * gridN + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Builds sculpted geological strata cutaway side walls following the exact 10-vertex polygon.
   */
  private createPolygonalStrataSkirtGeometry(subdivsPerEdge = 16): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const bottomY = -0.82;
    const poly = PARCEL_POLYGON_2D;

    let runningLen = 0;
    for (let e = 0; e < poly.length; e++) {
      const [ax, az] = poly[e];
      const [bx, bz] = poly[(e + 1) % poly.length];
      const edgeLen = Math.hypot(bx - ax, bz - az);

      for (let i = 0; i < subdivsPerEdge; i++) {
        const u0 = i / subdivsPerEdge;
        const u1 = (i + 1) / subdivsPerEdge;
        const x0 = THREE.MathUtils.lerp(ax, bx, u0);
        const z0 = THREE.MathUtils.lerp(az, bz, u0);
        const x1 = THREE.MathUtils.lerp(ax, bx, u1);
        const z1 = THREE.MathUtils.lerp(az, bz, u1);

        const y0 = groundHeightAt(x0, z0);
        const y1 = groundHeightAt(x1, z1);
        const texU0 = (runningLen + u0 * edgeLen) * 0.25;
        const texU1 = (runningLen + u1 * edgeLen) * 0.25;

        // Outward-facing quad for clockwise polygon
        positions.push(x0, y0, z0, x1, y1, z1, x0, bottomY, z0);
        uvs.push(texU0, 0, texU1, 0, texU0, 1);

        positions.push(x1, y1, z1, x1, bottomY, z1, x0, bottomY, z0);
        uvs.push(texU1, 0, texU1, 1, texU0, 1);
      }
      runningLen += edgeLen;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  }

  private createClippedRiverRibbonGeometry(steps: number, halfWidth: number): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const z = -3.45 + frac * 6.95;
      const cx = riverCenterX(z);
      // Taper width subtly near northern headwaters and widen downstream in southern valley
      const localHalf = halfWidth * (0.76 + frac * 0.42);
      const xl = cx - localHalf;
      const xr = cx + localHalf;
      const yl = groundHeightAt(xl, z) + 0.045;
      const yr = groundHeightAt(xr, z) + 0.045;
      positions.push(xl, yl, z, xr, yr, z);
      uvs.push(0, frac * 4, 1, frac * 4);
      if (i < steps) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private createMaskedSectorGeometry(
    segs: number,
    predicate: (x: number, z: number) => boolean,
    yLift: number,
  ): THREE.BufferGeometry {
    const size = 8.4;
    const gridN = segs + 1;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= segs; iz++) {
      for (let ix = 0; ix <= segs; ix++) {
        const x = (ix / segs - 0.5) * size;
        const z = (iz / segs - 0.5) * size;
        positions.push(x, groundHeightAt(x, z) + yLift, z);
      }
    }

    for (let iz = 0; iz < segs; iz++) {
      for (let ix = 0; ix < segs; ix++) {
        const cx = ((ix + 0.5) / segs - 0.5) * size;
        const cz = ((iz + 0.5) / segs - 0.5) * size;
        if (!isPointInParcel(cx, cz) || !predicate(cx, cz)) continue;
        const a = iz * gridN + ix;
        const b = a + 1;
        const c = (iz + 1) * gridN + ix;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildLivingTerritorialParcel(quality: QualityProfile): void {
    const highDetail = quality !== 'light';
    const segs = quality === 'high' ? 96 : quality === 'standard' ? 72 : 48;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // ------------------------------------------------------------------
    // LAYER 0: Irregular Polygonal Terrain + Geological Strata Cutaway
    // ------------------------------------------------------------------
    const terrainGeo = this.createClippedParcelTerrainGeometry(segs);
    this.currentTerrainTex = createTerrainAlbedoTexture(this.currentBiome, maxAniso, highDetail);
    const bumpTex = createTerrainBumpTexture(maxAniso);

    this.terrainMat = new THREE.MeshStandardMaterial({
      map: this.currentTerrainTex,
      bumpMap: bumpTex,
      bumpScale: 0.085,
      roughness: 0.89,
      metalness: 0.02,
    });

    const terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    this.layerTerrain.add(terrainMesh);

    // Sculpted geological cutaway side walls (fade in smoothly during Movement II)
    const skirtGeo = this.createPolygonalStrataSkirtGeometry(14);
    const strataTex = createStrataSideTexture(maxAniso);
    this.skirtMat = new THREE.MeshStandardMaterial({
      map: strataTex,
      roughness: 0.92,
      metalness: 0.04,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const skirtMesh = new THREE.Mesh(skirtGeo, this.skirtMat);
    skirtMesh.receiveShadow = true;
    this.layerTerrain.add(skirtMesh);

    // Topographic Contour Overlay (clipped to polygon, revealed in Movement II)
    const contourTex = createContourOverlayTexture(maxAniso, highDetail);
    this.contourMat = new THREE.MeshBasicMaterial({
      map: contourTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const contourMesh = new THREE.Mesh(terrainGeo.clone(), this.contourMat);
    contourMesh.position.y = 0.028;
    this.layerTerrain.add(contourMesh);

    this.parcelRoot.add(this.layerTerrain);

    // ------------------------------------------------------------------
    // LAYER 1: Hydrography — Sculpted Specular River Ribbon
    // ------------------------------------------------------------------
    const riverGeo = this.createClippedRiverRibbonGeometry(64, 0.38);
    this.hydroMat = new THREE.MeshPhysicalMaterial({
      color: BIOME_PRESETS[this.currentBiome].waterColor,
      roughness: 0.12,
      metalness: 0.16,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.layerHydro.add(new THREE.Mesh(riverGeo, this.hydroMat));

    // Fluvial centerline shimmer path
    const centerPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const z = -3.35 + (i / 48) * 6.75;
      const x = riverCenterX(z);
      centerPts.push(new THREE.Vector3(x, groundHeightAt(x, z) + 0.085, z));
    }
    const centerLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(centerPts),
      new THREE.LineBasicMaterial({ color: '#BAE9FA', transparent: true, opacity: 0.72 }),
    );
    this.layerHydro.add(centerLine);
    this.parcelRoot.add(this.layerHydro);

    // ------------------------------------------------------------------
    // LAYER 2: Native Vegetation — 2-Species Instanced Botanical Forest
    // (Serra Broadleaf Canopy + Lower Riparian Understory, clipped to polygon)
    // ------------------------------------------------------------------
    const canopyBudget = quality === 'high' ? 320 : quality === 'standard' ? 210 : 120;
    const understoryBudget = Math.round(canopyBudget * 0.65);

    const trunkGeo = new THREE.CylinderGeometry(0.018, 0.036, 0.25, 6);
    trunkGeo.translate(0, 0.125, 0);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#524032',
      roughness: 0.94,
      metalness: 0.0,
    });

    // Organic sculpted broadleaf Serra tree crown
    const crownProfile = [
      new THREE.Vector2(0.0, 0.16),
      new THREE.Vector2(0.13, 0.21),
      new THREE.Vector2(0.24, 0.34),
      new THREE.Vector2(0.21, 0.47),
      new THREE.Vector2(0.14, 0.56),
      new THREE.Vector2(0.05, 0.63),
      new THREE.Vector2(0.0, 0.66),
    ];
    const canopyGeo = new THREE.LatheGeometry(crownProfile, 9);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.78,
      metalness: 0.02,
    });

    // Denser low riparian shrub / understory cluster
    const shrubProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.05),
      new THREE.Vector2(0.22, 0.16),
      new THREE.Vector2(0.15, 0.26),
      new THREE.Vector2(0.0, 0.31),
    ];
    const understoryGeo = new THREE.LatheGeometry(shrubProfile, 7);
    const understoryMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.84,
      metalness: 0.01,
    });

    this.trunkInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, canopyBudget);
    this.canopyInstanced = new THREE.InstancedMesh(canopyGeo, canopyMat, canopyBudget);
    this.understoryInstanced = new THREE.InstancedMesh(understoryGeo, understoryMat, understoryBudget);
    this.canopyInstanced.castShadow = !this.isSoftwareGl && quality !== 'light';
    this.canopyInstanced.receiveShadow = true;
    this.understoryInstanced.receiveShadow = true;

    const baseCol = new THREE.Color(BIOME_PRESETS[this.currentBiome].foliageBase);
    const tipCol = new THREE.Color(BIOME_PRESETS[this.currentBiome].foliageTip);

    let seed = 2026;
    const nextRand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    let placedCanopy = 0;
    let attempts = 0;
    while (placedCanopy < canopyBudget && attempts < canopyBudget * 14) {
      attempts += 1;
      const x = (nextRand() - 0.5) * 7.6;
      const z = (nextRand() - 0.5) * 7.4;
      if (signedParcelDistance(x, z) < 0.18) continue;

      const rDist = Math.abs(x - riverCenterX(z));
      const slope = groundSlopeAt(x, z);
      // Keep river channel clear; dense forest on western Reserva Legal Serra & riparian APP corridor
      if (rDist < 0.36 || slope > 1.35) continue;
      const densityMask = x < -0.25 || rDist < 1.12 ? 0.9 : 0.18;
      if (nextRand() > densityMask) continue;

      const y = groundHeightAt(x, z);
      const scale = 0.72 + nextRand() * 0.62;
      _dummy.position.set(x, y - 0.02, z);
      _dummy.rotation.set((nextRand() - 0.5) * 0.08, nextRand() * Math.PI * 2, (nextRand() - 0.5) * 0.08);
      _dummy.scale.set(scale, scale * (0.86 + nextRand() * 0.34), scale);
      _dummy.updateMatrix();

      this.trunkInstanced.setMatrixAt(placedCanopy, _dummy.matrix);
      this.canopyInstanced.setMatrixAt(placedCanopy, _dummy.matrix);

      _colorA.copy(baseCol).lerp(tipCol, nextRand());
      this.canopyInstanced.setColorAt(placedCanopy, _colorA);
      placedCanopy += 1;
    }

    let placedUnder = 0;
    attempts = 0;
    while (placedUnder < understoryBudget && attempts < understoryBudget * 14) {
      attempts += 1;
      const x = (nextRand() - 0.5) * 7.5;
      const z = (nextRand() - 0.5) * 7.3;
      if (signedParcelDistance(x, z) < 0.22) continue;

      const rDist = Math.abs(x - riverCenterX(z));
      if (rDist < 0.34) continue;
      const riparianWeight = rDist < 1.15 ? 0.85 : x < 0.0 ? 0.55 : 0.14;
      if (nextRand() > riparianWeight) continue;

      const y = groundHeightAt(x, z);
      const scale = 0.65 + nextRand() * 0.7;
      _dummy.position.set(x, y - 0.02, z);
      _dummy.rotation.set(0, nextRand() * Math.PI * 2, 0);
      _dummy.scale.set(scale * 1.15, scale * 0.75, scale * 1.15);
      _dummy.updateMatrix();
      this.understoryInstanced.setMatrixAt(placedUnder, _dummy.matrix);

      _colorA.copy(baseCol).lerp(tipCol, 0.25 + nextRand() * 0.55);
      this.understoryInstanced.setColorAt(placedUnder, _colorA);
      placedUnder += 1;
    }

    this.trunkInstanced.count = placedCanopy;
    this.canopyInstanced.count = placedCanopy;
    this.understoryInstanced.count = placedUnder;
    this.trunkInstanced.instanceMatrix.needsUpdate = true;
    this.canopyInstanced.instanceMatrix.needsUpdate = true;
    this.understoryInstanced.instanceMatrix.needsUpdate = true;
    if (this.canopyInstanced.instanceColor) this.canopyInstanced.instanceColor.needsUpdate = true;
    if (this.understoryInstanced.instanceColor) this.understoryInstanced.instanceColor.needsUpdate = true;

    this.layerVegetation.add(this.trunkInstanced, this.canopyInstanced, this.understoryInstanced);
    this.parcelRoot.add(this.layerVegetation);

    // ------------------------------------------------------------------
    // LAYER 3: APP (Riparian Protection Corridor along river)
    // ------------------------------------------------------------------
    const appGeo = this.createClippedRiverRibbonGeometry(60, 1.08);
    this.appMat = new THREE.MeshStandardMaterial({
      color: '#299FC8',
      roughness: 0.42,
      metalness: 0.1,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const appMesh = new THREE.Mesh(appGeo, this.appMat);
    appMesh.position.y = 0.08;
    this.layerApp.add(appMesh);
    this.parcelRoot.add(this.layerApp);

    // ------------------------------------------------------------------
    // LAYER 4: Reserva Legal Conservation Zone (Western Highland Sector)
    // ------------------------------------------------------------------
    const rlGeo = this.createMaskedSectorGeometry(
      44,
      (x, z) => x < riverCenterX(z) - 0.55,
      0.11,
    );
    this.rlMat = new THREE.MeshStandardMaterial({
      color: '#004D32',
      emissive: '#004D32',
      emissiveIntensity: 0.22,
      roughness: 0.55,
      metalness: 0.06,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.layerReservaLegal.add(new THREE.Mesh(rlGeo, this.rlMat));
    this.parcelRoot.add(this.layerReservaLegal);

    // ------------------------------------------------------------------
    // LAYER 5: Irregular Cadastral Perimeter + Consolidated Area + Survey Vertices
    // ------------------------------------------------------------------
    const perimPts: THREE.Vector3[] = [];
    const subdivs = 12;
    const poly = PARCEL_POLYGON_2D;
    for (let e = 0; e < poly.length; e++) {
      const [ax, az] = poly[e];
      const [bx, bz] = poly[(e + 1) % poly.length];
      for (let i = 0; i < subdivs; i++) {
        const u = i / subdivs;
        const x = THREE.MathUtils.lerp(ax, bx, u);
        const z = THREE.MathUtils.lerp(az, bz, u);
        perimPts.push(new THREE.Vector3(x, groundHeightAt(x, z) + 0.14, z));
      }
    }
    perimPts.push(perimPts[0].clone());

    this.boundaryLineMat = new THREE.LineBasicMaterial({
      color: '#C5F64A',
      transparent: true,
      opacity: 0,
    });
    this.layerPerimeter.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(perimPts), this.boundaryLineMat),
    );

    const consGeo = this.createMaskedSectorGeometry(
      44,
      (x, z) => x > riverCenterX(z) + 0.72,
      0.1,
    );
    this.consolidatedMat = new THREE.MeshStandardMaterial({
      color: '#FFB43B',
      roughness: 0.62,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.layerPerimeter.add(new THREE.Mesh(consGeo, this.consolidatedMat));

    // Geodetic survey beacons at alternating polygon vertices (instanced -> 1 draw call)
    const beaconGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#C5F64A',
      emissive: '#C5F64A',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.45,
    });
    const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, poly.length);
    poly.forEach(([cx, cz], idx) => {
      _dummy.position.set(cx, groundHeightAt(cx, cz) + 0.24, cz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      beaconInst.setMatrixAt(idx, _dummy.matrix);
    });
    beaconInst.instanceMatrix.needsUpdate = true;
    this.layerPerimeter.add(beaconInst);

    this.parcelRoot.add(this.layerPerimeter);

    // Architectural vertical survey tie-lines for Movement III exploded diagram
    this.guideLineMat = new THREE.LineBasicMaterial({
      color: '#E8EAE2',
      transparent: true,
      opacity: 0,
    });
    const guidePositions: number[] = [];
    for (let i = 0; i < poly.length; i += 2) {
      const [vx, vz] = poly[i];
      const baseH = groundHeightAt(vx, vz);
      guidePositions.push(vx, baseH, vz, vx, baseH + 3.15, vz);
    }
    const guideGeo = new THREE.BufferGeometry();
    guideGeo.setAttribute('position', new THREE.Float32BufferAttribute(guidePositions, 3));
    this.guideLinesGroup.add(new THREE.LineSegments(guideGeo, this.guideLineMat));
    this.parcelRoot.add(this.guideLinesGroup);
  }

  private buildAnalyticalHexGrid(): void {
    const hexGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.0, 6);
    hexGeo.translate(0, 0.5, 0);
    const hexMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.32,
      metalness: 0.22,
      transparent: true,
      opacity: 0.94,
    });

    const coords: Array<{ x: number; z: number; baseY: number; metricHeight: number }> = [];
    const dx = 0.58;
    const dz = 0.51;
    for (let row = -7; row <= 7; row++) {
      for (let col = -6; col <= 6; col++) {
        const x = col * dx + (row % 2 === 0 ? 0 : dx * 0.5);
        const z = row * dz;
        if (signedParcelDistance(x, z) < 0.24) continue;
        const h = groundHeightAt(x, z);
        const rDist = Math.abs(x - riverCenterX(z));
        const metricHeight = Math.max(0.24, Math.min(2.4, h * 1.15 + (rDist < 0.78 ? 0.58 : 0.14)));
        coords.push({ x, z, baseY: h + 0.04, metricHeight });
      }
    }

    this.hexBaseData = coords;
    this.hexInstanced = new THREE.InstancedMesh(hexGeo, hexMat, coords.length);
    this.hexInstanced.frustumCulled = false;

    const cWater = new THREE.Color('#299FC8');
    const cForest = new THREE.Color('#00A83B');
    const cLima = new THREE.Color('#C5F64A');

    coords.forEach((item, i) => {
      const rDist = Math.abs(item.x - riverCenterX(item.z));
      if (rDist < 0.62) {
        _colorA.copy(cWater);
      } else {
        const norm = Math.max(0, Math.min(1, (item.metricHeight - 0.3) / 1.8));
        _colorA.copy(cForest).lerp(cLima, norm);
      }
      this.hexInstanced.setColorAt(i, _colorA);
    });
    if (this.hexInstanced.instanceColor) this.hexInstanced.instanceColor.needsUpdate = true;

    this.hexGridGroup.add(this.hexInstanced);
    this.parcelRoot.add(this.hexGridGroup);
  }

  private buildAtmosphericMist(): void {
    const mistTex = createSoftRadialTexture('rgba(232, 236, 230, 0.52)', 'rgba(232, 236, 230, 0.0)');
    const mistGeo = new THREE.PlaneGeometry(18, 7.5);
    const placements: Array<[number, number, number]> = [
      [-5.2, 2.0, 4.6],
      [4.6, 2.5, 3.2],
      [0.4, 3.1, 6.2],
      [-2.8, 1.7, -4.5],
      [5.5, 2.9, -6.2],
    ];
    for (const [mx, my, mz] of placements) {
      const mat = new THREE.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(mistGeo, mat);
      mesh.position.set(mx, my, mz);
      this.mistMeshes.push(mesh);
      this.mistBasePositions.push([mx, my, mz]);
      this.mistGroup.add(mesh);
    }
    this.scene.add(this.mistGroup);
  }

  public setTargetProgress(t: number): void {
    this.targetProgress = Math.max(0, Math.min(1, t));
  }

  public setIsolatedLayer(layer: ParcelLayerInfo['id'] | null): void {
    this.isolatedLayer = layer;
  }

  public setBiomePreset(biome: BiomePreset): void {
    if (biome === this.currentBiome) return;
    this.currentBiome = biome;
    const preset = BIOME_PRESETS[biome];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const newTex = createTerrainAlbedoTexture(biome, maxAniso, this.quality !== 'light');
    this.terrainMat.map = newTex;
    this.terrainMat.needsUpdate = true;
    this.currentTerrainTex?.dispose();
    this.currentTerrainTex = newTex;

    this.hydroMat.color.set(preset.waterColor);
    this.keyLight.color.set(preset.sunTint);

    // Recolor instanced canopy & understory smoothly
    const baseCol = new THREE.Color(preset.foliageBase);
    const tipCol = new THREE.Color(preset.foliageTip);
    for (let i = 0; i < this.canopyInstanced.count; i++) {
      const ratio = ((i * 37) % 100) / 100;
      _colorA.copy(baseCol).lerp(tipCol, ratio);
      this.canopyInstanced.setColorAt(i, _colorA);
    }
    for (let i = 0; i < this.understoryInstanced.count; i++) {
      const ratio = ((i * 53) % 100) / 100;
      _colorA.copy(baseCol).lerp(tipCol, 0.25 + ratio * 0.55);
      this.understoryInstanced.setColorAt(i, _colorA);
    }
    if (this.canopyInstanced.instanceColor) this.canopyInstanced.instanceColor.needsUpdate = true;
    if (this.understoryInstanced.instanceColor) this.understoryInstanced.instanceColor.needsUpdate = true;
  }

  private applySceneState(progress: number, elapsed: number): void {
    const isMobile = (this.container.clientWidth || window.innerWidth) < 768;
    const st = evaluateNarrativeTimeline(progress, isMobile);
    const preset = BIOME_PRESETS[this.currentBiome];

    // 1. Atmospheric Sky Dome & Fog continuous evolution
    _colorA.set(preset.skyZenith);
    _colorB.set('#0A1917');
    _colorA.lerp(_colorB, st.darkAnalyticalMix);
    this.skyMat.uniforms.uZenithColor.value.copy(_colorA);

    _colorA.set(preset.skyDay);
    _colorB.set('#142D28');
    _colorA.lerp(_colorB, st.darkAnalyticalMix);
    this.skyMat.uniforms.uHorizonColor.value.copy(_colorA);
    (this.scene.background as THREE.Color).copy(_colorA);

    _colorC.set(preset.sunTint);
    this.skyMat.uniforms.uSunColor.value.copy(_colorC);
    this.skyMat.uniforms.uSunStrength.value = 1 - st.darkAnalyticalMix * 0.85;

    _colorA.set(preset.fogDay);
    _colorB.set('#142D28');
    _colorA.lerp(_colorB, st.darkAnalyticalMix);
    this.fog.color.copy(_colorA);
    this.fog.density = st.fogDensity;

    this.keyLight.intensity = st.sunIntensity;
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.88, 0.48, st.darkAnalyticalMix);

    // 2. Smooth Catmull-Rom Camera + coherent gentle pointer parallax
    const parallaxX = this.pointerX * 0.36;
    const parallaxY = this.pointerY * 0.2;
    this.camera.position.set(
      st.cameraPos[0] + parallaxX,
      st.cameraPos[1] + parallaxY,
      st.cameraPos[2],
    );
    _vec3A.set(st.cameraTarget[0], st.cameraTarget[1], st.cameraTarget[2]);
    this.camera.lookAt(_vec3A);

    if (Math.abs(this.camera.fov - st.cameraFov) > 0.04) {
      this.camera.fov = st.cameraFov;
      this.camera.updateProjectionMatrix();
    }

    // Subtle reversible parcel rotation (pure function of progress + gentle breath)
    this.parcelRoot.rotation.y = Math.sin(elapsed * 0.12) * 0.035 + progress * 0.38;

    // 3. Zero-drift deterministic atmospheric mist opening in Movement I
    this.mistGroup.visible = st.mistOpacity > 0.01;
    if (this.mistGroup.visible) {
      for (let i = 0; i < this.mistMeshes.length; i++) {
        const m = this.mistMeshes[i];
        const [bx, by, bz] = this.mistBasePositions[i];
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.opacity = st.mistOpacity * 0.44;
        m.position.set(
          bx + Math.sin(elapsed * 0.16 + i * 1.9) * 0.9,
          by + Math.cos(elapsed * 0.12 + i * 1.3) * 0.18,
          bz,
        );
        m.lookAt(this.camera.position);
      }
    }

    // 4. Seamless transition from continuous valley (Movement I) to sculpted parcel cutaway (Movement II+)
    this.skirtMat.opacity = st.parcelCutawayReveal;
    this.distantMat.opacity = THREE.MathUtils.clamp(
      1.0 - st.parcelCutawayReveal * 0.72 - st.darkAnalyticalMix * 0.35,
      0.0,
      1.0,
    );
    this.distantTerrainMesh.visible = this.distantMat.opacity > 0.03;

    // 5. Contour, Cadastral Boundary, and subtle water specular pulse
    this.contourMat.opacity = st.contourReveal * 0.82;
    this.boundaryLineMat.opacity = st.boundaryReveal * 0.95;
    this.hydroMat.roughness = 0.11 + Math.sin(elapsed * 1.6) * 0.025;

    // 6. Exploded Environmental Layers (Movement III) + Survey Tie-Lines + Layer Isolation
    const explode = st.layerExplosion;
    const iso = this.isolatedLayer;
    const isoBoost = (id: ParcelLayerInfo['id']) => (iso && iso === id ? 0.42 : 0);
    const isoVis = (id: ParcelLayerInfo['id']) => (!iso || iso === id ? 1.0 : 0.2);

    this.layerTerrain.position.y = 0;
    this.layerHydro.position.y = explode * 0.54 + isoBoost('hidrografia');
    this.layerVegetation.position.y = explode * 1.12 + isoBoost('vegetacao');
    this.layerApp.position.y = explode * 1.74 + isoBoost('app');
    this.layerReservaLegal.position.y = explode * 2.38 + isoBoost('reserva_legal');
    this.layerPerimeter.position.y = explode * 3.02 + isoBoost('perimetro');

    this.guideLineMat.opacity = explode * 0.28;
    this.guideLinesGroup.visible = explode > 0.04;

    const thematicAlpha = Math.max(explode, iso ? 0.85 : 0);
    this.appMat.opacity = thematicAlpha * 0.58 * isoVis('app');
    this.rlMat.opacity = thematicAlpha * 0.5 * isoVis('reserva_legal');
    this.consolidatedMat.opacity = thematicAlpha * 0.38 * isoVis('perimetro');
    this.hydroMat.opacity = 0.9 * isoVis('hidrografia');

    // 7. Analytical Hexagonal Grid Morphing (Movement IV)
    this.hexGridGroup.visible = st.hexGridReveal > 0.01;
    if (this.hexGridGroup.visible) {
      const reveal = st.hexGridReveal;
      for (let i = 0; i < this.hexBaseData.length; i++) {
        const item = this.hexBaseData[i];
        const wave = 1 + Math.sin(elapsed * 1.35 + item.x * 0.72 + item.z * 0.52) * 0.035;
        const h = Math.max(0.02, item.metricHeight * reveal * wave);
        _dummy.position.set(item.x, item.baseY, item.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(reveal, h, reveal);
        _dummy.updateMatrix();
        this.hexInstanced.setMatrixAt(i, _dummy.matrix);
      }
      this.hexInstanced.instanceMatrix.needsUpdate = true;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private tick = (): void => {
    if (this.disposed || this.paused) return;

    const delta = Math.min(0.08, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    this.currentProgress = THREE.MathUtils.damp(this.currentProgress, this.targetProgress, 5.8, delta);
    this.applySceneState(this.currentProgress, elapsed);

    this.renderer.render(this.scene, this.camera);

    this.frameCounter += 1;
    this.fpsAccum += delta;
    if (this.fpsAccum >= 1.5 && this.callbacks.onFpsSample) {
      this.callbacks.onFpsSample(Math.round(this.frameCounter / this.fpsAccum));
      this.frameCounter = 0;
      this.fpsAccum = 0;
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private startLoop(): void {
    this.clock.start();
    if (this.isSoftwareGl) {
      this.tick();
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointerX = (e.clientX / w - 0.5) * 2;
    this.pointerY = -(e.clientY / h - 0.5) * 2;
  };

  private handleVisibility = (): void => {
    this.paused = document.hidden;
    if (!this.paused && !this.disposed) {
      this.clock.getDelta();
      this.startLoop();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.paused = true;
    this.callbacks.onContextLost?.();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (!mat) return;
          const std = mat as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.bumpMap?.dispose();
          mat.dispose();
        });
      }
    });

    this.envRenderTarget?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
