import { Suspense } from "react";
import type { Metadata } from "next";
import { TripResults } from "./trip-results";

export const metadata: Metadata = { title: "Trip Results" };

export default function TripResultsPage() {
  return (
    <Suspense>
      <TripResults />
    </Suspense>
  );
}
