import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { MeEditor } from "./me-editor";

export const metadata: Metadata = { title: "My Profile" };

export default function MePage() {
  return (
    <div>
      <PageHeader title="My Profile" subtitle="Photo, tagline and links" />
      <MeEditor />
    </div>
  );
}
