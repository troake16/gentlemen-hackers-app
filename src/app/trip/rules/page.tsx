import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { RuleBook } from "./rule-book";

export const metadata: Metadata = { title: "Rule Book" };

export default function RulesPage() {
  return (
    <div>
      <PageHeader title="Rule Book" subtitle="Format, points and tie-breakers" />
      <RuleBook />
    </div>
  );
}
