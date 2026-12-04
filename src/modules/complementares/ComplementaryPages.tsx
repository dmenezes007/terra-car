import {useQuery} from '@tanstack/react-query';
import {ArrowRight, Trash2} from 'lucide-react';
import {Link} from 'react-router-dom';
import {PWAInstallButton} from '../../components/PWAInstallButton';
import {usePreferences} from '../../hooks/usePreferences';
import {formatDateTimePtBr} from '../../lib/format';
import {api} from '../../services/apiClient';

export function FavoritosPage() {
  const {favorites, toggleFavorite, recentQueries, removeRecentQuery} = usePreferences();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="pb-6 border-b border-[var(--border)]">
        <p className="font-mono text-xs text-[var(--text-muted)]">Armazenamento local (sem conta obrigatória)</p>
        <h1 className="display-section mt-1">Favoritos e consultas salvas</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Todos os seus territórios favoritos e consultas reproduzíveis permanecem exclusivamente no seu
          navegador, respeitando Privacy by Design.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold">Territórios favoritos ({favorites.length})</h2>
          {favorites.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Nenhum território favoritado ainda. Clique em um município ou UF no Atlas e toque na estrela para salvar.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {favorites.map((fav) => (
                <li key={fav.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <Link
                      to={`/atlas?territory=${encodeURIComponent(fav.id)}`}
                      className="text-sm font-semibold hover:underline"
                    >
                      {fav.nome} {fav.ufSigla ? `(${fav.ufSigla})` : ''}
                    </Link>
                    <p className="font-mono text-[11px] text-[var(--text-muted)]">
                      IBGE {fav.codigoIbge} · Salvo em {formatDateTimePtBr(fav.savedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(fav)}
                    aria-label={`Remover ${fav.nome} dos favoritos`}
                    className="p-2 text-[var(--text-muted)] hover:text-[#B42318]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold">Consultas salvas ({recentQueries.length})</h2>
          {recentQueries.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Nenhuma consulta salva localmente. Use o botão &ldquo;Salvar consulta&rdquo; no módulo Consulta.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {recentQueries.map((q) => (
                <li key={q.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <Link to={q.urlPath} className="text-sm font-semibold hover:underline inline-flex items-center gap-1">
                      <span>{q.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <p className="font-mono text-[11px] text-[var(--text-muted)]">{q.paramsSummary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRecentQuery(q.id)}
                    aria-label="Remover consulta salva"
                    className="p-2 text-[var(--text-muted)] hover:text-[#B42318]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function PreferenciasPage() {
  const {prefs, toggleTheme, toggleReduceMotion, toggleLowDataMode} = usePreferences();

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <header className="pb-6 border-b border-[var(--border)]">
        <p className="font-mono text-xs text-[var(--text-muted)]">Preferências locais, PWA e Acessibilidade (WCAG 2.2 AA / eMAG)</p>
        <h1 className="display-section mt-1">Preferências e acessibilidade</h1>
      </header>

      <div className="border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Aparência (Tema claro / escuro)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tema claro como padrão editorial; modo escuro com contraste compensado disponível a qualquer momento.
            </p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold min-h-[42px] whitespace-nowrap"
          >
            {prefs.theme === 'light' ? 'Ativar escuro' : 'Ativar claro'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Reduzir animações (Terra Motion)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Desativa transições editoriais, animações SVG e reprodução automática temporal (respeita também prefers-reduced-motion).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.reduceMotion}
            onClick={toggleReduceMotion}
            className={`px-4 py-2 text-xs font-semibold border min-h-[42px] whitespace-nowrap ${
              prefs.reduceMotion ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]' : 'border-[var(--border-strong)]'
            }`}
          >
            {prefs.reduceMotion ? 'Redução ativa' : 'Ativar redução'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Modo de baixo consumo de dados</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Desativa o carregamento de tiles cartográficos externos no Atlas, mantendo apenas as malhas vetoriais leves da API local.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.lowDataMode}
            onClick={toggleLowDataMode}
            className={`px-4 py-2 text-xs font-semibold border min-h-[42px] whitespace-nowrap ${
              prefs.lowDataMode ? 'bg-[#004D32] text-[#C5F64A] border-[#004D32]' : 'border-[var(--border-strong)]'
            }`}
          >
            {prefs.lowDataMode ? 'Baixo consumo ativo' : 'Ativar modo leve'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Instalação como Progressive Web App (PWA)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Quando suportado pelo navegador (Android/Desktop/iOS Safari), o botão ao lado inicia a instalação ou exibe o passo a passo.
            </p>
          </div>
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
}

export function SobrePage() {
  const metaQuery = useQuery({
    queryKey: ['metadata'],
    queryFn: () => api.getMetadata(),
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="pb-6 border-b border-[var(--border)]">
        <p className="font-mono text-xs text-[var(--text-muted)]">Transparência, Governança, Metodologia e Alinhamento InovaCAR</p>
        <h1 className="display-section mt-1">Sobre a Terra CAR</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
          {metaQuery.data?.product.disclaimer}
        </p>
      </header>

      {/* InovaCAR Traceability Matrix (Section 42) */}
      <section className="border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <h2 className="font-display text-xl font-bold">Matriz de rastreabilidade — InovaCAR (Desafio 3)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="font-mono text-[11px] text-[var(--text-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="py-2 pr-4">Critério do Edital</th>
                <th className="py-2 px-4">Funcionalidade</th>
                <th className="py-2 px-4">Componente Técnico</th>
                <th className="py-2 pl-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {metaQuery.data?.inovaCarTraceability.map((row, idx) => (
                <tr key={idx}>
                  <td className="py-3 pr-4 font-semibold">{row.criterion}</td>
                  <td className="py-3 px-4 text-[var(--text-secondary)]">{row.feature}</td>
                  <td className="py-3 px-4 font-mono text-[11px]">{row.component}</td>
                  <td className="py-3 pl-4 font-mono text-[#004D32] dark:text-[#C5F64A] whitespace-nowrap">
                    {row.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Privacy & Methodology */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
        <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2">
          <h2 className="font-display text-base font-bold">Privacidade e Segurança (Privacy by Design)</h2>
          <p className="text-[var(--text-secondary)]">
            O acesso aos dados públicos é aberto e não exige cadastro. A aplicação não executa consultas por
            CPF ou CNPJ, não exibe dados pessoais de titulares rurais, utiliza allowlist rigorosa contra SSRF
            nas verificações externas e remove automaticamente atributos pessoais em importações GeoJSON.
          </p>
        </section>

        <section className="border border-[var(--border)] bg-[var(--surface)] p-5 space-y-2">
          <h2 className="font-display text-base font-bold">Sustentabilidade Financeira e Independência</h2>
          <p className="text-[var(--text-secondary)]">
            Toda a pilha tecnológica é aberta (React, Node.js, MapLibre GL JS, OpenFreeMap, Apache ECharts,
            Turf.js, PostgreSQL/PostGIS, Martin), sem dependência obrigatória de Google Maps, Mapbox ou APIs
            generativas pagas. Estimativas detalhadas por estágio (Protótipo, Piloto Municipal, Piloto Estadual
            e Expansão Nacional) constam em <code className="font-mono">docs/DEPLOYMENT.md</code>.
          </p>
        </section>
      </div>
    </div>
  );
}
