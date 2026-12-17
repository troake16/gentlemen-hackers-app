import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ScoreEntry } from "./score-entry";

export const metadata: Metadata = { title: "Enter Scores" };

export default function ScorePage() {
  return (
    <div>
      <PageHeader title="Enter Scores" subtitle="Gross strokes, hole by hole" />
      <Suspense>
        <ScoreEntry />
      </Suspense>
    </div>
  );
}
