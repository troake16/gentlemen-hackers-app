import { Suspense } from "react";
import type { Metadata } from "next";
import { ScoreEntry } from "./score-entry";

export const metadata: Metadata = { title: "Enter Scores" };

/** The header lives in ScoreEntry: it shrinks into the scoring bar once a group is open, so a whole hole fits on one screen. */
export default function ScorePage() {
  return (
    <Suspense>
      <ScoreEntry />
    </Suspense>
  );
}
