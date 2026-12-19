import React from 'react';
import { Mail } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-900 dark:bg-slate-950 py-8 mt-auto transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
        <div className="text-center sm:text-left">
          <p className="font-medium text-slate-700 dark:text-slate-300">
            © {new Date().getFullYear()} Archvizon. All rights reserved.
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-500 mt-0.5">
            Architectural Visualization Workspace for CGI Rendering, Virtual Staging &amp; Virtual Walkthroughs
          </p>
        </div>
        <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400">
          <a
            href="mailto:archvizon@gmail.com"
            className="inline-flex items-center gap-1.5 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>archvizon@gmail.com</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
