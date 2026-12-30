import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Newspaper } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PushCard } from "@/components/push-card";
import { Wall } from "./wall";

export const metadata: Metadata = { title: "Clubhouse" };

export default function WallPage() {
  return (
    <div>
      <PageHeader title="Clubhouse" subtitle="Trash talk, photos and live score updates" />
      <div className="px-4 pt-4">
        <Link href="/news" className="mb-3 flex h-12 items-center gap-2 rounded-xl border border-navy/20 bg-white px-4 font-semibold text-navy">
          <Newspaper className="size-5" /> <span className="flex-1">All news articles</span> <ChevronRight className="size-5" />
        </Link>
        <PushCard hideWhenOn />
      </div>
      <Wall />
    </div>
  );
}
