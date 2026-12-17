import type { Metadata } from "next";
import { AccountCard } from "@/components/account-card";
import { ClubRoster } from "@/components/club-roster";
import { PageHeader } from "@/components/page-header";
import { PushCard } from "@/components/push-card";
import { RecordBook } from "@/components/record-book";
import { TripArchive } from "@/components/trip-archive";

export const metadata: Metadata = { title: "Club" };

export default function ClubPage() {
  return (
    <div>
      <PageHeader title="The Club" subtitle="Members, record book and trip archive" />
      <section className="px-4 pt-5">
        <AccountCard />
        <div className="mt-3">
          <PushCard />
        </div>
      </section>
      <ClubRoster />
      <RecordBook />
      <TripArchive />
    </div>
  );
}
