'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, SlidersHorizontal, Columns2, GitCompare } from 'lucide-react';
import BeforeAfterComparison from '../walkthrough/BeforeAfterComparison';

export default function RenderVersionCompareModal({
  versions = [],
  getImageUrl,
  isOpen,
  onClose,
  title = 'Render Version Comparison'
}) {
  const sorted = useMemo(
    () => [...versions].sort((a, b) => (a.version || 1) - (b.version || 1)),
    [versions]
  );
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');
  const [mode, setMode] = useState('SPLIT'); // 'SPLIT' or 'SIDE_BY_SIDE'

  useEffect(() => {
    if (!isOpen) return;
    if (sorted.length >= 2) {
      setLeftId(sorted[0]._id);
      setRightId(sorted[sorted.length - 1]._id);
    } else if (sorted.length === 1) {
      setLeftId(sorted[0]._id);
      setRightId(sorted[0]._id);
    }
  }, [isOpen, sorted]);

  if (!isOpen || sorted.length === 0) return null;

  const leftVer = sorted.find((v) => v._id === leftId) || sorted[0];
  const rightVer = sorted.find((v) => v._id === rightId) || sorted[sorted.length - 1];
  const leftUrl = getImageUrl(leftVer._id);
  const rightUrl = getImageUrl(rightVer._id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-sky-950 border border-sky-800 text-sky-400">
              <GitCompare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{title}</h2>
              <p className="text-[11px] text-slate-400">
                Compare render iterations side-by-side or with an interactive split slider
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-mono">Before:</span>
              <select
                value={leftVer._id}
                onChange={(e) => setLeftId(e.target.value)}
                className="arch-input text-xs py-1 px-2 w-auto"
              >
                {sorted.map((v) => (
                  <option key={v._id} value={v._id}>
                    v{v.version} — {v.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-mono">After:</span>
              <select
                value={rightVer._id}
                onChange={(e) => setRightId(e.target.value)}
                className="arch-input text-xs py-1 px-2 w-auto"
              >
                {sorted.map((v) => (
                  <option key={v._id} value={v._id}>
                    v{v.version} — {v.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setMode(mode === 'SPLIT' ? 'SIDE_BY_SIDE' : 'SPLIT')}
              className="arch-button-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              {mode === 'SPLIT' ? <Columns2 className="w-3.5 h-3.5 text-sky-400" /> : <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />}
              <span>{mode === 'SPLIT' ? 'Side-by-Side' : 'Split Slider'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 bg-slate-950/60">
          {mode === 'SPLIT' ? (
            <BeforeAfterComparison
              beforeImageSrc={leftUrl}
              afterImageSrc={rightUrl}
              beforeLabel={`v${leftVer.version} (${new Date(leftVer.createdAt).toLocaleDateString()})`}
              afterLabel={`v${rightVer.version} (${new Date(rightVer.createdAt).toLocaleDateString()})`}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-sky-400 font-bold">v{leftVer.version}</span>
                  <span className="text-slate-400">{new Date(leftVer.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center min-h-[340px]">
                  <img src={leftUrl} alt={`v${leftVer.version}`} className="max-h-[440px] w-auto object-contain" />
                </div>
                {leftVer.notes && <p className="text-xs text-slate-400">{leftVer.notes}</p>}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-emerald-400 font-bold">v{rightVer.version}</span>
                  <span className="text-slate-400">{new Date(rightVer.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center min-h-[340px]">
                  <img src={rightUrl} alt={`v${rightVer.version}`} className="max-h-[440px] w-auto object-contain" />
                </div>
                {rightVer.notes && <p className="text-xs text-slate-400">{rightVer.notes}</p>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
