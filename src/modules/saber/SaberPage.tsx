import {useQuery} from '@tanstack/react-query';
import {ExternalLink, Search} from 'lucide-react';
import {useState} from 'react';
import {api} from '../../services/apiClient';

export function SaberPage() {
  const [searchText, setSearchText] = useState('');
  const [category, setCategory] = useState('Todas');
  const [selectedId, setSelectedId] = useState<string>('entenda-car');

  const knowledgeQuery = useQuery({
    queryKey: ['knowledge', searchText, category],
    queryFn: () => api.getKnowledge(searchText, category),
  });

  const articles = knowledgeQuery.data?.items || [];
  const categories = ['Todas', ...(knowledgeQuery.data?.categories || [])];
  const activeArticle = articles.find((a) => a.id === selectedId) || articles[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header className="pb-6 border-b border-[var(--border)]">
        <p className="font-mono text-xs text-[var(--text-muted)]">Módulo Saber · Pesquisa Regulatória Determinística</p>
        <h1 className="display-section mt-1">Conhecimento ambiental, jurídico e metodológico</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-3xl">
          Biblioteca determinística fundamentada na Lei nº 12.651/2012 (Código Florestal), Decretos nº
          7.830/2012 e 8.235/2014, Lei nº 14.932/2024 e referências cartográficas oficiais. Funciona de
          forma 100% independente de modelos generativos e não substitui parecer técnico ou decisão administrativa.
        </p>

        {/* Deterministic Search Bar & Thematic Filters */}
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar por lei, artigo, termo (ex.: APP, Reserva Legal, 14.932, LGPD, geodésica)..."
              aria-label="Pesquisar na biblioteca regulatória Saber"
              className="w-full border border-[var(--border-strong)] bg-[var(--surface)] pl-9 pr-3 py-2.5 text-xs min-h-[42px]"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs border transition-colors ${
                category === cat
                  ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32] font-semibold'
                  : 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      {/* Master-Detail Knowledge Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
          {articles.length === 0 && (
            <div className="p-6 text-xs text-[var(--text-muted)]">
              Nenhum verbete encontrado para &ldquo;{searchText}&rdquo;.
            </div>
          )}
          {articles.map((art) => {
            const selected = art.id === activeArticle?.id;
            return (
              <button
                key={art.id}
                type="button"
                onClick={() => setSelectedId(art.id)}
                className={`w-full text-left p-4 transition-colors ${
                  selected
                    ? 'bg-[var(--surface-subtle)]'
                    : 'hover:bg-[var(--bg)]'
                }`}
              >
                <p className="font-mono text-[11px] text-[#004D32] dark:text-[#C5F64A]">
                  {art.category} · {art.normativeSource}
                </p>
                <h2 className="mt-1 font-display text-base font-bold text-[var(--text-primary)]">
                  {art.title}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2">{art.summary}</p>
              </button>
            );
          })}
        </div>

        <article className="lg:col-span-7 border border-[var(--border-strong)] bg-[var(--surface)] p-6 sm:p-8 space-y-5">
          {activeArticle ? (
            <>
              <div>
                <p className="font-mono text-xs text-[#004D32] dark:text-[#C5F64A]">
                  {activeArticle.category} · {activeArticle.jurisdiction} · {activeArticle.reviewStatus}
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold">
                  {activeArticle.title}
                </h2>
                <p className="mt-2 text-sm font-medium text-[var(--text-secondary)]">
                  {activeArticle.summary}
                </p>
              </div>

              <div className="space-y-3 text-sm text-[var(--text-primary)] leading-relaxed border-t border-[var(--border)] pt-5">
                {activeArticle.body.map((paragraph, i) => (
                  <p key={i}>{paragraph}</p>
                ))}
              </div>

              {/* Normative Metadata Record */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[var(--surface-subtle)] border border-[var(--border)] p-4 text-xs">
                <div>
                  <dt className="font-mono text-[11px] text-[var(--text-muted)]">Fonte normativa</dt>
                  <dd className="mt-0.5 font-semibold">{activeArticle.normativeSource}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-[var(--text-muted)]">Dispositivos</dt>
                  <dd className="mt-0.5 font-mono">{activeArticle.legalArticles}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-[var(--text-muted)]">Última atualização</dt>
                  <dd className="mt-0.5 font-mono">{activeArticle.updatedAt}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] text-[var(--text-muted)]">Texto consolidado oficial</dt>
                  <dd className="mt-0.5">
                    <a
                      href={activeArticle.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#004D32] dark:text-[#C5F64A] underline font-medium"
                    >
                      <span>Consultar fonte oficial</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-mono text-[11px] text-[var(--text-muted)]">Limitações e aviso jurídico</dt>
                  <dd className="mt-0.5 text-[var(--text-secondary)]">{activeArticle.limitations}</dd>
                </div>
              </dl>

              {/* Cross-references */}
              {activeArticle.relatedIds.length > 0 && (
                <div className="pt-2">
                  <p className="font-mono text-[11px] text-[var(--text-muted)] mb-2">Referências cruzadas</p>
                  <div className="flex flex-wrap gap-2">
                    {activeArticle.relatedIds.map((rid) => {
                      const rel = articles.find((a) => a.id === rid);
                      if (!rel) return null;
                      return (
                        <button
                          key={rid}
                          type="button"
                          onClick={() => setSelectedId(rid)}
                          className="border border-[var(--border)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium"
                        >
                          {rel.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">Selecione um conteúdo à esquerda.</p>
          )}
        </article>
      </div>
    </div>
  );
}
