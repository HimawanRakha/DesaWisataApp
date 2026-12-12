/** Centang ala WhatsApp: satu = tersimpan di HP, dua hijau = sudah terkirim ke server. */
export default function SyncTicks({ pending, withLabel = false }: { pending: boolean; withLabel?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1" title={pending ? "Tersimpan di HP, menunggu sinyal" : "Sudah terkirim ke koperasi"}>
      <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden className={pending ? "text-ink-3" : "text-forest-3"}>
        <path d="M1 6.5 4.5 10 11 2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        {!pending && <path className="tick-in origin-center" d="M6.5 7.6 9 10 15.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      {withLabel && <span className={`text-[12px] font-medium ${pending ? "text-ink-3" : "text-forest-3"}`}>{pending ? "Tersimpan di HP" : "Terkirim"}</span>}
    </span>
  );
}
