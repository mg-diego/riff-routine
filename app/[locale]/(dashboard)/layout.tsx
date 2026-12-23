"use client";

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import { rememberPracticeOrigin } from '@/lib/practiceOrigin';
import { ProModalHost } from '@/components/ui/ProModalHost';
import styles from './layout.module.css';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) router.push('/login');
      else setIsAuthenticated(true);
    };
    checkUser();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session) router.push('/login');
      else setIsAuthenticated(true);
    });

    return () => authListener.subscription.unsubscribe();
  }, [router]);

  useEffect(() => {
    if (pathname) rememberPracticeOrigin(pathname, window.location.search);
  }, [pathname]);

  if (!isAuthenticated) return null;

  // The welcome screens carry on from the sign-up page, full screen: nothing in the sidebar yet
  if (/\/welcome(\/|$)/.test(pathname ?? '')) {
    return (
      <>
        <ProModalHost />
        {children}
      </>
    );
  }

  return (
    <div className={styles.shell}>
      <ProModalHost />
      <Navbar />
      <main className={styles.main}>
        <div className={styles.canvas}>{children}</div>
      </main>
    </div>
  );
}