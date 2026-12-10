import { useState } from 'react';
import { X, Copy, Check, Send, MessageCircle, Share2, ImageDown, Link2 } from 'lucide-react';
import { useSettingsStore } from '../../store/settingsStore';
import { t } from '../../i18n';
import {
  copyText, canNativeShare, nativeShare, telegramShareUrl, whatsappShareUrl, downloadBlob,
} from '../../utils/share';

interface Props {
  title: string;
  description?: string;
  url: string;
  /** Message sent along with the link (Telegram / WhatsApp / native share) */
  text: string;
  /** Optional: produces a PNG result card */
  makeImage?: () => Promise<Blob | null>;
  imageName?: string;
  onClose: () => void;
}

export function ShareModal({ title, description, url, text, makeImage, imageName = 'natija.png', onClose }: Props) {
  const { language } = useSettingsStore();
  const [copied, setCopied] = useState<'link' | 'text' | null>(null);
  const [busy, setBusy] = useState(false);

  const doCopy = async (what: 'link' | 'text') => {
    const ok = await copyText(what === 'link' ? url : `${text}\n${url}`);
    if (ok) {
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    }
  };

  const doNative = async () => {
    setBusy(true);
    let files: File[] | undefined;
    if (makeImage) {
      const blob = await makeImage();
      if (blob) files = [new File([blob], imageName, { type: 'image/png' })];
    }
    await nativeShare({ title, text, url, files });
    setBusy(false);
  };

  const doImage = async () => {
    if (!makeImage) return;
    setBusy(true);
    const blob = await makeImage();
    if (blob) downloadBlob(blob, imageName);
    setBusy(false);
  };

  const btn = 'flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold border transition-all duration-200 active:scale-[.98]';

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="relative w-full max-w-md rounded-3xl bg-[#0b1024] border border-slate-700/60 shadow-2xl p-5 md:p-6 animate-bounce-in"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-500 hover:text-slate-200 hover:bg-white/5" aria-label={t(language, 'close')}>
          <X size={18} />
        </button>

        <div className="flex items-center gap-2.5 mb-1.5 pr-8">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center">
            <Share2 size={17} className="text-indigo-300" />
          </div>
          <h3 className="font-black text-lg text-white">{title}</h3>
        </div>
        {description && <p className="text-xs text-slate-500 leading-relaxed mb-4">{description}</p>}

        {/* Link box */}
        <div className="flex items-center gap-2 p-2 pl-3 rounded-2xl bg-slate-900/80 border border-slate-700/60 mb-3">
          <Link2 size={14} className="text-slate-500 shrink-0" />
          <input
            readOnly
            value={url}
            onFocus={e => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-300 outline-none"
          />
          <button
            onClick={() => doCopy('link')}
            className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            {copied === 'link' ? <Check size={13} /> : <Copy size={13} />}
            {copied === 'link' ? t(language, 'copied') : t(language, 'copy')}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a href={telegramShareUrl(url, text)} target="_blank" rel="noopener noreferrer"
            className={`${btn} border-sky-500/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20`}>
            <Send size={15} /> Telegram
          </a>
          <a href={whatsappShareUrl(url, text)} target="_blank" rel="noopener noreferrer"
            className={`${btn} border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20`}>
            <MessageCircle size={15} /> WhatsApp
          </a>
          <button onClick={() => doCopy('text')}
            className={`${btn} border-slate-700/60 bg-slate-800/50 text-slate-300 hover:bg-slate-800`}>
            {copied === 'text' ? <Check size={15} /> : <Copy size={15} />}
            {copied === 'text' ? t(language, 'copied') : t(language, 'copyWithText')}
          </button>
          {canNativeShare() ? (
            <button onClick={doNative} disabled={busy}
              className={`${btn} border-violet-500/30 bg-violet-500/10 text-violet-300 hover:bg-violet-500/20 disabled:opacity-50`}>
              <Share2 size={15} /> {t(language, 'moreApps')}
            </button>
          ) : makeImage ? (
            <button onClick={doImage} disabled={busy}
              className={`${btn} border-violet-500/30 bg-violet-500/10 text-violet-300 hover:bg-violet-500/20 disabled:opacity-50`}>
              <ImageDown size={15} /> {t(language, 'saveImage')}
            </button>
          ) : null}
          {makeImage && canNativeShare() && (
            <button onClick={doImage} disabled={busy}
              className={`${btn} col-span-2 border-slate-700/60 bg-slate-800/50 text-slate-300 hover:bg-slate-800 disabled:opacity-50`}>
              <ImageDown size={15} /> {t(language, 'saveImage')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
