import { Suspense } from "react";
import { AuthCard } from "@/features/auth/components/AuthCard";
import { AuthScreen } from "@/features/auth/components/AuthScreen";

// The mode comes from ?modo=, read in the browser: the empty card is the prerendered shell.
export default function AuthPage() {
  return (
    <Suspense fallback={<AuthCard />}>
      <AuthScreen />
    </Suspense>
  );
}
