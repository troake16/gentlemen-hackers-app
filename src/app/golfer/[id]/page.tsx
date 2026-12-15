import { Suspense } from "react";
import type { Metadata } from "next";
import { GolferProfile } from "./golfer-profile";

export const metadata: Metadata = { title: "Golfer" };

export default function GolferPage() {
  return (
    <Suspense>
      <GolferProfile />
    </Suspense>
  );
}
