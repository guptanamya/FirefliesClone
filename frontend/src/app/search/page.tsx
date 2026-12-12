import { Suspense } from "react";
import { Spinner } from "@/components/ui/States";
import { SearchView } from "./SearchView";

export const metadata = { title: "Search · Fireflies Clone" };

export default function SearchPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <SearchView />
    </Suspense>
  );
}
