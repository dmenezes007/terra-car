import type { BiomePreset } from '../../state/AppStateContext';

export interface MovementSpec {
  id: string;
  roman: string;
  name: string;
  start: number;
  end: number;
  anchor: number;
  headline: string;
  supporting: string;
  editorialAlign: 'left' | 'right' | 'center';
  themeTone: 'light' | 'dark';
  contextTag: string;
}

export const NARRATIVE_MOVEMENTS: MovementSpec[] = [
  {
    id: 'origem',
    roman: 'I',
    name: 'Origem',
    start: 0.0,
    end: 0.2,
    anchor: 0.04,
    headline: 'Tudo começa na terra.',
    supporting:
      'O território brasileiro reúne paisagens, ecossistemas, histórias e possibilidades que ultrapassam aquilo que nossos olhos conseguem perceber.',
    editorialAlign: 'left',
    themeTone: 'dark',
    contextTag: 'Cena conceitual de relevo · Abertura atmosférica',
  },
  {
    id: 'territorio',
    roman: 'II',
    name: 'Território',
    start: 0.2,
    end: 0.4,
    anchor: 0.3,
    headline: 'Cada território possui uma identidade.',
    supporting:
      'Compreender a terra começa por reconhecer seus limites, suas características e suas relações com o espaço que a envolve.',
    editorialAlign: 'left',
    themeTone: 'dark',
    contextTag: 'Piloto verificado: Rio de Janeiro (IBGE UF 33 · 92 municípios)',
  },
  {
    id: 'camadas',
    roman: 'III',
    name: 'Camadas',
    start: 0.4,
    end: 0.6,
    anchor: 0.5,
    headline: 'O que vemos é apenas uma dimensão.',
    supporting:
      'Sob uma mesma paisagem coexistem diferentes informações ambientais, geográficas e cadastrais.',
    editorialAlign: 'right',
    themeTone: 'dark',
    contextTag: 'Corte conceitual explodido · Esquema do Código Florestal',
  },
  {
    id: 'inteligencia',
    roman: 'IV',
    name: 'Inteligência',
    start: 0.6,
    end: 0.82,
    anchor: 0.72,
    headline: 'Quando a terra se transforma em informação.',
    supporting:
      'Dados estruturados, acessíveis e contextualizados ampliam nossa capacidade de compreender o território e orientar decisões.',
    editorialAlign: 'left',
    themeTone: 'dark',
    contextTag: 'Agregação espacial conceitual · Indicadores oficiais IBGE',
  },
  {
    id: 'futuro',
    roman: 'V',
    name: 'Futuro',
    start: 0.82,
    end: 1.0,
    anchor: 0.94,
    headline: 'Conhecer é o primeiro passo para transformar.',
    supporting:
      'O acesso qualificado à informação territorial pode ampliar a transparência, fortalecer políticas públicas e contribuir para decisões ambientalmente responsáveis.',
    editorialAlign: 'center',
    themeTone: 'dark',
    contextTag: 'Plataforma Aberta Terra CAR · 8 módulos integrados',
  },
];

export interface ParcelLayerInfo {
  id: 'terreno' | 'hidrografia' | 'vegetacao' | 'app' | 'reserva_legal' | 'perimetro';
  label: string;
  color: string;
  elevationIndex: number;
  legalBasis: string;
  description: string;
}

