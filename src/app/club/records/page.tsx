import type { Metadata } from "next";
import { ClubTabs } from "@/components/club-tabs";
import { PageHeader } from "@/components/page-header";
import { RecordBook } from "@/components/record-book";

export const metadata: Metadata = { title: "Record Book" };

export default function RecordBookPage() {
  return (
    <div>
      <PageHeader title="Record Book" subtitle="All-time club records" />
      <ClubTabs />
      <RecordBook />
    </div>
  );
}
