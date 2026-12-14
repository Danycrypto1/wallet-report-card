import { Suspense } from "react";
import Report from "@/components/Report";

export default function Home() {
  return (
    <Suspense>
      <Report />
    </Suspense>
  );
}
