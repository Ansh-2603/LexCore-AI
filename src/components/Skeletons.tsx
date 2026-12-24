import React from 'react';

export function ShimmerBlock({ className = '' }: { className?: string }) {
  return <div className={`shimmer rounded-md ${className}`} aria-hidden="true" />;
}

export function KpiSkeleton() {
  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
      <ShimmerBlock className="h-3 w-28" />
      <ShimmerBlock className="h-8 w-14" />
      <ShimmerBlock className="h-3 w-36" />
    </div>
  );
}

export function DashboardTableSkeleton() {
  return (
    <div className="p-5 space-y-3" aria-label="Loading workspace activity">
      {[0, 1, 2, 3, 4].map((idx) => (
        <div key={idx} className="grid grid-cols-12 gap-3 items-center py-1.5">
          <div className="col-span-5 space-y-1.5">
            <ShimmerBlock className="h-3.5 w-4/5" />
            <ShimmerBlock className="h-2.5 w-3/5" />
          </div>
          <ShimmerBlock className="col-span-2 h-3 w-full" />
          <ShimmerBlock className="col-span-2 h-3 w-12" />
          <ShimmerBlock className="col-span-2 h-3 w-full" />
          <ShimmerBlock className="col-span-1 h-3 w-10 ml-auto" />
        </div>
      ))}
    </div>
  );
}

export function DashboardAlertSkeleton() {
  return (
    <div className="p-5 space-y-3" aria-label="Loading risk alerts">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="space-y-1.5 py-2 border-b border-zinc-100 last:border-b-0">
          <div className="flex items-center justify-between gap-2">
            <ShimmerBlock className="h-3.5 w-2/3" />
            <ShimmerBlock className="h-3 w-12" />
          </div>
          <ShimmerBlock className="h-2.5 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function AnalysisReportSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start" aria-label="Generating analysis report">
      <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5 space-y-3 h-[420px]">
        <div className="flex items-center gap-3 pb-3 border-b border-zinc-100">
          <ShimmerBlock className="w-8 h-8 rounded-lg shrink-0" />
          <div className="flex-1 space-y-1.5">
            <ShimmerBlock className="h-3.5 w-3/5" />
            <ShimmerBlock className="h-2.5 w-2/5" />
          </div>
        </div>
        <div className="space-y-2.5 pt-2">
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-11/12" />
          <ShimmerBlock className="h-3 w-4/5" />
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-5/6" />
          <ShimmerBlock className="h-3 w-2/3" />
          <ShimmerBlock className="h-3 w-full mt-4" />
          <ShimmerBlock className="h-3 w-10/12" />
          <ShimmerBlock className="h-3 w-3/4" />
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
          <ShimmerBlock className="h-3 w-44" />
          <ShimmerBlock className="h-7 w-3/4" />
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-5/6" />
          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-zinc-100">
            <ShimmerBlock className="h-10 w-full" />
            <ShimmerBlock className="h-10 w-full" />
            <ShimmerBlock className="h-10 w-full" />
          </div>
        </div>
        {[0, 1].map((idx) => (
          <div key={idx} className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <ShimmerBlock className="h-4 w-2/5" />
              <ShimmerBlock className="h-3.5 w-20" />
            </div>
            <ShimmerBlock className="h-12 w-full rounded-lg" />
            <ShimmerBlock className="h-3 w-full" />
            <ShimmerBlock className="h-3 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChatMessagesSkeleton() {
  return (
    <div className="space-y-5 py-2" aria-label="Loading conversation messages">
      <div className="flex justify-end">
        <ShimmerBlock className="h-14 w-2/3 max-w-md rounded-xl" />
      </div>
      <div className="flex justify-start">
        <div className="w-4/5 max-w-xl bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-2.5">
          <ShimmerBlock className="h-3.5 w-1/3" />
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-11/12" />
          <ShimmerBlock className="h-3 w-4/5" />
        </div>
      </div>
      <div className="flex justify-end">
        <ShimmerBlock className="h-11 w-1/2 max-w-sm rounded-xl" />
      </div>
    </div>
  );
}

export function DraftEditorSkeleton() {
  return (
    <div className="space-y-4 p-2" aria-label="Drafting legal document">
      <div className="space-y-2 pb-4 border-b border-zinc-100">
        <ShimmerBlock className="h-6 w-3/5 mx-auto" />
        <ShimmerBlock className="h-3 w-2/5 mx-auto" />
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="space-y-2">
          <ShimmerBlock className="h-4 w-1/3" />
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-11/12" />
          <ShimmerBlock className="h-3 w-4/5" />
        </div>
      ))}
    </div>
  );
}

export function CaseLawSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start" aria-label="Searching recent judgments">
      <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <ShimmerBlock className="h-3 w-48" />
        <ShimmerBlock className="h-6 w-3/4" />
        <div className="space-y-2.5 pt-2 border-t border-zinc-100">
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-11/12" />
          <ShimmerBlock className="h-3 w-5/6" />
          <ShimmerBlock className="h-3 w-full" />
          <ShimmerBlock className="h-3 w-2/3" />
        </div>
      </div>
      <div className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl p-5 space-y-3">
        <ShimmerBlock className="h-4 w-1/2" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-1.5 pt-2 border-t border-zinc-100">
            <ShimmerBlock className="h-3.5 w-full" />
            <ShimmerBlock className="h-2.5 w-3/4" />
          </div>
        ))}
      </div>
    </div>
  );
}
