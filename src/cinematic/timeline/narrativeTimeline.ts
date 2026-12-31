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
    start: 0,
    end: 0.18,
    anchor: 0.035,
    headline: 'Todo território conta uma história.',
    supporting: 'Desça pelas nuvens e descubra como a mata, os rios e as lavouras desenham o Brasil rural.',
    editorialAlign: 'left',
    contextTag: 'Paisagem ilustrativa',
    themeTone: 'dark',
  },
  {
    id: 'territorio',
    roman: 'II',
    name: 'Território',
    start: 0.18,
    end: 0.38,
    anchor: 0.28,
    headline: 'Milhões de imóveis. Um território conectado.',
    supporting: 'Entre lavouras e matas, um mesmo rio atravessa diferentes propriedades.',
    editorialAlign: 'right',
    contextTag: 'Brasil rural',
    themeTone: 'dark',
  },
  {
    id: 'floresta',
    roman: 'III',
    name: 'Floresta',
    start: 0.38,
    end: 0.58,
    anchor: 0.49,
    headline: 'A natureza ultrapassa as divisas.',
    supporting: 'Nas margens, as raízes seguram o solo e as copas fazem sombra sobre a água.',
    editorialAlign: 'left',
    contextTag: 'Mata ciliar',
    themeTone: 'dark',
  },
  {
    id: 'camadas',
    roman: 'IV',
    name: 'Camadas',
    start: 0.58,
    end: 0.8,
    anchor: 0.72,
    headline: 'Conhecer para preservar.',
    supporting: 'Compare o perímetro do imóvel com a vegetação, a Reserva Legal e a Área de Preservação Permanente. Geometrias ilustrativas.',
    editorialAlign: 'right',
    contextTag: 'Simulação cadastral',
    themeTone: 'dark',
  },
  {
    id: 'futuro',
    roman: 'V',
    name: 'Margens',
    start: 0.8,
    end: 1,
    anchor: 0.96,
    headline: 'À margem do rio.',
    supporting: 'Aqui, a mata acompanha o curso da água. Abra o Atlas e explore os imóveis e as camadas ambientais da sua região.',
    editorialAlign: 'left',
    contextTag: 'Hidrografia e vegetação',
    themeTone: 'dark',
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
  boundaryReveal: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Pure Centripetal-like Catmull-Rom 3D spline evaluation over evenly spaced control points for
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
  const editorialOpacity = fadeIn * fadeOut;
  const editorialShiftPx = (1 - fadeIn) * 14 - (1 - fadeOut) * 10;

  // Equal scroll intervals. Separate pitch from position at the valley floor.
  // Keep descending through the same valley. The oblique view becomes
  // nearly vertical over the parcel, then follows the channel between banks.
  const cameraPos = evalCatmullRom3([
    [-52,245,194], [-40,193,151], [-27,148,108], [-16,117,74],
    [-9,99,45], [-4,88,22], [2,79,9], [8,70,-2],
    [10,51,0], [11,25,6], [9,8.4,12],
  ], t);
  const pitch = evalCatmullRom3([
    [0,.55,0], [0,.82,0], [0,.98,0], [0,1.06,0], [0,1.12,0],
    [0,1.22,0], [0,1.30,0], [0,1.32,0], [0,1.24,0], [0,.88,0], [0,.38,0],
  ], t)[1];
  const yaw = .21 - .47*smoothstep(.32,.70,t) - .52*smoothstep(.7,1,t);
  if (isMobile) cameraPos[2] += 2;
  const [x,y,z] = cameraPos;
  const cameraTarget: [number,number,number] = [
    x + Math.sin(yaw), y - Math.tan(pitch) - (isMobile ? .07 : 0), z - Math.cos(yaw),
  ];
  const cameraFov = (isMobile ? 68 : 55) + 7 * smoothstep(.32,.49,t) * (1-smoothstep(.51,.69,t));
  const fogDensity = 1 / (80 + y * 1.6);
  const mistOpacity = 1 - smoothstep(.12,.24,t);
  const boundaryReveal = smoothstep(.54,.66,t) * (1 - smoothstep(.79,.91,t));
  return {
    progress: t, movementIndex, movement, movementLocalProgress, editorialOpacity,
    editorialShiftPx, cameraPos, cameraTarget, cameraFov, fogDensity, mistOpacity, boundaryReveal,
  };
}
