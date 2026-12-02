export type WorkContextId = 'future-east' | 'dr-reddys' | 'nid';

export interface WorkContextMeta {
  id: WorkContextId;
  label: string;
  fullName: string;
  years: string;
  role: string;
}

export const siteConfig = {
  gate: {
    enabled: false,
    password: process.env.NEXT_PUBLIC_GATE_PASSWORD || 'chirag2026',
    monogram: 'CR',
    institution: 'National Institute of Design (NID)',
  },
  metadata: {
    title: 'Chirag Rajdeo | New Media Design',
    description:
      'Multidisciplinary designer interested in human-computer interaction, emerging technologies and human behaviour. Exploring how interactive systems can shape experiences across physical and digital environments. Currently pursuing New Media Design at NID Gandhinagar.',
    url: 'https://field-log-chirag.vercel.app',
  },
  identity: {
    name: 'Chirag Rajdeo',
    role: 'Multidisciplinary Designer',
    location: 'Gandhinagar, India',
    extraNav: ['Chirag Rajdeo', 'Multidisciplinary Designer', 'NID, India'],
  },
  home: {
    // Matches Stefan's HomeHero two-part SlicedText title separated by <Sep />
    title: ['Chirag Rajdeo', 'New Media Design'],
    // The second half of the title scrambles through these, first one first.
    domains: [
      'new media design',
      'interaction design',
      'experience design',
      'product design',
      'physical computing',
      'creative coding',
      'motion design',
      'video production',
    ],
    // Line-by-line Reveal description matching Stefan's HomeHero_descriptionLabel
    description: [
      'Multidisciplinary designer',
      'interested in human-computer',
      'interaction, emerging technologies',
      'and human behaviour. Exploring how',
      'interactive systems can shape',
      'experiences across physical and',
      'digital environments. Currently',
      'pursuing New Media Design at',
      'NID Gandhinagar.',
    ],
  },
  availability: {
    enabled: true,
    label: 'Available for freelance / open to grad opportunities:',
  },
  links: [
    {
      label: 'rajdevc123@gmail.com',
      href: 'mailto:rajdevc123@gmail.com',
    },
    {
      label: 'linkedin/chirag-rajdeo',
      href: 'https://linkedin.com/in/chirag-rajdeo',
    },
    {
      label: 'github/rajdevc123',
      href: 'https://github.com/rajdevc123',
    },
  ],
  year: '2026.',
  contexts: [
    {
      id: 'nid' as WorkContextId,
      label: 'NID, New Media Design',
      fullName: 'NID, New Media Design',
      years: '2025 – Present',
      role: 'M.Des Candidate',
    },
    {
      id: 'dr-reddys' as WorkContextId,
      label: "Dr. Reddy's Labs",
      fullName: "Dr. Reddy's Laboratories",
      years: '2022 – 2025',
      role: 'Digital Studio Manager',
    },
    {
      id: 'future-east' as WorkContextId,
      label: 'Future East Film',
      fullName: 'Future East Film',
      years: '2020 – 2022',
      role: 'Creative Producer',
    },
  ] satisfies WorkContextMeta[],
  about: {
    // Matches Stefan's ["Stfn", "Vtsvc"] giant character-animated AboutHero
    heroLabels: ['Chrg', 'Rjdo'],
    associativeWords: [
      'BODIES',
      'MACHINES',
      'NATURE',
      'MATTER',
      'CODE',
      'SYSTEMS',
      'STORIES',
      'PERCEPTION',
      'COMPUTATION',
      'INTELLIGENCE',
      'INTUITION',
      'AMBIGUITY',
      'PRECISION',
      'POTENTIAL',
      'REALITY',
      'FUTURE',
    ],
    associativeConfig: {
      cycleIntervalMs: 4200,
      inactivityResumeMs: 5000,
      transitionDurationMs: 760,
      pixelationTargetScale: 0.21, // Subtle refined pixelation (smaller, tighter square steps that preserve letterforms)
      pixelTransitionMs: 280,
      pixelJitterSpeed: 1.4, // Slow, understated pixel-grid recalculation while hovered
      pixelJitterAmplitude: 0.22, // Subtle sub-pixel sampling offset in low-res grid units
    },
    yearBadge: '26',
  },
};
