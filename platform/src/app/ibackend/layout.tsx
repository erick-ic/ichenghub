import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import AdminLayout from '@/components/layout/AdminLayout';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '系统管理',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  icons: {
    icon: '/favicon.svg',
    apple: '/favicon.svg',
  },
};

export default async function IBackendLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isAdminAuthenticated())) {
    redirect('/ibackendlogin');
  }

  let pendingCount = 0;
  try {
    const [pendingTools, pendingDemands] = await Promise.all([
      prisma.toolSubmission.count({ where: { status: 'PENDING' } }),
      prisma.toolDemand.count({ where: { status: 'PENDING' } }),
    ]);
    pendingCount = pendingTools + pendingDemands;
  } catch (error) {
    console.error('[ibackend/layout] Failed to count pending submissions:', error);
  }

  return (
    <AdminLayout pendingSubmissionCount={pendingCount}>{children}</AdminLayout>
  );
}
