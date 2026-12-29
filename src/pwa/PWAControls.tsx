import React, { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'dark' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) return null;

  const baseClass =
    variant === 'light'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E8EAE2] border border-[#E8EAE2]/30 hover:bg-[#E8EAE2]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#004D32] border border-[#004D32]/30 hover:bg-[#DFE9D4]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Instalar aplicativo</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={baseClass}
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isIOS ? 'Instalar no iOS' : 'Instalar PWA'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142D28]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-[#F6F6F0] text-[#171A17] border border-[#171A17]/20 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="pwa-guide-title" className="font-display text-xl font-semibold text-[#142D28]">
              Instalar Terra CAR como aplicativo
            </h2>
            <p className="mt-3 text-sm text-[#434E46] leading-relaxed">
              O Terra CAR opera como Progressive Web App (PWA) com suporte offline para dados públicos em cache.
              Não é necessário acesso à App Store ou Google Play.
            </p>
            <ol className="mt-4 space-y-2 text-sm text-[#171A17] list-decimal list-inside">
              {isIOS ? (
                <>
                  <li>Toque no ícone <strong>Compartilhar</strong> na barra do Safari.</li>
                  <li>Role as opções e selecione <strong>Adicionar à Tela de Início</strong>.</li>
                  <li>Confirme tocando em <strong>Adicionar</strong>.</li>
                </>
              ) : (
                <>
                  <li>Abra o menu do navegador ou clique no ícone de instalação na barra de endereços.</li>
                  <li>Selecione <strong>Instalar Terra CAR</strong> para execução em janela independente.</li>
                </>
              )}
            </ol>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-semibold bg-[#142D28] text-[#E8EAE2] hover:bg-[#004D32] transition-colors cursor-pointer"
              >
                Fechar instruções
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 bg-[#142D28] text-[#E8EAE2] border border-[#C5F64A]/40 px-4 py-2.5 text-xs font-medium"
    >
      <WifiOff className="w-4 h-4 text-[#FFB43B]" aria-hidden="true" />
      <span>Modo offline — exibindo informações públicas em cache local.</span>
    </div>
  );
};