export const PARCEL_LAYERS: ParcelLayerInfo[] = [
  {
    id: 'terreno',
    label: 'Terreno e Relevo',
    color: '#B7A58A',
    elevationIndex: 0,
    legalBasis: 'Base topográfica e declividade (Lei nº 12.651/2012, art. 4º, V)',
    description: 'Superfície altimétrica e feições de relevo que condicionam drenagem, encostas e uso sustentável do solo.',
  },
  {
    id: 'hidrografia',
    label: 'Hidrografia',
    color: '#299FC8',
    elevationIndex: 1,
    legalBasis: 'Cursos d’água naturais e nascentes (Lei nº 12.651/2012)',
    description: 'Rede de drenagem superficial que estrutura bacias hidrográficas e orienta faixas de proteção.',
  },
  {
    id: 'vegetacao',
    label: 'Vegetação Nativa',
    color: '#00A83B',
    elevationIndex: 2,
    legalBasis: 'Remanescentes de vegetação nativa (Decreto nº 7.830/2012)',
    description: 'Cobertura vegetal nativa ou em regeneração natural associada à biodiversidade e serviços ecossistêmicos.',
  },
  {
    id: 'app',
    label: 'APP (Preservação Permanente)',
    color: '#1D7A9C',
    elevationIndex: 3,
    legalBasis: 'Lei nº 12.651/2012, arts. 3º (II) e 4º',
    description: 'Faixas marginais de proteção de rios, nascentes e encostas íngremes. Camada ilustrativa nesta cena.',
  },
  {
    id: 'reserva_legal',
    label: 'Reserva Legal',
    color: '#004D32',
    elevationIndex: 4,
    legalBasis: 'Lei nº 12.651/2012, art. 12 (20% na Mata Atlântica)',
    description: 'Área destinada à conservação da biodiversidade e uso sustentável no interior do imóvel rural.',
  },
  {
    id: 'perimetro',
    label: 'Perímetro e Área Consolidada',
    color: '#C5F64A',
    elevationIndex: 5,
    legalBasis: 'Inscrição declaratória SICAR (EPSG:4326 / SIRGAS 2000)',
    description: 'Limite vetorial declarado do imóvel rural e áreas de ocupação antrópica preexistente a 22/07/2008.',
  },
];

export const BIOME_PRESETS: Record<
  BiomePreset,
  {
    name: string;
    note: string;
    terrainLow: string;
    terrainMid: string;
    terrainHigh: string;
    foliageBase: string;
    foliageTip: string;
    skyZenith: string;
    skyDay: string;
    fogDay: string;
    sunTint: string;
    waterColor: string;
  }
> = {
  'mata-atlantica': {
    name: 'Mata Atlântica',
    note: 'Preset conceitual inspirado nas serras e vales úmidos do Sudeste (piloto RJ).',
    terrainLow: '#3D5239',
    terrainMid: '#637650',
    terrainHigh: '#98957B',
    foliageBase: '#18422B',
    foliageTip: '#5B8B4E',
    skyZenith: '#4C707D',
    skyDay: '#CAD7D8',
    fogDay: '#B2C4C9',
    sunTint: '#FFF1D4',
    waterColor: '#2494BD',
  },
  amazonia: {
    name: 'Amazônia',
    note: 'Preset conceitual inspirado em planícies florestais densas e grandes rios.',
    terrainLow: '#213E2B',
    terrainMid: '#355736',
    terrainHigh: '#59744E',
    foliageBase: '#0E3823',
    foliageTip: '#377643',
    skyZenith: '#466A6B',
    skyDay: '#BED0CD',
    fogDay: '#A2BAB8',
    sunTint: '#FFF2DA',
    waterColor: '#20728A',
  },
  cerrado: {
    name: 'Cerrado',
    note: 'Preset conceitual inspirado em chapadões, veredas e savana arborizada.',
    terrainLow: '#837050',
    terrainMid: '#A58B61',
    terrainHigh: '#C6B18B',
    foliageBase: '#485C31',
    foliageTip: '#899D56',
    skyZenith: '#647C88',
    skyDay: '#DDD9C9',
    fogDay: '#CECBB9',
    sunTint: '#FFECC9',
    waterColor: '#2C8EB0',
  },
  caatinga: {
    name: 'Caatinga',
    note: 'Preset conceitual inspirado em relevos cristalinos e vegetação semiárida.',
    terrainLow: '#957F62',
    terrainMid: '#B59B7B',
    terrainHigh: '#D1C2AA',
    foliageBase: '#58623F',
    foliageTip: '#8D9566',
    skyZenith: '#6B828E',
    skyDay: '#E4DFD3',
    fogDay: '#D4CFC2',
    sunTint: '#FFEBCA',
    waterColor: '#3688A4',
  },
  pantanal: {
    name: 'Pantanal',
    note: 'Preset conceitual inspirado em planícies alagáveis e meandros sazonais.',
    terrainLow: '#486444',
    terrainMid: '#718757',
    terrainHigh: '#9FA47A',
    foliageBase: '#224D33',
    foliageTip: '#628E50',
    skyZenith: '#547882',
    skyDay: '#C5D6D8',
    fogDay: '#AEC4C8',
    sunTint: '#FFF2D6',
    waterColor: '#2B93B5',
  },
  pampa: {
    name: 'Pampa',
    note: 'Preset conceitual inspirado em coxilhas suaves e campos sulinos.',
    terrainLow: '#667A4D',
    terrainMid: '#879B63',
    terrainHigh: '#B6B88C',
    foliageBase: '#335733',
    foliageTip: '#7A9952',
    skyZenith: '#5B7C8C',
    skyDay: '#CFDADB',
    fogDay: '#B9C8CD',
    sunTint: '#FFF4DC',
    waterColor: '#2E8EB0',
  },
};

