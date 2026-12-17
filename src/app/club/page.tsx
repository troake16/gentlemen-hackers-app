import type { Metadata } from "next";
import { ClubRoster } from "@/components/club-roster";
import { ClubTabs } from "@/components/club-tabs";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Club" };

export default function ClubPage() {
  return (
    <div>
      <PageHeader title="The Club" subtitle="The Gentlemen Hackers, est. 2015" />
      <ClubTabs />
      <ClubRoster />
    </div>
  );
}
