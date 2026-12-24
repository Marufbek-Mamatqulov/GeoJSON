// "Geografik metodik o'yinlar" bo'limi: buyurtmachi bergan EduGame Studio Pro
// HTML fayli (public/metodik.html) to'liq ekranda ochiladi.
// Header (h-16) ostidagi butun joyni egallaydi. Til va ovoz sayt sarlavhasidagi
// tugmalar orqali boshqariladi: sozlamalar iframe'ga postMessage bilan yuboriladi
// (HTML ichida o'zining til/ovoz tugmalari bu holatda yashiriladi).

import { useCallback, useEffect, useRef } from 'react';
import { useSettingsStore } from '../../store/settingsStore';

interface Props {
  /** Shu HTML'ning o'z ulashish havolasi (#play=…), bo'lsa o'yin darhol ochiladi */
  playHash?: string | null;
}

export function MethodicFrame({ playHash }: Props) {
  const src = `${import.meta.env.BASE_URL}metodik.html${playHash ?? ''}`;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const { language, uzNewLatin, soundEnabled } = useSettingsStore();

  const sendSettings = useCallback(() => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    const lang = language === 'uz' && uzNewLatin ? 'uz_lat' : language;
    win.postMessage({ type: 'geoapp-settings', lang, muted: !soundEnabled }, window.location.origin);
  }, [language, uzNewLatin, soundEnabled]);

  useEffect(() => { sendSettings(); }, [sendSettings]);

  // HTML tayyor bo'lganini bildirsa ham sozlamalarni qayta yuboramiz
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.source !== frameRef.current?.contentWindow) return;
      if (ev.data && ev.data.type === 'metodik-ready') sendSettings();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [sendSettings]);

  return (
    <div className="fixed left-0 right-0 bottom-0 top-16 bg-white">
      <iframe
        ref={frameRef}
        src={src}
        onLoad={sendSettings}
        title="Geografik metodik o'yinlar"
        className="w-full h-full border-0 block"
        allow="fullscreen; clipboard-write; autoplay"
        allowFullScreen
      />
    </div>
  );
}
