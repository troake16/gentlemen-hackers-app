import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Wall } from "./wall";

export const metadata: Metadata = { title: "Clubhouse" };

export default function WallPage() {
  return (
    <div>
      <PageHeader title="Clubhouse" subtitle="Trash talk, photos and live score updates" />
      <Wall />
    </div>
  );
}
