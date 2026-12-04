import {motion} from 'motion/react';
import {usePreferences} from '../../hooks/usePreferences';

export function TerraCarMark({className = 'w-7 h-7'}: {className?: string}) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="2" fill="#004D32" />
      <polygon points="20,31 7,24.5 20,18 33,24.5" fill="#E7D3B2" opacity="0.45" />
      <polygon points="20,25.5 7,19 20,12.5 33,19" fill="#00A83B" stroke="#299FC8" strokeWidth="1" />
      <polygon points="20,19.5 7,13 20,6.5 33,13" fill="#C5F64A" />
      <circle cx="20" cy="13" r="2.2" fill="#004D32" />
    </svg>
  );
}

export function TerritorialLayersHeroSvg({className = 'w-full h-auto'}: {className?: string}) {
  const {prefs} = usePreferences();
  const dur = prefs.reduceMotion ? 0 : 0.65;

  return (
    <svg
      viewBox="0 0 640 500"
      className={className}
      role="img"
      aria-label="Ilustração vetorial autoral das camadas territoriais brasileiras: solo, recursos hídricos, vegetação nativa, malha cadastral e rede de dados abertos"
    >
      {/* Coordinate grid frame */}
      <g stroke="currentColor" strokeOpacity="0.12" strokeWidth="1">
        <line x1="40" y1="60" x2="600" y2="60" />
        <line x1="40" y1="440" x2="600" y2="440" />
        <line x1="40" y1="60" x2="40" y2="440" />
        <line x1="600" y1="60" x2="600" y2="440" />
        <line x1="320" y1="40" x2="320" y2="460" strokeDasharray="3 5" />
      </g>

      {/* Geodetic corner ticks */}
      <g fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="currentColor" opacity="0.55">
        <text x="48" y="48">EPSG:4326 · SIRGAS 2000</text>
        <text x="466" y="48">PILOTO UF 33 · RJ</text>
        <text x="48" y="458">22°54&apos;S 43°12&apos;W</text>
        <text x="455" y="458">CAMADAS ABERTAS</text>
      </g>

      {/* Layer 1: Solo & Geologia */}
      <motion.g
        initial={prefs.reduceMotion ? false : {opacity: 0, y: 18}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: dur, delay: 0.05, ease: [0.16, 1, 0.3, 1]}}
      >
        <polygon
          points="320,418 118,322 320,234 522,322"
          fill="#E7D3B2"
          fillOpacity="0.32"
          stroke="#B3986D"
          strokeWidth="1.5"
        />
        <line x1="219" y1="278" x2="421" y2="370" stroke="#B3986D" strokeWidth="0.9" strokeDasharray="4 4" />
        <text x="536" y="326" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="currentColor" opacity="0.7">
          01 SOLO
        </text>
      </motion.g>

      {/* Layer 2: Recursos Hídricos & APP */}
      <motion.g
        initial={prefs.reduceMotion ? false : {opacity: 0, y: 16}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: dur, delay: 0.16, ease: [0.16, 1, 0.3, 1]}}
      >
        <polygon
          points="320,352 118,256 320,168 522,256"
          fill="#299FC8"
          fillOpacity="0.16"
          stroke="#299FC8"
          strokeWidth="1.6"
        />
        {/* Stylized river meander */}
        <path
          d="M 192 252 C 236 232, 272 280, 324 256 C 368 236, 405 268, 452 248"
          fill="none"
          stroke="#299FC8"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <text x="536" y="260" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="currentColor" opacity="0.7">
          02 ÁGUA
        </text>
      </motion.g>

      {/* Layer 3: Vegetação Nativa & Bioma */}
      <motion.g
        initial={prefs.reduceMotion ? false : {opacity: 0, y: 14}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: dur, delay: 0.28, ease: [0.16, 1, 0.3, 1]}}
      >
        <polygon
          points="320,286 118,190 320,102 522,190"
          fill="#004D32"
          fillOpacity="0.86"
          stroke="#00A83B"
          strokeWidth="1.6"
        />
        {/* Forest canopy geometric polygons */}
        <polygon points="274,174 320,152 368,176 324,204" fill="#00A83B" fillOpacity="0.82" />
        <polygon points="214,200 258,180 294,202 252,222" fill="#00A83B" fillOpacity="0.55" />
        <polygon points="348,202 396,182 432,202 384,224" fill="#00A83B" fillOpacity="0.5" />
        <text x="536" y="194" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="currentColor" opacity="0.7">
          03 FLORA
        </text>
      </motion.g>

      {/* Layer 4: Malha Cadastral & Inteligência Aberta (Lima signature) */}
      <motion.g
        initial={prefs.reduceMotion ? false : {opacity: 0, y: 12}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: dur, delay: 0.4, ease: [0.16, 1, 0.3, 1]}}
      >
        <polygon
          points="320,218 136,130 320,48 504,130"
          fill="#C5F64A"
          fillOpacity="0.18"
          stroke="#C5F64A"
          strokeWidth="2"
        />
        {/* Subdivided parcel grid */}
        <line x1="228" y1="89" x2="412" y2="174" stroke="#004D32" strokeWidth="1.2" opacity="0.75" />
        <line x1="412" y1="89" x2="228" y2="174" stroke="#004D32" strokeWidth="1.2" opacity="0.75" />
        <polygon points="320,104 374,129 320,154 266,129" fill="#C5F64A" stroke="#004D32" strokeWidth="1.6" />
        {/* Data nodes */}
        <circle cx="320" cy="129" r="5" fill="#004D32" />
        <circle cx="228" cy="130" r="3.5" fill="#00A83B" />
        <circle cx="412" cy="130" r="3.5" fill="#00A83B" />
        <circle cx="320" cy="84" r="3.5" fill="#FFB43B" />
        <text x="536" y="134" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="currentColor" opacity="0.7">
          04 DADOS
        </text>
      </motion.g>

      {/* Vertical projection lines connecting strata */}
      <g stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2 4">
        <line x1="320" y1="154" x2="320" y2="352" />
        <line x1="136" y1="130" x2="118" y2="322" />
        <line x1="504" y1="130" x2="522" y2="322" />
      </g>
    </svg>
  );
}

