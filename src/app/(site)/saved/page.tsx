import type { Metadata } from "next";
import { SavedHomes } from "@/components/search/saved-homes";

export const metadata: Metadata = { title: "Saved homes", description: "The homes you have saved in this browser.", robots: { index: false } };

export default function SavedPage() {
  return (
    <div className="shell py-14 lg:py-20">
      <h1 className="text-h1">Saved homes</h1>
      <p className="mt-4 mb-10 max-w-[56ch]">Kept in this browser only. No account is needed, and clearing your browsing data removes them.</p>
      <SavedHomes />
    </div>
  );
}
