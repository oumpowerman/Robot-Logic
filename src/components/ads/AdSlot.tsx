import React, { useEffect, useRef, useState } from 'react';
import { Megaphone } from 'lucide-react';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export interface AdSlotProps {
  /** Override VITE_ADSENSE_CLIENT (e.g., ca-pub-xxxxxxxxxxxxxxxx) */
  adClient?: string;
  /** Override VITE_ADSENSE_HINT_SLOT (e.g., 1234567890) */
  adSlot?: string;
  /** AdSense data-ad-format attribute */
  adFormat?: 'auto' | 'rectangle' | 'horizontal';
  /** Visual sizing preset for modal vs compact post-unlock banner */
  variant?: 'rectangle' | 'compact';
  /** Optional custom script/network mount callback for non-AdSense providers */
  onMountCustomAd?: (container: HTMLDivElement) => void | (() => void);
  /** Optional label for sponsor disclosure */
  disclosureLabel?: string;
}

const ADSENSE_SCRIPT_ATTR = 'data-robologic-adsense';

function ensureAdSenseScriptLoaded(client: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(false);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[${ADSENSE_SCRIPT_ATTR}="true"]`
    );
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve(true);
        return;
      }
      if (existing.dataset.failed === 'true') {
        resolve(false);
        return;
      }
      existing.addEventListener('load', () => resolve(true), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      client
    )}`;
    script.setAttribute(ADSENSE_SCRIPT_ATTR, 'true');
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true';
        resolve(true);
      },
      { once: true }
    );
    script.addEventListener(
      'error',
      () => {
        script.dataset.failed = 'true';
        resolve(false);
      },
      { once: true }
    );
    document.head.appendChild(script);
  });
}

export const AdSlot: React.FC<AdSlotProps> = ({
  adClient,
  adSlot,
  adFormat = 'auto',
  variant = 'rectangle',
  onMountCustomAd,
  disclosureLabel = 'พื้นที่โฆษณา',
}) => {
  const envClient = (import.meta.env.VITE_ADSENSE_CLIENT as string | undefined)?.trim() || '';
  const envSlot = (import.meta.env.VITE_ADSENSE_HINT_SLOT as string | undefined)?.trim() || '';

  const resolvedClient = (adClient ?? envClient).trim();
  const resolvedSlot = (adSlot ?? envSlot).trim();
  const hasAdSenseConfig = Boolean(resolvedClient && resolvedSlot);

  const customHostRef = useRef<HTMLDivElement>(null);
  const pushedRef = useRef(false);
  const [adLoadFailed, setAdLoadFailed] = useState(false);

  // Mode B: Custom third-party ad network mount hook
  useEffect(() => {
    if (!onMountCustomAd || !customHostRef.current) return;
    const cleanup = onMountCustomAd(customHostRef.current);
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [onMountCustomAd]);

  // Mode A: Google AdSense safe single-push loader (StrictMode-safe)
  useEffect(() => {
    if (!hasAdSenseConfig || onMountCustomAd) return;
    let cancelled = false;
    pushedRef.current = false;
    setAdLoadFailed(false);

    ensureAdSenseScriptLoaded(resolvedClient).then((loaded) => {
      if (cancelled) return;
      if (!loaded) {
        setAdLoadFailed(true);
        return;
      }
      if (pushedRef.current) return;
      pushedRef.current = true;
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        setAdLoadFailed(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hasAdSenseConfig, onMountCustomAd, resolvedClient, resolvedSlot]);

  const minHeightClass = variant === 'compact' ? 'min-h-[96px]' : 'min-h-[250px]';

  return (
    <div className="w-full flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
        <span>{disclosureLabel}</span>
        <span>{variant === 'compact' ? 'Banner Responsive' : '300 × 250 / Responsive'}</span>
      </div>

      <div
        data-ad-slot-container="true"
        className={`w-full ${minHeightClass} rounded-2xl border border-[#DCE4F5] bg-[#F8FAFF] overflow-hidden flex items-center justify-center relative`}
      >
        {onMountCustomAd ? (
          <div ref={customHostRef} className="w-full h-full flex items-center justify-center" />
        ) : hasAdSenseConfig && !adLoadFailed ? (
          <ins
            className="adsbygoogle"
            style={{
              display: 'block',
              width: '100%',
              minHeight: variant === 'compact' ? '96px' : '250px',
            }}
            data-ad-client={resolvedClient}
            data-ad-slot={resolvedSlot}
            data-ad-format={adFormat}
            data-full-width-responsive="true"
          />
        ) : (
          <div className="w-full h-full px-5 py-4 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-white border border-[#DCE4F5] flex items-center justify-center text-[#5658E5]">
              <Megaphone className="w-5 h-5" />
            </div>

            <div className="space-y-0.5 max-w-xs">
              <p className="text-sm font-bold text-slate-800">
                พื้นที่โฆษณาและผู้สนับสนุน (Ad Slot Ready)
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {adLoadFailed
                  ? 'ไม่สามารถโหลดสคริปต์โฆษณาได้ในขณะนี้ ระบบยังคงนับถอยหลังเพื่อปลดล็อกคำใบ้ให้ตามปกติ'
                  : 'รองรับ Google AdSense หรือสคริปต์โฆษณาภายนอก พร้อมแสดงผลอัตโนมัติเมื่อตั้งค่ารหัสโฆษณา'}
              </p>
            </div>

            {variant === 'rectangle' && !adLoadFailed && (
              <p className="text-[11px] font-mono text-slate-400 pt-1">
                VITE_ADSENSE_CLIENT · VITE_ADSENSE_HINT_SLOT
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
