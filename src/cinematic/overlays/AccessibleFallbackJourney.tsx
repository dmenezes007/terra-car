import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers, RotateCcw } from 'lucide-react';
import { CORE_MODULES } from '../../app/AppShell';
import { NARRATIVE_MOVEMENTS, PARCEL_LAYERS, type ParcelLayerInfo } from '../timeline/narrativeTimeline';

interface AccessibleFallbackProps {
  onEnable3D?: () => void;
  webglUnavailable?: boolean;
}

export const AccessibleFallbackJourney: React.FC<AccessibleFallbackProps> = ({
  onEnable3D,
  webglUnavailable = false,
}) => {
  const [selectedLayer, setSelectedLayer] = useState<ParcelLayerInfo['id']>('reserva_legal');
  const activeLayerObj = PARCEL_LAYERS.find((l) => l.id === selectedLayer) || PARCEL_LAYERS[0];

  return (
    <div className="bg-[#142D28] text-[#E8EAE2] pt-20 pb-24">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top accessibility & fallback context bar */}
        <div className="pb-6 border-b border-[#E8EAE2]/15 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-[#E8EAE2]/75">
            {webglUnavailable
              ? 'Modo acessível estático ativo (WebGL indisponível neste dispositivo) · Conteúdo integral preservado'
              : 'Modo de movimento reduzido ativo · Narrativa editorial sem animações contínuas'}
          </div>
          {!webglUnavailable && onEnable3D && (
            <button
              type="button"
              onClick={onEnable3D}
              className="px-3 py-1.5 text-xs font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors cursor-pointer"
            >
              Ativar experiência 3D interativa
            </button>
          )}
        </div>

        {/* Five Movements in Semantic Editorial Rhythm */}
        <div className="divide-y divide-[#E8EAE2]/12">
          {NARRATIVE_MOVEMENTS.map((mov) => (
            <section key={mov.id} id={`movimento-${mov.id}`} className="py-14 lg:py-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7">
                  <div className="text-xs font-mono-data text-[#C5F64A] tracking-wider">
                    Movimento {mov.roman} · {mov.name}
                  </div>
                  {mov.roman === 'I' ? (
                    <h1 className="headline-monumental mt-3 text-[#E8EAE2]">{mov.headline}</h1>
                  ) : (
                    <h2 className="headline-chapter mt-3 text-[#E8EAE2]">{mov.headline}</h2>
                  )}
                  <p className="mt-5 text-base sm:text-lg text-[#E8EAE2]/82 leading-relaxed max-w-2xl">
                    {mov.supporting}
                  </p>
                  <p className="mt-3 text-xs text-[#A6BBC4]">{mov.contextTag}</p>

                  {/* Contextual movement actions */}
                  <div className="mt-7 flex flex-wrap gap-3">
                    {mov.id === 'origem' && (
                      <Link
                        to="/atlas"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors"
                      >
                        Explorar dados
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    )}
                    {mov.id === 'territorio' && (
                      <Link
                        to="/atlas?territory=33"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border border-[#C5F64A] text-[#C5F64A] hover:bg-[#C5F64A] hover:text-[#142D28] transition-colors"
                      >
                        Explorar no Atlas
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    )}
                    {mov.id === 'camadas' && (
                      <Link
                        to="/saber"
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border border-[#E8EAE2]/40 text-[#E8EAE2] hover:bg-[#E8EAE2]/10 transition-colors"
                      >
                        Conhecer as camadas
                        <Layers className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    )}
                    {mov.id === 'inteligencia' && (
                      <>
                        <Link to="/indicadores" className="px-4 py-2 text-sm font-medium bg-[#E8EAE2]/10 hover:bg-[#E8EAE2]/20 transition-colors">
                          Indicadores
                        </Link>
                        <Link to="/evolucao" className="px-4 py-2 text-sm font-medium bg-[#E8EAE2]/10 hover:bg-[#E8EAE2]/20 transition-colors">
                          Evolução
                        </Link>
                        <Link to="/consulta" className="px-4 py-2 text-sm font-medium bg-[#E8EAE2]/10 hover:bg-[#E8EAE2]/20 transition-colors">
                          Consulta
                        </Link>
                        <Link to="/dados" className="px-4 py-2 text-sm font-medium bg-[#E8EAE2]/10 hover:bg-[#E8EAE2]/20 transition-colors">
                          Dados
                        </Link>
                      </>
                    )}
                    {mov.id === 'futuro' && (
                      <>
                        <Link
                          to="/atlas"
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#C5F64A] text-[#142D28] hover:bg-[#d6fa77] transition-colors"
                        >
                          Explorar a Terra CAR
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => window.scrollTo({ top: 0 })}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border border-[#E8EAE2]/30 text-[#E8EAE2] hover:bg-[#E8EAE2]/10 transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                          Revisitar a jornada
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Bespoke Architectural SVG Exploded Layer Diagram for Movement III */}
                {mov.id === 'camadas' && (
                  <div className="lg:col-span-5 bg-[#18221E] border border-[#E8EAE2]/15 p-5">
                    <svg
                      viewBox="0 0 360 250"
                      role="img"
                      aria-label="Diagrama esquemático em camadas da parcela territorial: terreno, hidrografia, vegetação, APP, Reserva Legal e perímetro."
                      className="w-full h-auto"
                    >
                      {PARCEL_LAYERS.map((layer, idx) => {
                        const yOff = 195 - idx * 30;
                        const isSelected = layer.id === selectedLayer;
                        return (
                          <g
                            key={layer.id}
                            onClick={() => setSelectedLayer(layer.id)}
                            className="cursor-pointer"
                          >
                            <polygon
                              points={`180,${yOff - 28} 315,${yOff} 180,${yOff + 28} 45,${yOff}`}
                              fill={layer.color}
                              fillOpacity={isSelected ? 0.52 : 0.16}
                              stroke={isSelected ? '#C5F64A' : layer.color}
                              strokeWidth={isSelected ? 2.4 : 1.2}
                            />
                            <text
                              x="180"
                              y={yOff + 4}
                              textAnchor="middle"
                              fill="#E8EAE2"
                              fontSize="11"
                              fontWeight={isSelected ? '600' : '400'}
                            >
                              {layer.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {PARCEL_LAYERS.map((layer) => (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => setSelectedLayer(layer.id)}
                          className={`px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            selectedLayer === layer.id
                              ? 'bg-[#C5F64A] text-[#142D28]'
                              : 'bg-[#E8EAE2]/10 text-[#E8EAE2]/80 hover:bg-[#E8EAE2]/20'
                          }`}
                        >
                          {layer.label}
                        </button>
                      ))}
                    </div>
                    <div className="mt-4 pt-3 border-t border-[#E8EAE2]/12 text-xs text-[#E8EAE2]/85 space-y-1">
                      <div className="font-semibold text-[#C5F64A]">{activeLayerObj.label}</div>
                      <p>{activeLayerObj.description}</p>
                      <p className="text-[#A6BBC4]">{activeLayerObj.legalBasis}</p>
                    </div>
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>

        {/* Complete 8-Module Editorial Index */}
        <section className="mt-8 pt-12 border-t border-[#E8EAE2]/15">
          <h2 className="headline-section text-[#E8EAE2]">Ecossistema Terra CAR — Oito Módulos</h2>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E8EAE2]/15 border border-[#E8EAE2]/15">
            {CORE_MODULES.map((mod, idx) => (
              <Link
                key={mod.path}
                to={mod.path}
                className="bg-[#142D28] p-6 hover:bg-[#1C3B34] transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-mono-data text-[#C5F64A]">0{idx + 1}.</div>
                  <h3 className="font-display text-2xl font-semibold text-[#E8EAE2] mt-2">{mod.name}</h3>
                  <p className="mt-2 text-sm text-[#E8EAE2]/75 leading-relaxed">{mod.desc}</p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#C5F64A]">
                  Abrir módulo
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
