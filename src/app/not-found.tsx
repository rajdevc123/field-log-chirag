import Link from 'next/link';
import type { Metadata } from 'next';
import { siteConfig } from '@/content/site';
import { PageTitle } from '@/components/MarqueeHeading';
import { BodyCopyMedium } from '@/components/Text';

export const metadata: Metadata = {
  title: 'Chirag Rajdeo | Not found',
  robots: { index: false },
};

export default function NotFound() {
  const email = siteConfig.links.find((l) => l.href.startsWith('mailto:'));
  return (
    <div className="NotFound_page">
      <div className="Spacer_spacer" />
      <PageTitle title={['Nothing', 'here (404)']} titleOffset={['40%', '46%']} />
      <div className="NotFound_body">
        <BodyCopyMedium>
          This page doesn&apos;t exist, or it moved when the site was rebuilt.
        </BodyCopyMedium>
        <ul className="NotFound_links">
          <li>
            <BodyCopyMedium as="span">
              <Link href="/work">See the projects</Link>
            </BodyCopyMedium>
          </li>
          <li>
            <BodyCopyMedium as="span">
              <Link href="/">Back to home</Link>
            </BodyCopyMedium>
          </li>
          {email && (
            <li>
              <BodyCopyMedium as="span">
                <a href={email.href}>{email.label}</a>
              </BodyCopyMedium>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
