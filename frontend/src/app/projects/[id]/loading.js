import React from 'react';

export default function ProjectDetailsLoading() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 min-h-[calc(100vh-10rem)] space-y-6 animate-pulse">
      <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="arch-card p-6 h-44 bg-slate-100 dark:bg-slate-900/60" />
      <div className="h-10 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
      <div className="arch-card p-6 h-72 bg-slate-100 dark:bg-slate-900/60" />
    </div>
  );
}
