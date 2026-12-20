import Image from "next/image";

export function PageHeader({ title, subtitle, logo }: { title: string; subtitle?: string; logo?: string }) {
  return (
    <header className="pt-safe bg-navy text-cream">
      <div className="flex items-center gap-4 px-5 pt-6 pb-4">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl leading-none tracking-wide">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-cream/70">{subtitle}</p>}
        </div>
        {logo && <Image src={logo} alt="" width={72} height={72} className="size-[72px] shrink-0 drop-shadow" />}
      </div>
      <div className="h-1 bg-crimson" />
    </header>
  );
}
