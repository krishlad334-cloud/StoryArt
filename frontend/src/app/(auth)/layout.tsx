import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Account Sign In',
  description: 'Sign in or create your Story Art Studio collector account.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
