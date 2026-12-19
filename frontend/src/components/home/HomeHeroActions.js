'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function HomeHeroActions() {
  const { user, isAuthenticated } = useAuth();
  const canCreateProject = user?.role === 'FIRM_OWNER' || user?.role === 'ADMIN';

  return (
    <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center items-center min-h-[52px]">
      {isAuthenticated ? (
        <>
          <Link
            href="/dashboard"
            className="arch-button-primary text-base !py-3.5 !px-8 shadow-xl shadow-sky-600/30 flex items-center gap-2"
          >
            <span>Open Studio Dashboard</span>
            <ArrowRight className="w-4 h-4 ml-1" />
          </Link>
          {canCreateProject && (
            <Link
              href="/projects/new"
              className="arch-button-secondary text-base !py-3.5 !px-8 flex items-center gap-2"
            >
              <span>New Project &amp; Agreement</span>
            </Link>
          )}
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
  );
}
