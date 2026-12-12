export function AdminHead({ title, desc, children }: { title: string; desc?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight text-forest">{title}</h1>
        {desc && <p className="mt-1 max-w-2xl text-[14px] text-ink-2">{desc}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return <p role="status" className={`mb-5 rounded-2xl px-4 py-3 text-[14px] ${error ? "bg-red-50 text-red-700" : "bg-moss text-forest"}`}>{error || ok}</p>;
}
