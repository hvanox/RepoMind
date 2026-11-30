import { Suspense } from "react";
import type { Metadata } from "next";
import { Workspace } from "@/components/workspace/Workspace";

export const metadata: Metadata = {
  title: "RepoMind — workspace",
  description: "Ask a repository, open the citations, map the architecture."
};

export const dynamic = "force-dynamic";

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="workspace-boot-fallback" />}>
      <Workspace />
    </Suspense>
  );
}
