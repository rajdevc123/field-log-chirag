import type { MetadataRoute } from 'next';
import { siteConfig } from '@/content/site';
import { getAllProjects } from '@/content/getProjects';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteConfig.metadata.url;
  const now = new Date();
  const pages = ['', '/work', '/playground', '/about'].map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: path === '' ? 1 : 0.8,
  }));
  const projects = getAllProjects().map((p) => ({
    url: `${base}/work/${p.slug}`,
    lastModified: now,
    changeFrequency: 'yearly' as const,
    priority: 0.7,
  }));
  return [...pages, ...projects];
}
