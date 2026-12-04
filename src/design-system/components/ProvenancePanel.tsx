import {ChevronDown, ChevronUp, ExternalLink} from 'lucide-react';
import {useState} from 'react';
import {formatDatePtBr} from '../../lib/format';
import type {DataStatus, Provenance} from '../../types/api';

function statusColorClass(status: DataStatus): string {
  switch (status) {
    case 'Dado oficial':
      return 'text-[#004D32] dark:text-[#7CE39E]';
    case 'Dado derivado':
      return 'text-[#1D6E8F] dark:text-[#6BC5E8]';
    case 'Dado de demonstração':
      return 'text-[#8A4B08] dark:text-[#FFB43B]';
    case 'Dado indisponível':
      return 'text-[#667067] dark:text-[#9BA59B]';
    default:
      return 'text-[var(--text-secondary)]';
  }
}

export function ProvenanceInline({
  status,
  source,
  referenceDate,
}: {
  status: DataStatus;
  source: string;
  referenceDate: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
      <span className={`font-mono font-medium ${statusColorClass(status)}`}>{status}</span>
      <span aria-hidden="true">·</span>
      <span>{source}</span>
      <span aria-hidden="true">·</span>
      <span className="font-mono tabular-nums">Ref. {referenceDate}</span>
    </div>
  );
}

export function ProvenancePanel({
  provenance,
  compact = false,
}: {
  provenance: Provenance;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border-t border-[var(--border)] pt-3 mt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ProvenanceInline
          status={provenance.status}
          source={provenance.institution}
          referenceDate={provenance.referenceDate}
        />
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:underline whitespace-nowrap shrink-0 min-h-[32px]"
          aria-expanded={expanded}
        >
          <span>{expanded ? 'Ocultar metodologia' : 'Metadados e metodologia'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!compact && !expanded && (
        <p className="mt-1.5 text-[var(--text-muted)] line-clamp-1">{provenance.dataset}</p>
      )}

      {expanded && (
        <dl className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2.5 bg-[var(--surface-subtle)] p-3.5 border border-[var(--border)]">
          <div>
            <dt className="font-mono text-[11px] text-[var(--text-muted)]">Conjunto de dados</dt>
            <dd className="mt-0.5 text-[var(--text-primary)]">{provenance.dataset}</dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] text-[var(--text-muted)]">Versão / Obtenção</dt>
            <dd className="mt-0.5 text-[var(--text-primary)] tabular-nums">
              {provenance.version} · Obtido em {formatDatePtBr(provenance.retrievedAt)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] text-[var(--text-muted)]">Licença</dt>
            <dd className="mt-0.5 text-[var(--text-primary)]">{provenance.license}</dd>
          </div>
          <div>
            <dt className="font-mono text-[11px] text-[var(--text-muted)]">Fonte oficial</dt>
            <dd className="mt-0.5">
              <a
                href={provenance.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#004D32] dark:text-[#C5F64A] underline"
              >
                <span>Acessar referência institucional</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </dd>
          </div>
          <div className="md:col-span-2">
            <dt className="font-mono text-[11px] text-[var(--text-muted)]">Metodologia</dt>
            <dd className="mt-0.5 text-[var(--text-primary)]">{provenance.methodology}</dd>
          </div>
          {provenance.limitations.length > 0 && (
            <div className="md:col-span-2">
              <dt className="font-mono text-[11px] text-[var(--text-muted)]">Limitações interpretativas</dt>
              <dd className="mt-0.5 text-[var(--text-secondary)]">
                {provenance.limitations.join(' ')}
              </dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );
}
