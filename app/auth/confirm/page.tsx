import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { ConfirmScreen } from "@/features/auth/components/ConfirmScreen";

// The one-time token travels in this page's URL.
export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false } };

export default function ConfirmPage() {
  return (
    <Suspense fallback={<AuthCard />}>
      <ConfirmScreen />
    </Suspense>
  );
}
