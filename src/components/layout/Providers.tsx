'use client';

import type { ReactNode } from 'react';
import { AppInit } from './AppInit';
import { Toaster } from './Toaster';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      <AppInit />
      {children}
      <Toaster />
    </>
  );
}