export function NarrativeIllustration({
  type,
  altText,
}: {
  type: 'territorial-layers' | 'regularization-flow' | 'satellite-scan' | 'seed-network';
  altText: string;
}) {
  if (type === 'territorial-layers') {
    return <TerritorialLayersHeroSvg className="w-full max-w-md mx-auto h-auto" />;
  }

  if (type === 'regularization-flow') {
    return (
      <svg viewBox="0 0 480 280" className="w-full h-auto" role="img" aria-label={altText}>
        <rect x="24" y="48" width="112" height="148" fill="#FFFFFF" stroke="#171A17" strokeWidth="1.5" />
        <rect x="24" y="48" width="112" height="28" fill="#004D32" />
        <text x="36" y="66" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#C5F64A">01 INSCRIÇÃO</text>
        <polygon points="80,104 48,126 80,148 112,126" fill="#DFE9D4" stroke="#004D32" strokeWidth="1.5" />
        <text x="36" y="176" fontFamily="Manrope, sans-serif" fontSize="10" fill="#171A17">Perímetro e temas</text>

        <line x1="136" y1="122" x2="184" y2="122" stroke="#00A83B" strokeWidth="2" />
        <polygon points="184,122 175,117 175,127" fill="#00A83B" />

        <rect x="184" y="48" width="112" height="148" fill="#FFFFFF" stroke="#171A17" strokeWidth="1.5" />
        <rect x="184" y="48" width="112" height="28" fill="#299FC8" />
        <text x="196" y="66" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#FFFFFF">02 ANÁLISE</text>
        <circle cx="240" cy="126" r="24" fill="none" stroke="#299FC8" strokeWidth="1.5" strokeDasharray="4 3" />
        <circle cx="240" cy="126" r="10" fill="#FFB43B" />
        <text x="196" y="176" fontFamily="Manrope, sans-serif" fontSize="10" fill="#171A17">Validação técnica</text>

        <line x1="296" y1="122" x2="344" y2="122" stroke="#00A83B" strokeWidth="2" />
        <polygon points="344,122 335,117 335,127" fill="#00A83B" />

        <rect x="344" y="48" width="112" height="148" fill="#004D32" stroke="#171A17" strokeWidth="1.5" />
        <rect x="344" y="48" width="112" height="28" fill="#C5F64A" />
        <text x="356" y="66" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#171A17">03 PRA</text>
        <polygon points="400,102 368,128 400,152 432,128" fill="#00A83B" />
        <text x="356" y="176" fontFamily="Manrope, sans-serif" fontSize="10" fill="#F6F6F0">Regularização</text>
      </svg>
    );
  }

  if (type === 'satellite-scan') {
    return (
      <svg viewBox="0 0 480 280" className="w-full h-auto" role="img" aria-label={altText}>
        <polygon points="240,248 64,174 240,116 416,174" fill="#004D32" fillOpacity="0.16" stroke="#004D32" strokeWidth="1.5" />
        <polygon points="240,218 134,174 240,142 346,174" fill="#00A83B" fillOpacity="0.35" stroke="#00A83B" strokeWidth="1.4" />
        {/* Orbital scan cone */}
        <polygon points="240,54 156,174 324,174" fill="#C5F64A" fillOpacity="0.22" />
        <line x1="240" y1="54" x2="156" y2="174" stroke="#004D32" strokeWidth="1" strokeDasharray="4 4" />
        <line x1="240" y1="54" x2="324" y2="174" stroke="#004D32" strokeWidth="1" strokeDasharray="4 4" />
        {/* Satellite geometry */}
        <rect x="226" y="34" width="28" height="20" fill="#171A17" />
        <rect x="180" y="38" width="40" height="12" fill="#299FC8" stroke="#171A17" strokeWidth="1" />
        <rect x="260" y="38" width="40" height="12" fill="#299FC8" stroke="#171A17" strokeWidth="1" />
        <circle cx="240" cy="56" r="4" fill="#C5F64A" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 480 280" className="w-full h-auto" role="img" aria-label={altText}>
      <g stroke="#004D32" strokeOpacity="0.35" strokeWidth="1.2">
        <line x1="240" y1="140" x2="110" y2="76" />
        <line x1="240" y1="140" x2="370" y2="76" />
        <line x1="240" y1="140" x2="110" y2="204" />
        <line x1="240" y1="140" x2="370" y2="204" />
        <line x1="110" y1="76" x2="370" y2="76" strokeDasharray="3 4" />
        <line x1="110" y1="204" x2="370" y2="204" strokeDasharray="3 4" />
      </g>
      <circle cx="240" cy="140" r="32" fill="#004D32" />
      <circle cx="240" cy="140" r="14" fill="#C5F64A" />
      <rect x="78" y="56" width="64" height="36" fill="#FFFFFF" stroke="#171A17" strokeWidth="1.4" />
      <text x="90" y="78" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#171A17">IBGE v3</text>
      <rect x="338" y="56" width="64" height="36" fill="#FFFFFF" stroke="#171A17" strokeWidth="1.4" />
      <text x="348" y="78" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#171A17">OpenAPI</text>
      <rect x="78" y="186" width="64" height="36" fill="#FFFFFF" stroke="#171A17" strokeWidth="1.4" />
      <text x="86" y="208" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#171A17">GeoJSON</text>
      <rect x="338" y="186" width="64" height="36" fill="#FFFFFF" stroke="#171A17" strokeWidth="1.4" />
      <text x="352" y="208" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill="#171A17">SICAR</text>
    </svg>
  );
}
