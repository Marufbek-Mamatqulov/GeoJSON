// "Geografik metodik o'yinlar" bo'limi: buyurtmachi bergan EduGame Studio Pro
// HTML fayli (public/metodik.html) hech o'zgarishsiz, to'liq ekranda ochiladi.
// Header (h-16) ostidagi butun joyni egallaydi.

interface Props {
  /** Shu HTML'ning o'z ulashish havolasi (#play=…), bo'lsa o'yin darhol ochiladi */
  playHash?: string | null;
}

export function MethodicFrame({ playHash }: Props) {
  const src = `${import.meta.env.BASE_URL}metodik.html${playHash ?? ''}`;
  return (
    <div className="fixed left-0 right-0 bottom-0 top-16 bg-white">
      <iframe
        src={src}
        title="Geografik metodik o'yinlar"
        className="w-full h-full border-0 block"
        allow="fullscreen; clipboard-write; autoplay"
        allowFullScreen
      />
    </div>
  );
}
