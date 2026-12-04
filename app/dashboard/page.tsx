import { Suspense } from 'react';
import Dashboard from './dashboard-client';

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8fafc] px-4 pt-28 text-sm font-medium text-slate-500">
          Loading course…
        </div>
      }
    >
      <Dashboard />
    </Suspense>
  );
}
