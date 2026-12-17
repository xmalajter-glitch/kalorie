import { Share, Smartphone, X } from 'lucide-react';

interface InstallBannerProps {
  onDismiss: () => void;
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export function InstallBanner({ onDismiss }: InstallBannerProps) {
  const ios = isIosDevice();

  return (
    <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl p-3.5 shadow-sm flex items-start gap-3">
      <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
        <Smartphone className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0 text-xs leading-relaxed">
        <div className="font-bold text-[13px]">Nainštaluj si Kalorik na iPhone</div>
        <p className="text-emerald-50 mt-0.5">
          {ios ? (
            <>
              V Safari klikni na ikonu{' '}
              <Share className="inline w-3.5 h-3.5 mx-0.5 -mt-0.5" />{' '}
              <strong>Zdieľať</strong> a vyber <strong>Pridať na plochu</strong>.
            </>
          ) : (
            <>
              Otvor túto stránku v iPhone cez Safari → <strong>Zdieľať</strong> →{' '}
              <strong>Pridať na plochu</strong> pre režim celej obrazovky.
            </>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Zavrieť tip"
        className="p-1 rounded-lg hover:bg-white/15 transition shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
