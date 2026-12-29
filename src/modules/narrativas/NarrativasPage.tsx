import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Compass, MapPin, Sparkles } from 'lucide-react';
import { terraCarApi } from '../../services/terraCarApi';
import { ClassificationText, ProvenanceDisclosure } from '../../components/ProvenanceDisclosure';
import type { EditorialNarrative, NarrativeChapter } from '../../types/terracar';

export const NarrativasPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [narratives, setNarratives] = useState<EditorialNarrative[]>([]);
  const [activeNarrative, setActiveNarrative] = useState<EditorialNarrative | null>(null);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    if (slug) {
      terraCarApi
        .getNarrativeBySlug(slug)
        .then((item) => {
          if (!active) return;
          setActiveNarrative(item);
          setActiveChapterIdx(0);
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Narrativa não encontrada.');
          setLoading(false);
        });
    } else {
      setActiveNarrative(null);
      terraCarApi
        .getNarratives()
        .then((res) => {
          if (!active) return;
          setNarratives(res.narratives);
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Falha ao carregar narrativas.');
          setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [slug]);

  // Reader View (/narrativas/:slug)
  if (slug) {
    if (loading) {
      return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-sm text-[#5C6860]">
          Carregando narrativa territorial...
        </div>
      );
    }

    if (error || !activeNarrative) {
      return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-sm text-[#991B1B] mb-4">{error ?? 'Narrativa não encontrada.'}</p>
          <Link to="/narrativas" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#004D32] hover:underline">
            <ArrowLeft className="w-4 h-4" />
            Voltar ao catálogo de narrativas
          </Link>
        </div>
      );
    }

    const currentChapter: NarrativeChapter = activeNarrative.chapters[activeChapterIdx] ?? activeNarrative.chapters[0];
    const hasPrev = activeChapterIdx > 0;
    const hasNext = activeChapterIdx < activeNarrative.chapters.length - 1;

    return (
      <article className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="mb-6">
          <Link
            to="/narrativas"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#434E46] hover:text-[#004D32]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar a Narrativas
          </Link>
        </div>

        <header className="pb-8 border-b border-[#171A17]/12 max-w-4xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5C6860] mb-3">
            <span className="font-semibold text-[#004D32]">{activeNarrative.category}</span>
            <span aria-hidden="true">·</span>
            <span>{activeNarrative.readingTimeMin} min de leitura</span>
            <span aria-hidden="true">·</span>
            <span>{activeNarrative.chapters.length} capítulos</span>
            <span aria-hidden="true">·</span>
            <ClassificationText classification={activeNarrative.classification} />
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#171A17] leading-[1.08]">
            {activeNarrative.title}
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#434E46] leading-relaxed">{activeNarrative.subtitle}</p>
          {activeNarrative.isFlagship3D && (
            <div className="mt-5">
              <Link
                to="/jornada"
                className="inline-flex items-center gap-2 text-sm font-medium text-white bg-[#004D32] hover:bg-[#003b26] px-4 py-2.5 rounded-lg transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                Abrir versão tridimensional interativa
              </Link>
            </div>
          )}
        </header>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Chapter Index Rail */}
          <nav aria-label="Capítulos da narrativa" className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5C6860] mb-3">
              Roteiro editorial
            </p>
            <ol className="divide-y divide-[#171A17]/10 border-t border-b border-[#171A17]/10">
              {activeNarrative.chapters.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      onClick={() => setActiveChapterIdx(idx)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`w-full text-left py-3.5 px-2 transition-colors cursor-pointer flex items-start gap-3 ${
                        isActive ? 'bg-[#004D32]/6 text-[#004D32]' : 'text-[#434E46] hover:text-[#171A17]'
                      }`}
                    >
                      <span className="font-mono text-xs tabular-nums pt-0.5 opacity-70">
                        {String(ch.index).padStart(2, '0')}
                      </span>
                      <span className="min-w-0">
                        <span className={`block text-sm ${isActive ? 'font-semibold' : 'font-medium'}`}>
                          {ch.title}
                        </span>
                        <span className="block text-xs text-[#5C6860] mt-0.5 line-clamp-2">{ch.headline}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* All chapters accessible summary toggle link */}
            <div className="mt-6 pt-4 border-t border-[#171A17]/10 text-xs text-[#5C6860] space-y-2">
              <p className="font-semibold text-[#171A17]">Exploração conectada</p>
              <div className="flex flex-col gap-1.5">
                <Link to="/atlas" className="text-[#004D32] hover:underline inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  Inspecionar recortes no Atlas
                </Link>
                <Link to="/consulta" className="text-[#004D32] hover:underline inline-flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  Consultar dados tabulares da região
                </Link>
              </div>
            </div>
          </nav>

          {/* Active Chapter Stage */}
          <section className="lg:col-span-8 bg-white border border-[#171A17]/12 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-[#5C6860] pb-4 border-b border-[#171A17]/10">
                <span className="font-mono tabular-nums">
                  CAPÍTULO {String(currentChapter.index).padStart(2, '0')} /{' '}
                  {String(activeNarrative.chapters.length).padStart(2, '0')}
                </span>
                <span>Referência: {currentChapter.sourceRef}</span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171A17] mt-5 leading-tight">
                {currentChapter.headline}
              </h2>

              <p className="mt-4 text-base text-[#2F3832] leading-relaxed">{currentChapter.body}</p>

              {/* Highlight Metric Block */}
              {currentChapter.highlightMetric && (
                <div className="mt-6 pt-5 border-t border-[#171A17]/10 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <p className="text-xs text-[#5C6860]">{currentChapter.highlightMetric.label}</p>
                    <p className="font-display text-3xl sm:text-4xl font-bold text-[#004D32] tabular-nums mt-1">
                      {currentChapter.highlightMetric.value}
                      {currentChapter.highlightMetric.unit && (
                        <span className="text-base font-medium text-[#434E46] ml-1.5">
                          {currentChapter.highlightMetric.unit}
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <ClassificationText classification={currentChapter.highlightMetric.classification} />
                  </div>
                </div>
              )}

              {/* Spatial Reference & Accessible Description */}
              <div className="mt-6 pt-4 border-t border-[#171A17]/10 bg-[#F7F8F3] rounded-lg p-4 space-y-2 text-xs text-[#434E46]">
                <p className="font-semibold text-[#171A17]">Descrição espacial e alternativa acessível</p>
                <p>{currentChapter.accessibilityAlt}</p>
                {currentChapter.coordinates && (
                  <p className="font-mono text-[#5C6860] tabular-nums">
                    Coordenada de referência (EPSG:4326): {currentChapter.coordinates[1].toFixed(4)}°,{' '}
                    {currentChapter.coordinates[0].toFixed(4)}°
                    {currentChapter.zoom ? ` · Zoom sugerido ${currentChapter.zoom}` : ''}
                  </p>
                )}
              </div>
            </div>

            {/* Chapter Stepper */}
            <div className="mt-8 pt-4 border-t border-[#171A17]/12 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() => setActiveChapterIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#171A17] disabled:opacity-35 hover:text-[#004D32] cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" />
                Capítulo anterior
              </button>
              <button
                type="button"
                disabled={!hasNext}
                onClick={() => setActiveChapterIdx((i) => Math.min(activeNarrative.chapters.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#004D32] disabled:opacity-35 hover:underline cursor-pointer disabled:cursor-not-allowed"
              >
                Próximo capítulo
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </div>

        <div className="mt-10">
          <ProvenanceDisclosure provenance={activeNarrative.provenance} />
        </div>
      </article>
    );
  }

  // Catalog View (/narrativas)
  const categories = ['Todas', ...Array.from(new Set(narratives.map((n) => n.category)))];
  const filtered =
    selectedCategory === 'Todas' ? narratives : narratives.filter((n) => n.category === selectedCategory);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <header className="pb-8 border-b border-[#171A17]/12 max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
          Narrativas territoriais
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#171A17] mt-2 leading-[1.08]">
          Leituras guiadas do território brasileiro
        </h1>
        <p className="mt-3 text-base text-[#434E46] leading-relaxed">
          Reportagens estruturadas em capítulos JSON auditáveis que conectam legislação ambiental, dados oficiais do
          IBGE, transparência pública e desafios reais de engenharia territorial.
        </p>
      </header>

      {/* Category Filter Bar */}
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#171A17]/10 pb-3">
        {categories.map((cat) => {
          const active = cat === selectedCategory;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`text-sm pb-1 transition-colors cursor-pointer ${
                active
                  ? 'font-semibold text-[#004D32] border-b-2 border-[#004D32]'
                  : 'text-[#5C6860] hover:text-[#171A17]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {loading && <p className="py-10 text-sm text-[#5C6860]">Carregando catálogo editorial...</p>}
      {error && <p className="py-10 text-sm text-[#991B1B]">{error}</p>}

      {!loading && !error && (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {filtered.map((item) => (
            <article
              key={item.slug}
              className="bg-white border border-[#171A17]/12 rounded-xl p-6 flex flex-col justify-between hover:border-[#004D32]/40 transition-colors"
            >
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5C6860]">
                  <span className="font-semibold text-[#004D32]">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.chapters.length} capítulos</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.readingTimeMin} min</span>
                  <span aria-hidden="true">·</span>
                  <ClassificationText classification={item.classification} />
                </div>

                <h2 className="font-display text-2xl font-bold text-[#171A17] mt-3 leading-snug">
                  <Link to={`/narrativas/${item.slug}`} className="hover:text-[#004D32] transition-colors">
                    {item.title}
                  </Link>
                </h2>

                <p className="mt-2 text-sm text-[#434E46] leading-relaxed">{item.summary}</p>
              </div>

              <div className="mt-6 pt-4 border-t border-[#171A17]/10 flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={`/narrativas/${item.slug}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#004D32] hover:underline"
                >
                  <BookOpen className="w-4 h-4" />
                  Ler narrativa
                </Link>
                {item.isFlagship3D && (
                  <Link
                    to="/jornada"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#434E46] hover:text-[#004D32]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Abrir em 3D
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default NarrativasPage;
