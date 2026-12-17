'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '../contexts/AuthContext';
import {
  FileCheck2,
  MapPin,
  FilePlus2,
  ArrowRight,
  CheckCircle2,
  GitCompare,
  Link2
} from 'lucide-react';

export default function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden py-24 md:py-28 border-b border-slate-200 dark:border-slate-900 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(14,165,233,0.15),rgba(255,255,255,0))] dark:bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(14,165,233,0.18),rgba(255,255,255,0))]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-400 text-xs font-medium mb-6 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-sky-500 dark:bg-sky-400 animate-pulse" />
            <span>Revision, Scope &amp; Change-Order Management for Architectural Visualization Studios</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto leading-tight">
            Protect your studio from{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 via-indigo-600 to-sky-700 dark:from-sky-400 dark:via-indigo-300 dark:to-sky-200">
              uncontrolled revisions &amp; unpaid extra work
            </span>
            .
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-600 dark:text-slate-400 max-w-3xl mx-auto font-light leading-relaxed">
            Lock original project agreements, share frictionless client review links, collect numbered pin-on-image feedback, classify out-of-scope requests into approved Change Orders, and deliver final high-res renders with full audit history.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center items-center">
            {isAuthenticated ? (
              <>
                <Link
                  href="/dashboard"
                  className="arch-button-primary text-base !py-3.5 !px-8 shadow-xl shadow-sky-600/30 flex items-center gap-2"
                >
                  <span>Open Studio Dashboard</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
                <Link
                  href="/projects/new"
                  className="arch-button-secondary text-base !py-3.5 !px-8 flex items-center gap-2"
                >
                  <span>New Project &amp; Agreement</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="arch-button-primary text-base !py-3.5 !px-8 shadow-xl shadow-sky-600/30 flex items-center gap-2"
                >
                  <span>Create Studio Workspace</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </Link>
                <Link href="/login" className="arch-button-secondary text-base !py-3.5 !px-8">
                  Sign In
                </Link>
              </>
            )}
          </div>

          {/* 4 Core Questions Strip */}
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto pt-8 border-t border-slate-200 dark:border-slate-800/60">
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white font-mono">1. Agreement</p>
              <p className="text-xs text-slate-500 mt-1">Budget, rounds &amp; extra rates locked</p>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white font-mono">2. Pin Review</p>
              <p className="text-xs text-slate-500 mt-1">Click-on-render feedback via link</p>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white font-mono">3. Change Orders</p>
              <p className="text-xs text-slate-500 mt-1">Client approves extra fees first</p>
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-white font-mono">4. Sign-Off</p>
              <p className="text-xs text-slate-500 mt-1">v1 vs v2 compare &amp; final delivery</p>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Showcase Grid */}
      <section className="py-20 bg-slate-50/60 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-sky-400 mb-2 font-semibold">
              Built for Visualization Studios
            </h2>
            <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Every Project Deliverable &amp; Scope Decision Traceable
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="arch-card p-8 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-lg bg-sky-50 dark:bg-sky-950/80 border border-sky-200 dark:border-sky-800/80 flex items-center justify-center text-sky-600 dark:text-sky-400 mb-6">
                  <FileCheck2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  Original Project Agreements
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Record agreed budget, deliverable count, included revision rounds, extra camera angle pricing, and scope boundaries before artists begin production.
                </p>
              </div>
              <ul className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800/60 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> Live remaining revision round counter
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" /> Multi-tenant studio workspace isolation
                </li>
              </ul>
            </div>

            {/* Feature 2 */}
            <div className="arch-card p-8 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-lg bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-6">
                  <MapPin className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  Pin-on-Image Client Review
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Share one private <code className="font-mono">/review/[token]</code> link. Clients click directly on renders to leave numbered pins with zero login friction.
                </p>
              </div>
              <ul className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800/60 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> Numbered (x, y) annotations on renders
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> Internal studio drafts &amp; notes stay hidden
                </li>
              </ul>
            </div>

            {/* Feature 3 */}
            <div className="arch-card p-8 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-lg bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800/80 flex items-center justify-center text-amber-600 dark:text-amber-400 mb-6">
                  <FilePlus2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  Scope Assessment &amp; Change Orders
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Classify each revision as Included, Studio Correction, or Additional Work (+₹). Generate Change Orders that clients approve before artists start work.
                </p>
              </div>
              <ul className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800/60 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> Original + Extra = Revised Total breakdown
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" /> Unapproved extra work gated from artists
                </li>
              </ul>
            </div>
          </div>

          {/* Secondary Row */}
          <div className="grid md:grid-cols-2 gap-8 mt-8">
            <div className="arch-card p-8 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-lg bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-6">
                  <GitCompare className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  v1 vs. v2 Render Comparison &amp; Sign-Off
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Upload render versions from Blender, D5 Render, or Unreal Engine. Clients compare v1 vs. v2 with a split slider, approve final outputs, and download high-res files.
                </p>
              </div>
              <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono">
                <span>Split Slider &amp; Side-by-Side</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Timestamped Approvals</span>
              </div>
            </div>

            <div className="arch-card p-8 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-lg bg-sky-50 dark:bg-sky-950/80 border border-sky-200 dark:border-sky-800/80 flex items-center justify-center text-sky-600 dark:text-sky-400 mb-6">
                  <Link2 className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                  Studio-Branded Client Portals
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Replace scattered WhatsApp messages and email threads with one organized link showing agreed deliverables, remaining rounds, pending approvals, and decision history.
                </p>
              </div>
              <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800/60 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 font-mono">
                <span>Rotate or Revoke Anytime</span>
                <span className="text-sky-600 dark:text-sky-400 font-semibold">Email Dispatch Ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Studio Workflow */}
      <section className="py-20 border-t border-slate-200 bg-white dark:border-slate-900 dark:bg-slate-900/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-mono uppercase tracking-widest text-sky-600 dark:text-sky-400 mb-2 font-semibold">
              6-Step Studio Workflow
            </h2>
            <p className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              From Agreement Baseline to Final Delivery
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400 font-bold">01 / AGREEMENT</span>
              <h4 className="text-base font-semibold text-slate-900 dark:text-white mt-2">Lock Scope &amp; Budget</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                Set deliverables count, included revision rounds, extra angle pricing, and scope rules.
              </p>
            </div>
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400 font-bold">02 / SHARE LINK</span>
              <h4 className="text-base font-semibold text-slate-900 dark:text-white mt-2">Client Pins Renders</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                Upload v1 renders and send the private review link so clients click directly on image spots.
              </p>
            </div>
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400 font-bold">03 / CHANGE ORDER</span>
              <h4 className="text-base font-semibold text-slate-900 dark:text-white mt-2">Classify &amp; Price Extra Work</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                Mark out-of-scope pins as Additional Work and get client Change Order approval before starting.
              </p>
            </div>
            <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-mono text-sky-600 dark:text-sky-400 font-bold">04 / DELIVER</span>
              <h4 className="text-base font-semibold text-slate-900 dark:text-white mt-2">Compare &amp; Sign Off</h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
                Compare v1 vs. v2 renders, capture final approval timestamp, and unlock high-res downloads.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
