import type { Metadata } from 'next';

// page.tsx is a client component, so its metadata lives here.
export const metadata: Metadata = {
  title: 'Chirag Rajdeo | About',
  description:
    'About Chirag Rajdeo: multidisciplinary designer working across human-computer interaction, physical computing and interactive media. Experience, skills, education and contact.',
  alternates: { canonical: '/about' },
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
