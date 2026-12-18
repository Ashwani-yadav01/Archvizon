import React from 'react';

export default function ReviewPortalLoading() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 min-h-[calc(100vh-10rem)] space-y-6 animate-pulse">
      <div className="arch-card p-6 h-48 bg-slate-100 dark:bg-slate-900/60" />
      <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="arch-card p-6 h-[480px] bg-slate-100 dark:bg-slate-900/60" />
    </div>
  );
}
