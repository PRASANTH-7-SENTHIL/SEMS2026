'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/frontend');
  }, [router]);

  return (
    <div className="w-full h-screen bg-[#0a0a0b] flex items-center justify-center">
      <div className="text-white text-lg font-mono tracking-widest animate-pulse">
        REDIRECTING TO FRONTEND PORTAL...
      </div>
    </div>
  );
}
