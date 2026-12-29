import React, { useEffect, useState } from 'react';
import { BookMarked, ExternalLink, Scale, Search } from 'lucide-react';
import { terraCarApi } from '../../services/terraCarApi';
import type { RegulatoryEntry } from '../../types/terracar';

const DIAGRAM_LAYERS = [
  {
    id: 'perimetro',
    label: 'Perímetro do imóvel rural',
    law: 'Lei 12.651/2012, art. 29 · Decreto 7.830/2012',
    desc: 'Polígono contínuo que delimita a propriedade ou posse rural cadastrada no SICAR. Serve de referência para cálculo de módulos fiscais e sobreposições.',
    color: '#171A17',
  },
  {
    id: 'app',
    label: 'Área de Preservação Permanente (APP)',
    law: 'Lei 12.651/2012, arts. 4º a 9º',
    desc: 'Faixas marginais de cursos d’água, nascentes, topos de morro e encostas acima de 45° protegidas pela função ecológica de preservar recursos hídricos e solo.',
    color: '#299FC8',
  },
  {
    id: 'rl',
    label: 'Reserva Legal (RL)',
    law: 'Lei 12.651/2012, art. 12',
    desc: 'Parcela de cobertura de vegetação nativa obrigatória no interior do imóvel: 80% na Amazônia Legal (floresta), 35% no Cerrado amazônico e 20% nas demais regiões (incluindo Mata Atlântica/RJ).',
    color: '#004D32',
  },
  {
    id: 'consolidada',
    label: 'Área Rural Consolidada',
    law: 'Lei 12.651/2012, art. 3º, IV e art. 61-A',
    desc: 'Área do imóvel com ocupação antrópica preexistente a 22 de julho de 2008, com edificações, benfeitorias ou atividades agrossilvipastoris sujeitas a regras de recomposição escalonada.',
    color: '#FFB43B',
  },
];

