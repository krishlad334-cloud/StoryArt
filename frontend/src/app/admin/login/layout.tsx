import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Administrator Sign In',
  description: 'Story Art Studio administration portal.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
