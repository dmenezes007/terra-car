import {Download, Share, X} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton({compact = false}: {compact?: boolean}) {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Never render a dead button: hide if already installed or unsupported on current browser
  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 bg-[#004D32] text-[#C5F64A] hover:bg-[#003b26] px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{compact ? 'Instalar' : 'Instalar PWA'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-primary)] px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Share className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{compact ? 'Instalar iOS' : 'Instalar no iOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border-strong)] p-6">
              <div className="flex items-start justify-between gap-4">
                <h2 id="ios-install-title" className="text-lg font-display font-semibold">
                  Instalar Terra CAR no iPhone ou iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fechar instruções"
                  className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[var(--text-secondary)] list-decimal pl-5">
                <li>
                  Toque no botão <strong className="text-[var(--text-primary)]">Compartilhar</strong>{' '}
                  na barra inferior do Safari.
                </li>
                <li>
                  Role as opções e selecione{' '}
                  <strong className="text-[var(--text-primary)]">Adicionar à Tela de Início</strong>.
                </li>
                <li>
                  Confirme em <strong className="text-[var(--text-primary)]">Adicionar</strong> para
                  abrir a Terra CAR em tela cheia com acesso rápido e suporte offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full bg-[#004D32] text-[#C5F64A] py-2.5 text-sm font-semibold min-h-[44px]"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
