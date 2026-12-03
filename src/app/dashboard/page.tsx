import React, { Suspense } from "react";
import { CustomerDashboard } from "@/components/dashboard/CustomerDashboard";

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center font-mono text-sm text-ink-500">
          Loading customer dashboard...
        </div>
      }
    >
      <CustomerDashboard />
    </Suspense>
  );
}

