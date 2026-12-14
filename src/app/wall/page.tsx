import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Clubhouse" };

export default function WallPage() {
  return (
    <div>
      <PageHeader title="Clubhouse" subtitle="Trash talk, photos and live score updates" />
      <p className="px-5 py-8 text-center text-ink/60">Coming soon: the wall goes live once sign-in is connected.</p>
    </div>
  );
}
