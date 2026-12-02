'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { siteConfig } from '@/content/site';
import { BodyCopyMedium } from './Text';
import { RevealMask } from './RevealMask';

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/work', label: 'Projects' },
  { href: '/playground', label: 'Playground' },
  { href: '/about', label: 'About' },
];

// Reports whether a playground piece is open (/playground?open=<slug>). It
// sits in its own Suspense boundary so reading the query string doesn't push
// the whole bar into client-only rendering.
function OpenPieceWatcher({ onChange }: { onChange: (open: boolean) => void }) {
  const open = Boolean(useSearchParams().get('open'));
  useEffect(() => {
    onChange(open);
  }, [open, onChange]);
  return null;
}

// The one site nav: a bottom bar on every page and at every width. Links on
// the left, the year on the right (email lives in About > Contact). It lives
// in StefanChrome, outside the per-route <main>, so it never swaps out
// between pages.
export function SiteFooter({
  show = true,
  delay = 0.65,
}: {
  show?: boolean;
  delay?: number;
}) {
  const pathname = usePathname();
  const [pieceOpen, setPieceOpen] = useState(false);
  const inPiece = pathname === '/playground' && pieceOpen;

  return (
    <div className="Contact_contact">
      <Suspense fallback={null}>
        <OpenPieceWatcher onChange={setPieceOpen} />
      </Suspense>
      <nav className="Contact_navLinks" aria-label="Primary">
        {NAV_ITEMS.map((item, idx) => {
          // Inside a section (a project page under /work, or an open
          // playground piece): the section link keeps the ink highlight, stays
          // clickable and shows a back arrow, since it is the way back.
          const isParent =
            item.href !== '/' &&
            (pathname.startsWith(`${item.href}/`) ||
              (item.href === '/playground' && inPiece));
          const isCurrent = pathname === item.href && !isParent;

          return (
            <BodyCopyMedium key={item.href} as="span">
              <RevealMask show={show} delay={delay + 0.05 * idx}>
                <Link
                  href={item.href}
                  aria-current={isCurrent ? 'page' : undefined}
                  aria-label={isParent ? `Back to ${item.label}` : undefined}
                  className={`Nav_navLink${isCurrent ? ' Nav_isActive' : ''}${
                    isParent ? ' Nav_isParent' : ''
                  }`}
                >
                  {isParent && (
                    <ArrowLeft
                      className="Nav_parentArrow"
                      size={13}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                  {item.label}
                </Link>
              </RevealMask>
            </BodyCopyMedium>
          );
        })}
      </nav>

      <div className="Contact_year">
        <BodyCopyMedium as="span">
          <RevealMask show={show} delay={delay + 0.2}>
            {siteConfig.year}
          </RevealMask>
        </BodyCopyMedium>
      </div>
    </div>
  );
}

export default SiteFooter;
