import { memo } from 'react';

export const HomeSkeleton = memo(function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading Home" className="flex-1 min-h-0 overflow-hidden p-6 sm:p-10">
      <div className="max-w-4xl mx-auto space-y-8 animate-pulse">
        <div className="space-y-2.5">
          <div className="h-3 w-28 rounded-md bg-white/[0.06]" />
          <div className="h-7 w-72 rounded-md bg-white/[0.09]" />
          <div className="h-4 w-96 max-w-full rounded-md bg-white/[0.05]" />
        </div>
        <div className="h-40 rounded-xl bg-white/[0.05] border border-[var(--border-subtle)]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="h-36 rounded-xl bg-white/[0.04]" />
          <div className="h-36 rounded-xl bg-white/[0.04]" />
          <div className="h-36 rounded-xl bg-white/[0.04]" />
          <div className="h-36 rounded-xl bg-white/[0.04]" />
        </div>
      </div>
    </div>
  );
});

export const WorkspaceSkeleton = memo(function WorkspaceSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading workspace" className="flex-1 min-h-0 overflow-hidden p-6 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-36 rounded-md bg-white/[0.06]" />
            <div className="h-6 w-64 rounded-md bg-white/[0.09]" />
          </div>
          <div className="h-9 w-36 rounded-md bg-white/[0.08]" />
        </div>
        <div className="h-2 w-full rounded-full bg-white/[0.06]" />
        <div className="space-y-3 pt-2">
          <div className="h-24 rounded-xl bg-white/[0.04]" />
          <div className="h-20 rounded-xl bg-white/[0.04]" />
          <div className="h-20 rounded-xl bg-white/[0.04]" />
        </div>
      </div>
    </div>
  );
});

export const DrawerSkeleton = memo(function DrawerSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading panel" className="space-y-4 py-2 animate-pulse">
      <div className="h-20 rounded-xl bg-white/[0.05]" />
      <div className="h-14 rounded-xl bg-white/[0.04]" />
      <div className="h-14 rounded-xl bg-white/[0.04]" />
      <div className="h-14 rounded-xl bg-white/[0.04]" />
    </div>
  );
});
