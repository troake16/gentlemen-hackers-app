export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="pt-safe bg-navy text-cream">
      <div className="px-5 pt-6 pb-4">
        <h1 className="font-display text-4xl leading-none tracking-wide">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-cream/70">{subtitle}</p>}
      </div>
      <div className="h-1 bg-crimson" />
    </header>
  );
}
