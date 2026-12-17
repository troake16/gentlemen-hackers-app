import type { Metadata } from "next";
import { ClubTabs } from "@/components/club-tabs";
import { PageHeader } from "@/components/page-header";
import { TripArchive } from "@/components/trip-archive";

export const metadata: Metadata = { title: "Trip Archive" };

export default function TripArchivePage() {
  return (
    <div>
      <PageHeader title="Trip Archive" subtitle="Every trip, newest first" />
      <ClubTabs />
      <TripArchive />
    </div>
  );
}