export const SaberPage: React.FC = () => {
  const [query, setQuery] = useState<string>('');
  const [topic, setTopic] = useState<string>('Todos');
  const [topics, setTopics] = useState<string[]>(['Todos']);
  const [entries, setEntries] = useState<RegulatoryEntry[]>([]);
  const [disclaimer, setDisclaimer] = useState<string>('');
  const [selectedLayerId, setSelectedLayerId] = useState<string>('rl');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      terraCarApi
        .searchKnowledge(query.trim() || undefined, topic)
        .then((res) => {
          if (controller.signal.aborted) return;
          setEntries(res.entries);
          setTopics(['Todos', ...res.topics]);
          setDisclaimer(res.disclaimer);
          setLoading(false);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : 'Falha ao consultar a base normativa.');
          setLoading(false);
        });
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, topic]);

  const activeDiagramLayer = DIAGRAM_LAYERS.find((l) => l.id === selectedLayerId) ?? DIAGRAM_LAYERS[0];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <header className="pb-8 border-b border-[#171A17]/12 max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
          Saber · Base normativa e conceitual
        </p>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#171A17] mt-2 leading-[1.08]">
          Código Florestal, CAR e metodologia explicados com rigor
        </h1>
        <p className="mt-3 text-base text-[#434E46] leading-relaxed">
          Consulta determinística fundamentada na legislação federal vigente e na documentação técnica pública, sem uso
          de geração probabilística de texto jurídico.
        </p>
      </header>

      {/* Legal Disclaimer */}
      {disclaimer && (
        <div className="mt-6 bg-white border border-[#171A17]/12 rounded-xl p-4 flex items-start gap-3 text-xs text-[#434E46]">
          <Scale className="w-4 h-4 text-[#004D32] shrink-0 mt-0.5" />
          <p>{disclaimer}</p>
        </div>
      )}

      {/* Interactive Explanatory SVG Diagram of Forest Code Layers */}
      <section className="mt-8 bg-white border border-[#171A17]/12 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start gap-8">
          <div className="lg:w-7/12">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004D32]">
              Diagrama conceitual interativo
            </p>
            <h2 className="font-display text-2xl font-bold text-[#171A17] mt-1">
              Anatomia espacial das camadas do Código Florestal
            </h2>
            <p className="text-xs text-[#5C6860] mt-1">
              Visualização conceitual — selecione uma camada abaixo ou clique diretamente no esquema para ler o
              enquadramento legal.
            </p>

            <div className="mt-4 bg-[#F7F8F3] border border-[#171A17]/10 rounded-lg p-4">
              <svg
                viewBox="0 0 600 300"
                role="img"
                aria-label="Diagrama esquemático de um imóvel rural com perímetro, Área de Preservação Permanente ribeirinha, Reserva Legal florestada e Área Rural Consolidada."
                className="w-full h-auto"
              >
                {/* Property Perimeter */}
                <polygon
                  points="45,45 545,35 560,260 35,255"
                  fill="#EDEFE7"
                  stroke="#171A17"
                  strokeWidth={selectedLayerId === 'perimetro' ? 3.5 : 1.8}
                  strokeDasharray="6 4"
                  className="cursor-pointer transition-all"
                  onClick={() => setSelectedLayerId('perimetro')}
                />
                {/* Consolidated Productive Area */}
                <polygon
                  points="62,135 335,125 320,242 54,240"
                  fill="#FFB43B"
                  fillOpacity={selectedLayerId === 'consolidada' ? 0.55 : 0.28}
                  stroke="#B46900"
                  strokeWidth={selectedLayerId === 'consolidada' ? 2.5 : 1}
                  className="cursor-pointer transition-all"
                  onClick={() => setSelectedLayerId('consolidada')}
                />
                {/* Legal Reserve */}
                <polygon
                  points="355,55 530,50 540,240 340,240"
                  fill="#004D32"
                  fillOpacity={selectedLayerId === 'rl' ? 0.72 : 0.42}
                  stroke="#004D32"
                  strokeWidth={selectedLayerId === 'rl' ? 2.5 : 1}
                  className="cursor-pointer transition-all"
                  onClick={() => setSelectedLayerId('rl')}
                />
                {/* APP Riparian Buffer */}
                <path
                  d="M 50 92 Q 185 68, 315 104 T 552 88"
                  fill="none"
                  stroke="#299FC8"
                  strokeWidth={selectedLayerId === 'app' ? 26 : 18}
                  strokeOpacity={selectedLayerId === 'app' ? 0.5 : 0.26}
                  strokeLinecap="round"
                  className="cursor-pointer transition-all"
                  onClick={() => setSelectedLayerId('app')}
                />
                {/* River centerline */}
                <path
                  d="M 50 92 Q 185 68, 315 104 T 552 88"
                  fill="none"
                  stroke="#0E7490"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
                <text x="68" y="66" fontSize="11" fill="#171A17" fontWeight="600">
                  Perímetro do imóvel
                </text>
                <text x="155" y="75" fontSize="11" fill="#0E7490" fontWeight="700">
                  APP (faixa marginal)
                </text>
                <text x="115" y="192" fontSize="12" fill="#7A4500" fontWeight="700">
                  Área Rural Consolidada
                </text>
                <text x="382" y="158" fontSize="12" fill="#FFFFFF" fontWeight="700">
                  Reserva Legal
                </text>
              </svg>
            </div>
          </div>

          <div className="lg:w-5/12 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5C6860] mb-3">
                Selecionar camada
              </p>
              <div className="divide-y divide-[#171A17]/10 border-t border-b border-[#171A17]/10">
                {DIAGRAM_LAYERS.map((layer) => {
                  const active = layer.id === selectedLayerId;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => setSelectedLayerId(layer.id)}
                      className={`w-full text-left py-2.5 px-2 flex items-center gap-2.5 text-sm cursor-pointer transition-colors ${
                        active ? 'font-semibold text-[#004D32] bg-[#004D32]/6' : 'text-[#434E46] hover:text-[#171A17]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: layer.color }}
                        aria-hidden="true"
                      />
                      <span>{layer.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5">
                <p className="text-xs font-mono text-[#004D32]">{activeDiagramLayer.law}</p>
                <h3 className="font-display text-lg font-bold text-[#171A17] mt-1">{activeDiagramLayer.label}</h3>
                <p className="text-sm text-[#434E46] mt-2 leading-relaxed">{activeDiagramLayer.desc}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deterministic Search & Topic Filter */}
      <section className="mt-10">
        <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#5C6860] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por lei, sigla ou conceito (ex.: APP, LGPD, SIRGAS, módulo fiscal, 14.932)..."
              aria-label="Buscar na base normativa e conceitual"
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#171A17]/20 rounded-lg text-[#171A17] placeholder:text-[#5C6860] focus:outline-none focus:border-[#004D32]"
            />
          </div>
          <p className="text-xs text-[#5C6860] tabular-nums">
            {loading ? 'Pesquisando...' : `${entries.length} verbete(s) encontrado(s)`}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#171A17]/10 pb-3">
          {topics.map((t) => {
            const active = t === topic;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTopic(t)}
                className={`text-sm pb-1 transition-colors cursor-pointer ${
                  active
                    ? 'font-semibold text-[#004D32] border-b-2 border-[#004D32]'
                    : 'text-[#5C6860] hover:text-[#171A17]'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        {error && <p className="mt-6 text-sm text-[#991B1B]">{error}</p>}

        {!loading && !error && entries.length === 0 && (
          <div className="mt-8 bg-white border border-[#171A17]/12 rounded-xl p-8 text-center text-sm text-[#5C6860]">
            Nenhum verbete encontrado para os termos informados. Tente buscar por &ldquo;Reserva Legal&rdquo;,
            &ldquo;SICAR&rdquo;, &ldquo;SIRGAS&rdquo; ou &ldquo;LGPD&rdquo;.
          </div>
        )}

        <div className="mt-6 space-y-5">
          {entries.map((entry) => (
            <article key={entry.id} className="bg-white border border-[#171A17]/12 rounded-xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6860]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-[#004D32]">{entry.topic}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.jurisdiction}</span>
                  <span aria-hidden="true">·</span>
                  <span>{entry.reviewStatus}</span>
                </div>
                <span className="font-mono text-[#171A17]">{entry.legalProvision}</span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171A17] mt-2.5 flex items-start gap-2">
                <BookMarked className="w-5 h-5 text-[#004D32] shrink-0 mt-1" />
                <span>{entry.title}</span>
              </h2>

              <p className="mt-2 text-sm font-medium text-[#2F3832]">{entry.summary}</p>
              <p className="mt-3 text-sm text-[#434E46] leading-relaxed">{entry.body}</p>

              <div className="mt-4 pt-4 border-t border-[#171A17]/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#5C6860]">
                <div>
                  <span className="font-semibold text-[#171A17]">Fonte oficial:</span> {entry.officialSource} (ref.{' '}
                  {entry.referenceDate})
                </div>
                <div className="md:text-right">
                  <a
                    href={entry.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#004D32] font-medium hover:underline"
                  >
                    Consultar referência oficial
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <div className="md:col-span-2 text-[#5C6860]">
                  <span className="font-semibold text-[#171A17]">Limitações:</span> {entry.limitations}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

export default SaberPage;
