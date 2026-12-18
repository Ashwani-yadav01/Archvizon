'use client';

import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';

const DashboardSkeleton = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-[calc(100vh-10rem)] space-y-6 animate-pulse">
    <div className="flex justify-between items-center pb-6 border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-80 max-w-full rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="h-10 w-32 rounded-lg bg-slate-200 dark:bg-slate-800" />
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="arch-card p-5 h-28 bg-slate-100 dark:bg-slate-900/60" />
      ))}
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {[0, 1, 2].map((i) => (
        <div key={i} className="arch-card h-72 bg-slate-100 dark:bg-slate-900/60" />
      ))}
    </div>
  </div>
);

const FirmDashboard = dynamic(() => import('../../components/dashboard/FirmDashboard'), {
  loading: () => <DashboardSkeleton />
});
const ArtistDashboard = dynamic(() => import('../../components/dashboard/ArtistDashboard'), {
  loading: () => <DashboardSkeleton />
});
const ManagerDashboard = dynamic(() => import('../../components/dashboard/ManagerDashboard'), {
  loading: () => <DashboardSkeleton />
});
const AdminDashboard = dynamic(() => import('../../components/dashboard/AdminDashboard'), {
  loading: () => <DashboardSkeleton />
});

export default function DashboardPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (!user) {
    return <div className="min-h-[calc(100vh-10rem)]" />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-[calc(100vh-10rem)]">
      {user.role === 'ADMIN' && <AdminDashboard user={user} />}
      {user.role === 'PROJECT_MANAGER' && <ManagerDashboard user={user} />}
      {user.role === 'VISUALIZATION_ARTIST' && <ArtistDashboard user={user} />}
      {user.role === 'FIRM_OWNER' && <FirmDashboard user={user} />}
    </div>
  );
}
