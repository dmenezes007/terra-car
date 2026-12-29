import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CORE_MODULES } from '../app/AppShell';
import { terraCarApi } from '../services/terraCarApi';
import { useAppState, type BiomePreset, type QualityProfile } from '../state/AppStateContext';
import type { IndicatorItem } from '../types/terracar';
import { EnvironmentalSoundController } from './engine/SoundController';
import { TerritorialSceneEngine } from './engine/TerritorialSceneEngine';
import { AccessibleFallbackJourney } from './overlays/AccessibleFallbackJourney';
import {
  BIOME_PRESETS,
  evaluateNarrativeTimeline,
  NARRATIVE_MOVEMENTS,
  PARCEL_LAYERS,
  type ParcelLayerInfo,
} from './timeline/narrativeTimeline';

gsap.registerPlugin(ScrollTrigger);

export const ExperienceJourneyPage: React.FC = () => {
  const {
    reducedMotion,
    setReducedMotion,
    qualityProfile,
    setQualityProfile,
    biomePreset,
    setBiomePreset,
    soundEnabled,
    setSoundEnabled,
    markJourneyVisited,
  } = useAppState();

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TerritorialSceneEngine | null>(null);
  const soundRef = useRef<EnvironmentalSoundController | null>(null);

  const [progress, setProgress] = useState(0);
  const [isolatedLayer, setIsolatedLayer] = useState<ParcelLayerInfo['id'] | null>(null);
  // Start collapsed so the opening cinematic frame is unobstructed and editorial
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [dockTab, setDockTab] = useState<'capitulos' | 'camadas' | 'bioma' | 'qualidade'>('capitulos');
  const [webglFailed, setWebglFailed] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  const [verifiedFacts, setVerifiedFacts] = useState<IndicatorItem[]>([]);

  const useFallback = reducedMotion || qualityProfile === 'fallback' || webglFailed;

  useEffect(() => {
    markJourneyVisited();
  }, [markJourneyVisited]);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 768);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load real verified IBGE factual anchors from Núcleo API for Movements II & IV
  useEffect(() => {
    let active = true;
    terraCarApi
      .getIndicators()
      .then((res) => {
        if (!active) return;
        const officialOnly = res.indicators.filter((i) => i.classification === 'official' || i.classification === 'derived');
        setVerifiedFacts(officialOnly.slice(0, 3));
      })
      .catch(() => {
        // Non-blocking: cinematic narrative remains fully functional offline
      });
    return () => {
      active = false;
    };
  }, []);

  // Mount / dispose WebGL engine cleanly
  useEffect(() => {
    if (useFallback || !canvasMountRef.current) return;

    let engine: TerritorialSceneEngine | null = null;
    try {
      engine = new TerritorialSceneEngine(canvasMountRef.current, qualityProfile, biomePreset, {
        onContextLost: () => setWebglFailed(true),
      });
      engineRef.current = engine;
    } catch {
      setWebglFailed(true);
      return;
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
    };
    // Re-create renderer only when qualityProfile or fallback mode toggles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useFallback, qualityProfile]);

  useEffect(() => {
    engineRef.current?.setBiomePreset(biomePreset);
  }, [biomePreset]);

  useEffect(() => {
    engineRef.current?.setIsolatedLayer(isolatedLayer);
  }, [isolatedLayer]);

  useEffect(() => {
    if (!soundRef.current) {
      soundRef.current = new EnvironmentalSoundController();
    }
    if (soundEnabled) {
      soundRef.current.start();
    } else {
      soundRef.current.stop();
    }
    return () => {
      soundRef.current?.stop();
    };
  }, [soundEnabled]);

  // Native scroll bound deterministically to normalized t ∈ [0, 1] via GSAP ScrollTrigger
  useEffect(() => {
    if (useFallback || !scrollTrackRef.current) return;

    const trigger = ScrollTrigger.create({
      trigger: scrollTrackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        const p = Math.max(0, Math.min(1, self.progress));
        setProgress(p);
        engineRef.current?.setTargetProgress(p);
        soundRef.current?.updateByTimeline(p);
      },
    });

    return () => {
      trigger.kill();
    };
  }, [useFallback]);

  const sceneState = evaluateNarrativeTimeline(progress, isMobileViewport);
  const currentMovement = sceneState.movement;

  useEffect(() => {
    if (currentMovement.id !== 'camadas' && isolatedLayer !== null) {
      setIsolatedLayer(null);
    }
  }, [currentMovement.id, isolatedLayer]);

  const scrollToTimeline = (targetT: number) => {
    const track = scrollTrackRef.current;
    if (!track) return;
    const maxScroll = track.scrollHeight - window.innerHeight;
    const y = track.offsetTop + maxScroll * targetT;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  if (useFallback) {
    return (
      <AccessibleFallbackJourney
        webglUnavailable={webglFailed}
        onEnable3D={() => {
          setReducedMotion(false);
          setQualityProfile('standard');
        }}
      />
    );
  }

  const activeLayerDetail = isolatedLayer
    ? PARCEL_LAYERS.find((l) => l.id === isolatedLayer)
    : null;

  const showScrollCue = progress < 0.045;

  return (
    <div className="relative bg-[#142D28] text-[#E8EAE2] dark-surface">
      {/* Persistent Full-Viewport 3D WebGL Canvas */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div ref={canvasMountRef} className="w-full h-full" aria-hidden="true" />
        {/* Measured cinema-grade directional vignette scrim preserving full central clarity */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#0E211D]/72 via-transparent via-45% to-[#0E211D]/84"
        />
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#0E211D]/52 via-transparent via-50% to-[#0E211D]/40"
        />
      </div>

      {/* Native Scrollable Timeline Track (520vh — reversible, non-hijacked browser scrolling) */}
      <div ref={scrollTrackRef} className="relative z-10 h-[520vh] pointer-events-none">
        {/* Sticky Editorial Composition Frame — Independent Mobile vs Desktop Framing */}
        <div className="sticky top-0 h-dvh flex flex-col justify-between pt-20 pb-28 sm:pb-20 px-5 sm:px-8 lg:px-14 max-w-[1440px] mx-auto">
          {/* Top-row minimal movement indicator & hairline progress */}
          <div className="flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
            <div className="text-xs font-mono-data text-[#E8EAE2]/90 flex items-center gap-2.5">
              <span className="text-[#C5F64A] font-semibold tracking-wider">
                {currentMovement.roman} / V
              </span>
              <span aria-hidden="true" className="opacity-45">
                —
              </span>
              <span className="uppercase tracking-[0.14em]">{currentMovement.name}</span>
              <span className="hidden md:inline opacity-40" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-[#C9D7DC]">{currentMovement.contextTag}</span>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <div className="hidden sm:flex items-center gap-2" aria-hidden="true">
                <div className="w-20 h-px bg-[#E8EAE2]/25 overflow-hidden">
                  <div
                    className="h-full bg-[#C5F64A]"
                    style={{ width: `${Math.round(progress * 100)}%` }}
                  />
                </div>
                <span className="font-mono-data tabular-nums text-[#E8EAE2]/75 w-8 text-right">
                  {Math.round(progress * 100)}%
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = document.getElementById('ecossistema-modulos');
                  target?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-[#E8EAE2]/85 hover:text-[#C5F64A] underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                Ir aos módulos
              </button>
            </div>
          </div>

          {/* Editorial Headline & Contextual Content — Anchored to lower-third on mobile, sculpted left/right/center on desktop */}
          <div
            style={{
              opacity: sceneState.editorialOpacity,
              transform: `translate3d(0, ${sceneState.editorialShiftPx.toFixed(1)}px, 0)`,
            }}
            className={`mt-auto mb-2 sm:my-auto max-w-xl pointer-events-auto will-change-transform ${
              currentMovement.editorialAlign === 'right'
                ? 'sm:ml-auto text-left'
                : currentMovement.editorialAlign === 'center'
                  ? 'sm:mx-auto sm:text-center text-left'
                  : 'sm:mr-auto text-left'
            }`}
          >
            <h1
              className={
                currentMovement.id === 'origem'
                  ? 'headline-monumental text-[#F4F6F0] drop-shadow-[0_3px_24px_rgba(10,25,22,0.72)]'
                  : 'headline-chapter text-[#F4F6F0] drop-shadow-[0_3px_24px_rgba(10,25,22,0.72)]'
              }
            >
              {currentMovement.headline}
            </h1>

            <p
              className={`mt-3.5 sm:mt-5 text-sm sm:text-base lg:text-lg text-[#E8EAE2]/92 leading-relaxed drop-shadow-[0_2px_14px_rgba(10,25,22,0.88)] ${
                currentMovement.editorialAlign === 'center' ? 'sm:mx-auto max-w-lg' : 'max-w-lg'
              }`}
            >
              {currentMovement.supporting}
            </p>

            {/* Real Verified IBGE Factual Readout in Movements II & IV (explicitly separated from 3D conceptual scene) */}
            {(currentMovement.id === 'territorio' || currentMovement.id === 'inteligencia') &&
              verifiedFacts.length > 0 && (
                <div className="mt-4 pt-3.5 border-t border-[#E8EAE2]/20 grid grid-cols-3 gap-4 max-w-lg">
                  {verifiedFacts.map((fact) => (
                    <div key={fact.id}>
                      <div className="font-mono-data text-base sm:text-lg font-semibold text-[#C5F64A] tabular-nums">
                        {fact.formattedValue}
                      </div>
                      <div className="text-[11px] text-[#E8EAE2]/80 leading-snug mt-0.5 line-clamp-2">
                        {fact.title}
                      </div>
                    </div>
                  ))}
                  <div className="col-span-3 text-[11px] text-[#C9D7DC]/85">
                    Dados oficiais IBGE (Piloto RJ · ref. 2023) · Relevo 3D ao fundo é visualização conceitual.
                  </div>
                </div>
              )}

            {/* Layer detail readout when isolated in Movement III */}
            {currentMovement.id === 'camadas' && activeLayerDetail && (
              <div className="mt-4 bg-[#0E211D]/94 border border-[#C5F64A]/45 p-4 text-left max-w-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#C5F64A]">{activeLayerDetail.label}</span>
                  <button
                    type="button"
                    onClick={() => setIsolatedLayer(null)}
                    className="text-xs text-[#E8EAE2]/75 hover:text-[#E8EAE2] underline cursor-pointer"
                  >
                    Mostrar todas
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[#E8EAE2]/88 leading-relaxed">
                  {activeLayerDetail.description}
                </p>
                <p className="mt-1 text-[11px] text-[#A6BBC4]">{activeLayerDetail.legalBasis}</p>
              </div>
            )}

            {/* Movement-specific contextual CTAs */}
            <div
              className={`mt-5 sm:mt-7 flex flex-wrap items-center gap-3 ${
                currentMovement.editorialAlign === 'center' ? 'sm:justify-center justify-start' : 'justify-start'
              }`}
            >
              {currentMovement.id === 'origem' && (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToTimeline(0.28)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors cursor-pointer"
                  >
                    <span>Iniciar jornada</span>
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <Link
                    to="/atlas"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0E211D]/88 border border-[#E8EAE2]/35 text-[#E8EAE2] hover:bg-[#142D28] transition-colors"
                  >
                    <span>Explorar dados</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </>
              )}

              {currentMovement.id === 'territorio' && (
                <Link
                  to="/atlas?territory=33"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors"
                >
                  <span>Explorar no Atlas</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              )}

              {currentMovement.id === 'camadas' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDockCollapsed(false);
                      setDockTab('camadas');
                      if (!isolatedLayer) setIsolatedLayer('app');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4" aria-hidden="true" />
                    <span>Isolar camadas</span>
                  </button>
                  <Link
                    to="/saber"
                    className="px-4 py-2.5 text-sm font-medium bg-[#0E211D]/88 border border-[#E8EAE2]/35 text-[#E8EAE2] hover:bg-[#142D28] transition-colors"
                  >
                    Base regulatória (Saber)
                  </Link>
                </>
              )}

              {currentMovement.id === 'inteligencia' && (
                <>
                  <Link
                    to="/indicadores"
                    className="px-4 py-2 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors"
                  >
                    Indicadores
                  </Link>
                  <Link
                    to="/evolucao"
                    className="px-4 py-2 text-sm font-medium bg-[#0E211D]/90 border border-[#E8EAE2]/35 text-[#E8EAE2] hover:bg-[#142D28] transition-colors"
                  >
                    Evolução
                  </Link>
                  <Link
                    to="/consulta"
                    className="px-4 py-2 text-sm font-medium bg-[#0E211D]/90 border border-[#E8EAE2]/35 text-[#E8EAE2] hover:bg-[#142D28] transition-colors"
                  >
                    Consulta
                  </Link>
                  <Link
                    to="/dados"
                    className="px-4 py-2 text-sm font-medium bg-[#0E211D]/90 border border-[#E8EAE2]/35 text-[#E8EAE2] hover:bg-[#142D28] transition-colors"
                  >
                    Dados
                  </Link>
                </>
              )}

              {currentMovement.id === 'futuro' && (
                <>
                  <Link
                    to="/atlas"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors"
                  >
                    <span>Explorar a Terra CAR</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => scrollToTimeline(0)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#0E211D]/90 border border-[#E8EAE2]/35 text-[#E8EAE2] hover:bg-[#142D28] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Revisitar a jornada</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Subtle Editorial Scroll Cue on Opening Frame (disappears immediately upon scroll) */}
          <div className="hidden sm:flex items-center justify-between text-[11px] text-[#E8EAE2]/70">
            <span className="transition-opacity duration-500" style={{ opacity: showScrollCue ? 1 : 0 }}>
              Role para percorrer os cinco movimentos · Solução tecnológica independente
            </span>
            <span aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Collapsed by default for clean opening frame; zero backdrop-blur over WebGL) */}
      <div className="fixed bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(900px,94vw)] flex flex-col items-center pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          aria-expanded={!dockCollapsed}
          className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 text-[11px] font-medium bg-[#0E211D]/95 text-[#E8EAE2]/90 border border-[#E8EAE2]/22 hover:text-[#C5F64A] transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Controles da jornada · {currentMovement.roman}. {currentMovement.name}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ocultar controles</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full bg-[#0E211D]/96 border border-t-0 border-[#E8EAE2]/22 px-3 sm:px-4 py-2.5 text-xs text-[#E8EAE2]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E8EAE2]/12">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['capitulos', 'Movimentos'],
                    ['camadas', 'Camadas'],
                    ['bioma', 'Biomas (Conceitual)'],
                    ['qualidade', 'Qualidade'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDockTab(key)}
                    className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      dockTab === key
                        ? 'bg-[#C5F64A] text-[#142D28]'
                        : 'text-[#E8EAE2]/75 hover:text-[#E8EAE2]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                aria-pressed={soundEnabled}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs text-[#E8EAE2]/85 hover:text-[#C5F64A] transition-colors cursor-pointer whitespace-nowrap"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#C5F64A]" aria-hidden="true" />
                    <span>Som ambiente: Ligado</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Som ambiente: Desligado</span>
                  </>
                )}
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-1.5">
              {dockTab === 'capitulos' &&
                NARRATIVE_MOVEMENTS.map((m) => {
                  const active = currentMovement.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => scrollToTimeline(m.anchor)}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#004D32] text-[#C5F64A] border border-[#C5F64A]/60'
                          : 'bg-[#18221E] text-[#E8EAE2]/80 hover:bg-[#1E3A33]'
                      }`}
                    >
                      {m.roman}. {m.name}
                    </button>
                  );
                })}

              {dockTab === 'camadas' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsolatedLayer(null);
                      if (currentMovement.id !== 'camadas') scrollToTimeline(0.5);
                    }}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      isolatedLayer === null ? 'bg-[#C5F64A] text-[#142D28]' : 'bg-[#18221E] text-[#E8EAE2]/80'
                    }`}
                  >
                    Todas as camadas
                  </button>
                  {PARCEL_LAYERS.map((layer) => (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => {
                        setIsolatedLayer(layer.id);
                        if (currentMovement.id !== 'camadas') scrollToTimeline(0.5);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                        isolatedLayer === layer.id
                          ? 'bg-[#004D32] text-[#C5F64A] border border-[#C5F64A]/60'
                          : 'bg-[#18221E] text-[#E8EAE2]/80 hover:bg-[#1E3A33]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 inline-block shrink-0"
                        style={{ backgroundColor: layer.color }}
                        aria-hidden="true"
                      />
                      <span>{layer.label}</span>
                    </button>
                  ))}
                </>
              )}

              {dockTab === 'bioma' && (
                <>
                  {(Object.keys(BIOME_PRESETS) as BiomePreset[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setBiomePreset(key)}
                      className={`px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                        biomePreset === key
                          ? 'bg-[#C5F64A] text-[#142D28]'
                          : 'bg-[#18221E] text-[#E8EAE2]/80 hover:bg-[#1E3A33]'
                      }`}
                    >
                      {BIOME_PRESETS[key].name}
                    </button>
                  ))}
                  <span className="text-[11px] text-[#A6BBC4] ml-auto">
                    {BIOME_PRESETS[biomePreset].note}
                  </span>
                </>
              )}

              {dockTab === 'qualidade' && (
                <>
                  {(
                    [
                      ['high', 'Alta (Desktop)'],
                      ['standard', 'Padrão'],
                      ['light', 'Leve'],
                      ['fallback', 'Modo Acessível (Sem 3D)'],
                    ] as Array<[QualityProfile, string]>
                  ).map(([prof, label]) => (
                    <button
                      key={prof}
                      type="button"
                      onClick={() => setQualityProfile(prof)}
                      className={`px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                        qualityProfile === prof
                          ? 'bg-[#C5F64A] text-[#142D28]'
                          : 'bg-[#18221E] text-[#E8EAE2]/80 hover:bg-[#1E3A33]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Culmination Section — Seamless Editorial Transition into the 8 Analytical Modules */}
      <section
        id="ecossistema-modulos"
        className="relative z-20 bg-[#F6F6F0] text-[#171A17] border-t border-[#171A17]/15 py-20 lg:py-28 px-4 sm:px-6 lg:px-8 pb-32"
      >
        <div className="max-w-[1360px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pb-12 border-b border-[#171A17]/12">
            <div className="lg:col-span-8">
              <p className="text-xs font-mono-data text-[#004D32]">
                A Terra em Todas as Suas Dimensões · Solução Tecnológica Independente
              </p>
              <h2 className="headline-chapter mt-3 text-[#142D28]">
                Conhecer a terra. Transformar o futuro.
              </h2>
            </div>
            <div className="lg:col-span-4 lg:text-right space-y-3">
              <p className="text-sm text-[#434E46] leading-relaxed">
                Acesse diretamente os oito ambientes integrados de inteligência territorial, cartografia interativa,
                consultas granulares e conhecimento regulatório.
              </p>
              <div className="flex flex-wrap lg:justify-end gap-3">
                <Link
                  to="/atlas"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#142D28] text-[#E8EAE2] hover:bg-[#004D32] transition-colors"
                >
                  <span>Explorar a Terra CAR</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border border-[#171A17]/25 hover:bg-[#DFE9D4] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Revisitar a jornada</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#171A17]/12 border border-[#171A17]/12">
            {CORE_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.path}
                  to={mod.path}
                  className="group bg-[#FFFFFF] p-7 hover:bg-[#DFE9D4]/45 transition-colors flex flex-col justify-between min-h-[210px]"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono-data text-[#5C6860]">
                      <span>0{idx + 1}.</span>
                      <Icon className="w-4 h-4 text-[#004D32]" aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#142D28] mt-4 group-hover:text-[#004D32]">
                      {mod.name}
                    </h3>
                    <p className="mt-2 text-sm text-[#434E46] leading-relaxed">{mod.desc}</p>
                  </div>
                  <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#004D32]">
                    <span>Acessar {mod.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#5C6860]">
            <span>
              Território Piloto verificado: Estado do Rio de Janeiro (92 municípios IBGE) + 27 UFs do Brasil.
            </span>
            <div className="flex flex-wrap gap-4">
              <Link to="/metodologia" className="hover:text-[#004D32] underline">Metodologia</Link>
              <Link to="/transparencia" className="hover:text-[#004D32] underline">Transparência</Link>
              <Link to="/acessibilidade" className="hover:text-[#004D32] underline">Acessibilidade</Link>
              <Link to="/privacidade" className="hover:text-[#004D32] underline">Privacidade</Link>
              <Link to="/sobre" className="hover:text-[#004D32] underline">Sobre</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
