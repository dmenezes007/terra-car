import {useQuery} from '@tanstack/react-query';
import {ArrowRight, MapPin} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ProvenancePanel} from '../../design-system/components/ProvenancePanel';
import {NarrativeIllustration} from '../../design-system/illustrations/TerraIllustrations';
import {api} from '../../services/apiClient';

export function NarrativasPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const storiesQuery = useQuery({
    queryKey: ['narratives'],
    queryFn: () => api.getNarratives(),
  });

  const stories = storiesQuery.data?.items || [];
  const requestedSlug = searchParams.get('story');
  const activeStory =
    stories.find((s) => s.slug === requestedSlug) || stories[0];

  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const chapterRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    setActiveChapterIdx(0);
  }, [activeStory?.id]);

  // Accessible IntersectionObserver scrollytelling (works smoothly even with animations off)
  useEffect(() => {
    if (!activeStory || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.getAttribute('data-chapter-idx'));
            if (Number.isFinite(idx)) setActiveChapterIdx(idx);
          }
        }
      },
      {rootMargin: '-30% 0px -45% 0px', threshold: 0.1}
    );

    chapterRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [activeStory]);

  const activeChapter = activeStory?.chapters[activeChapterIdx] || activeStory?.chapters[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="pb-6 border-b border-[var(--border)]">
        <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Narrativas · Jornalismo de dados territorial</p>
        <h1 className="display-section mt-1">Histórias orientadas por evidências</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-2xl">
          Motor modular de narrativas estruturadas em JSON, integrando texto editorial, ilustrações vetoriais
          autorais, enquadramento cartográfico e referências normativas — totalmente funcional mesmo com
          animações desativadas.
        </p>

        {/* Story selector tabs */}
        <div className="mt-5 flex flex-wrap gap-2">
          {stories.map((story) => {
            const isCurrent = story.id === activeStory?.id;
            return (
              <button
                key={story.id}
                type="button"
                onClick={() => setSearchParams({story: story.slug})}
                className={`px-4 py-2.5 text-xs font-semibold border text-left transition-colors min-h-[42px] ${
                  isCurrent
                    ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]'
                    : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-strong)]'
                }`}
              >
                {story.title}
              </button>
            );
          })}
        </div>
      </header>

      {activeStory && activeChapter && (
        <article className="space-y-6">
          <div className="border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8">
            <p className="font-mono text-xs text-[var(--text-muted)]">
              {activeStory.category} · {activeStory.readingTimeMin} min de leitura · Atualizado em {activeStory.updatedAt}
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {activeStory.title}
            </h2>
            <p className="mt-3 text-base text-[var(--text-secondary)] max-w-3xl leading-relaxed">
              {activeStory.subtitle}
            </p>
          </div>

          {/* 2-Column Scrollytelling Canvas: Left Chapters / Right Sticky Visual Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-6">
              {activeStory.chapters.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <section
                    key={ch.id}
                    ref={(el) => {
                      chapterRefs.current[idx] = el;
                    }}
                    data-chapter-idx={idx}
                    onClick={() => setActiveChapterIdx(idx)}
                    className={`border p-6 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-[var(--border-strong)] bg-[var(--surface)]'
                        : 'border-[var(--border)] bg-[var(--bg)] opacity-85 hover:opacity-100'
                    }`}
                  >
                    <p className="font-mono text-xs text-[#004D32] dark:text-[#C5F64A]">
                      Capítulo {ch.index} de {String(activeStory.chapters.length).padStart(2, '0')}
                    </p>
                    <h3 className="mt-2 font-display text-xl font-bold">{ch.title}</h3>
                    <p className="mt-3 text-sm text-[var(--text-secondary)] leading-relaxed">{ch.body}</p>

                    {ch.highlightMetric && (
                      <div className="mt-4 pt-4 border-t border-[var(--border)]">
                        <p className="font-mono text-[11px] text-[var(--text-muted)]">
                          {ch.highlightMetric.label}
                        </p>
                        <p className="mt-1 font-display text-xl font-bold">{ch.highlightMetric.value}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                          {ch.highlightMetric.status} · {ch.highlightMetric.source}
                        </p>
                      </div>
                    )}

                    <p className="mt-4 text-[11px] font-mono text-[var(--text-muted)]">
                      Referência: {ch.reference}
                    </p>
                  </section>
                );
              })}
            </div>

            {/* Sticky Editorial Visual Stage */}
            <aside className="lg:col-span-6 lg:sticky lg:top-20 border border-[var(--border-strong)] bg-[var(--surface)] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3 text-xs font-mono">
                <span>Cena {activeChapter.index} · {activeChapter.title}</span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {activeChapter.mapView.center[1].toFixed(2)}°, {activeChapter.mapView.center[0].toFixed(2)}°
                </span>
              </div>

              <div className="bg-[var(--bg)] border border-[var(--border)] p-4">
                <NarrativeIllustration type={activeChapter.illustration} altText={activeChapter.altText} />
              </div>

              <p className="text-xs text-[var(--text-secondary)]">{activeChapter.altText}</p>

              {/* Chapter Quick Jump Buttons (Keyboard accessible) */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
                <div className="flex gap-1.5">
                  {activeStory.chapters.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setActiveChapterIdx(idx)}
                      className={`px-2.5 py-1.5 font-mono text-xs border ${
                        idx === activeChapterIdx
                          ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]'
                          : 'border-[var(--border)]'
                      }`}
                    >
                      {c.index}
                    </button>
                  ))}
                </div>

                <Link
                  to={`/atlas?lng=${activeChapter.mapView.center[0]}&lat=${activeChapter.mapView.center[1]}&z=${activeChapter.mapView.zoom}${
                    activeChapter.mapView.highlightId ? `&territory=${activeChapter.mapView.highlightId}` : ''
                  }`}
                  className="inline-flex items-center gap-1.5 bg-[#004D32] text-[#C5F64A] px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Abrir recorte no Atlas</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </aside>
          </div>

          <div className="border border-[var(--border)] bg-[var(--surface)] p-5">
            <ProvenancePanel provenance={activeStory.provenance} />
          </div>
        </article>
      )}
    </div>
  );
}