export interface DeterministicSceneState {
  progress: number;
  movementIndex: number;
  movement: MovementSpec;
  movementLocalProgress: number;
  editorialOpacity: number;
  editorialShiftPx: number;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  fogDensity: number;
  mistOpacity: number;
  contourReveal: number;
  boundaryReveal: number;
  parcelCutawayReveal: number; // 0 = continuous seamless landscape in Origem, 1 = sculpted cutaway diorama
  layerExplosion: number; // 0 = unified, 1 = fully exploded
  hexGridReveal: number; // 0 = hidden, 1 = active in Movement IV
  darkAnalyticalMix: number; // 0 = daylight natural, 1 = dark mineral analytical
  sunIntensity: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Pure Centripetal-like Catmull-Rom 3D spline evaluation over 5 control points for
 * continuous, kink-free cinematic crane/dolly motion across all 5 movements.
 */
function evalCatmullRom3(
  points: ReadonlyArray<readonly [number, number, number]>,
  tRaw: number,
): [number, number, number] {
  const n = points.length - 1;
  const scaled = Math.max(0, Math.min(1, tRaw)) * n;
  const i = Math.min(n - 1, Math.floor(scaled));
  const u = scaled - i;

  const p0 = points[Math.max(0, i - 1)];
  const p1 = points[i];
  const p2 = points[Math.min(n, i + 1)];
  const p3 = points[Math.min(n, i + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const calc = (c0: number, c1: number, c2: number, c3: number) =>
    0.5 *
    (2 * c1 +
      (-c0 + c2) * u +
      (2 * c0 - 5 * c1 + 4 * c2 - c3) * u2 +
      (-c0 + 3 * c1 - 3 * c2 + c3) * u3);

  return [
    calc(p0[0], p1[0], p2[0], p3[0]),
    calc(p0[1], p1[1], p2[1], p3[1]),
    calc(p0[2], p1[2], p2[2], p3[2]),
  ];
}

/**
 * Pure deterministic mapping from normalized scroll t ∈ [0, 1] to exact scene state.
 * Strictly reversible forward and backward with zero irreversible accumulation.
 */
export function evaluateNarrativeTimeline(rawT: number, isMobile: boolean): DeterministicSceneState {
  const t = Math.max(0, Math.min(1, rawT));

  let movementIndex = 0;
  for (let i = 0; i < NARRATIVE_MOVEMENTS.length; i++) {
    if (t >= NARRATIVE_MOVEMENTS[i].start) movementIndex = i;
  }

  const movement = NARRATIVE_MOVEMENTS[movementIndex];
  const span = Math.max(0.001, movement.end - movement.start);
  const movementLocalProgress = Math.max(0, Math.min(1, (t - movement.start) / span));

  // Graceful editorial cross-dissolve at chapter boundaries (always crisp at t = 0 and t = 1)
  const fadeIn = movementIndex === 0 ? 1 : smoothstep(0.0, 0.14, movementLocalProgress);
  const fadeOut = movementIndex === NARRATIVE_MOVEMENTS.length - 1 ? 1 : 1 - smoothstep(0.86, 1.0, movementLocalProgress);
  const editorialOpacity = Math.max(0.12, Math.min(1, fadeIn * fadeOut));
  const editorialShiftPx = (1 - fadeIn) * 14 - (1 - fadeOut) * 10;

  // Independent mobile composition: pull camera back and shift target downward so the parcel
  // sits cleanly in the upper 52% of narrow screens while editorial copy occupies the lower third.
  const zScale = isMobile ? 1.48 : 1.0;
  const mobileTargetYOffset = isMobile ? -1.15 : 0.0;

  const camWaypoints: Array<[number, number, number]> = [
    [1.4, 7.6, 14.8 * zScale], // I. Origem: sweeping low-oblique valley & sunlit Serra horizon
    [-4.6, 5.9, 9.8 * zScale], // II. Território: authoritative cartographic parcel reveal
    [5.6, 5.1, 9.2 * zScale], // III. Camadas: architectural side-oblique exploded cross-section
    [-3.4, 8.2, 8.4 * zScale], // IV. Inteligência: high analytical emerald-mineral overview
    [0.6, 6.0, 11.8 * zScale], // V. Futuro: serene golden-hour reintegration
  ];

  const targetWaypoints: Array<[number, number, number]> = [
    [-0.4, 0.65 + mobileTargetYOffset, -0.4],
    [0.15, 0.25 + mobileTargetYOffset, 0.0],
    [-0.35, 1.55 + mobileTargetYOffset * 0.65, 0.0],
    [0.0, 0.65 + mobileTargetYOffset * 0.85, 0.0],
    [0.0, 0.35 + mobileTargetYOffset * 0.75, 0.0],
  ];

  const cameraPos = evalCatmullRom3(camWaypoints, t);
  const cameraTarget = evalCatmullRom3(targetWaypoints, t);

  const mistOpacity = 1 - smoothstep(0.03, 0.24, t);
  const parcelCutawayReveal = smoothstep(0.16, 0.34, t) * (1 - smoothstep(0.86, 0.98, t) * 0.55);
  const contourReveal = smoothstep(0.17, 0.31, t) * (1 - smoothstep(0.84, 0.95, t) * 0.65);
  const boundaryReveal = smoothstep(0.18, 0.33, t);
  const layerExplosion = smoothstep(0.38, 0.5, t) * (1 - smoothstep(0.6, 0.7, t));
  const hexGridReveal = smoothstep(0.61, 0.72, t) * (1 - smoothstep(0.82, 0.91, t));
  const darkAnalyticalMix = smoothstep(0.55, 0.67, t) * (1 - smoothstep(0.83, 0.95, t));

  const fogDensity = lerp(0.029, 0.013, smoothstep(0.0, 0.26, t)) + darkAnalyticalMix * 0.008;
  const sunIntensity = lerp(1.78, 1.05, darkAnalyticalMix);
  const cameraFov = lerp(40, 35, smoothstep(0.18, 0.5, t)) + smoothstep(0.82, 1.0, t) * 4.5;

  return {
    progress: t,
    movementIndex,
    movement,
    movementLocalProgress,
    editorialOpacity,
    editorialShiftPx,
    cameraPos,
    cameraTarget,
    cameraFov,
    fogDensity,
    mistOpacity,
    contourReveal,
    boundaryReveal,
    parcelCutawayReveal,
    layerExplosion,
    hexGridReveal,
    darkAnalyticalMix,
    sunIntensity,
  };
}
