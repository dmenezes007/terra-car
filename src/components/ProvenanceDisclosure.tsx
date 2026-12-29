import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import type { DataClassification, ProvenanceMetadata } from '../types/terracar';

const CLASSIFICATION_LABELS: Record<DataClassification, { label: string; tone: string }> = {
  official: { label: 'Dado oficial verificado', tone: 'text-[#004D32]' },
  derived: { label: 'Indicador derivado', tone: 'text-[#142D28]' },
  historical: { label: 'Série histórica', tone: 'text-[#299FC8]' },
  demonstration: { label: 'Dado de demonstração (não oficial)', tone: 'text-[#9A5B00]' },
  conceptual: { label: 'Visualização conceitual', tone: 'text-[#434E46]' },
  third_party_authorized: { label: 'Dado de terceiro autorizado', tone: 'text-[#004D32]' },
  unverified: { label: 'Importação em quarentena (não oficial)', tone: 'text-[#9A5B00]' },
  unavailable: { label: 'Fonte indisponível', tone: 'text-[#991B1B]' },
};

export function ClassificationText({
  classification,
  dark = false,
}: {
  classification: DataClassification;
  dark?: boolean;
}) {
  const info = CLASSIFICATION_LABELS[classification];
  const colorClass = dark
    ? classification === 'demonstration' || classification === 'unverified'
      ? 'text-[#FFB43B]'
      : classification === 'official' || classification === 'third_party_authorized'
        ? 'text-[#C5F64A]'
        : 'text-[#E8EAE2]/80'
    : info.tone;

  return <span className={`text-xs font-medium ${colorClass}`}>{info.label}</span>;
}

interface ProvenanceBarProps {
  provenance: ProvenanceMetadata;
  compact?: boolean;
}

export const ProvenanceDisclosure: React.FC<ProvenanceBarProps> = ({ provenance, compact = false }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className={`border-t border-[#171A17]/12 ${compact ? 'pt-2.5 mt-3' : 'pt-3.5 mt-5'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6860]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <ClassificationText classification={provenance.classification} />
          <span aria-hidden="true">·</span>
          <span>Fonte: {provenance.institution}</span>
          <span aria-hidden="true">·</span>
          <span>Ref.: {provenance.referenceDate}</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#004D32] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{open ? 'Ocultar proveniência' : 'Ver proveniência e limitações'}</span>
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {open && (
        <dl className="mt-3 pt-3 border-t border-[#171A17]/8 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5 text-xs text-[#434E46]">
          <div>
            <dt className="font-semibold text-[#171A17]">Conjunto de dados</dt>
            <dd className="mt-0.5">{provenance.dataset} ({provenance.version})</dd>
          </div>
          <div>
            <dt className="font-semibold text-[#171A17]">Licença e obtenção</dt>
            <dd className="mt-0.5">
              {provenance.license} — obtido em {new Date(provenance.retrievedAt).toLocaleDateString('pt-BR')}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-[#171A17]">Metodologia e transformações</dt>
            <dd className="mt-0.5">
              {provenance.methodology}
              {provenance.transformations.length > 0 && (
                <span className="block mt-1 text-[#5C6860]">
                  Transformações: {provenance.transformations.join(' · ')}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-[#171A17]">Limitações de interpretação</dt>
            <dd className="mt-0.5">
              {provenance.limitations.join(' ')}
              <a
                href={provenance.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 ml-2 text-[#004D32] font-medium hover:underline"
              >
                Fonte oficial
                <ExternalLink className="w-3 h-3" />
              </a>
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
};
