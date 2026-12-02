'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { siteConfig } from '@/content/site';
import { BodyCopyMedium } from './Text';
import { RevealMask } from './RevealMask';

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/work', label: 'Projects' },
  { href: '/playground', label: 'Playground' },
  { href: '/about', label: 'About' },
];

// The one site nav: a bottom bar on every page and at every width. Links on
// the left, email and year on the right. It lives in StefanChrome, outside
// the per-route <main>, so it never swaps out between pages.
export function SiteFooter({
  show = true,
  delay = 0.65,
}: {
  show?: boolean;
  delay?: number;
}) {
  const pathname = usePathname();
  const email = siteConfig.links.find((l) => l.href.startsWith('mailto:'));

  return (
    <div className="Contact_contact">
      <nav className="Contact_navLinks" aria-label="Primary">
        {NAV_ITEMS.map((item, idx) => {
          const isCurrent = pathname === item.href;
          // Inside a section (a project page under /work): the section link
          // stays clickable and shows a back arrow.
          const isParent =
            item.href !== '/' && !isCurrent && pathname.startsWith(`${item.href}/`);

          return (
            <BodyCopyMedium key={item.href} as="span">
              <RevealMask show={show} delay={delay + 0.05 * idx}>
                <Link
                  href={item.href}
                  aria-current={isCurrent ? 'page' : undefined}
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
        {email && (
          <BodyCopyMedium as="span" className="Contact_email">
            <RevealMask show={show} delay={delay + 0.2}>
              <a href={email.href} aria-label={`Email ${email.label}`}>
                <span className="Contact_emailFull">{email.label}</span>
                <span className="Contact_emailShort" aria-hidden="true">
                  <Mail size={15} strokeWidth={2} />
                </span>
              </a>
            </RevealMask>
          </BodyCopyMedium>
        )}
        <BodyCopyMedium as="span">
          <RevealMask show={show} delay={delay + 0.25}>
            {siteConfig.year}
          </RevealMask>
        </BodyCopyMedium>
      </div>
    </div>
  );
}

export default SiteFooter;
