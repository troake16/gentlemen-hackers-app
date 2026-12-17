import type { Metadata } from "next";
import { AccountCard } from "@/components/account-card";
import { ClubTabs } from "@/components/club-tabs";
import { PageHeader } from "@/components/page-header";
import { PushCard } from "@/components/push-card";

export const metadata: Metadata = { title: "Account" };

export default function AccountPage() {
  return (
    <div>
      <PageHeader title="Account" subtitle="Your login, profile and alerts" />
      <ClubTabs />
      <section className="space-y-3 px-4 py-5">
        <AccountCard />
        <PushCard />
      </section>
    </div>
  );
}
