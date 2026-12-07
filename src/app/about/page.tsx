'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { InfiniteScroller } from '@/components/InfiniteScroller';
import { AssociativeHero } from '@/components/AssociativeHero';
import { SkillIndex } from '@/components/SkillIndex';

const EXPERIENCE = [
  {
    org: 'Dr. Reddy’s Laboratories',
    meta: 'Digital Studio Manager · 2022–2025',
    description:
      'Established and led an in-house digital studio, overseeing its infrastructure, workflows and end-to-end delivery. Designed 25+ interactive learning experiences, contributing to an estimated ₹1.5 Cr+ in cost savings. Also developed an enterprise SharePoint studio portal with an interactive 360° virtual tour and produced 250+ multimedia assets.',
  },
  {
    org: 'Future East Film',
    meta: 'Creative Producer · 2020–2022',
    description:
      'Produced 20+ digital campaigns for brands including OnePlus, Reckitt, SBI, Marico and Meta. Worked across pitches, storyboards and production, coordinating creative teams and collaborators from concept through final delivery.',
  },
];

const EDUCATION = [
  {
    institution: 'National Institute of Design, Gandhinagar',
    degree: 'Master of Design (M.Des), New Media Design',
    period: '2025–Present',
  },
  {
    institution: 'Atlas SkillTech University (ISDI Parsons)',
    degree: 'Bachelor of Design (B.Des), Visual Communication Design',
    period: '2017–2021',
  },
  {
    institution: 'University of Mumbai (IDOL)',
    degree: 'Bachelor of Arts (B.A.), Sociology',
    period: '2017–2020',
  },
];

function SectionBlock({
  label,
  children,
  delay = 0,
}: {
  label: string;
  children: React.ReactNode;
  delay?: number;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.section
      className="AboutField_section"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay, ease: 'easeOut' }}
    >
      <h2 className="AboutField_label">
        <span>{label}</span>
      </h2>
      <div className="AboutField_content">{children}</div>
    </motion.section>
  );
}

export default function AboutPage() {
  return (
    <div id="about" className="About_about">
      <InfiniteScroller>
        <AssociativeHero />

        {/* Desktop rows: photo | introduction + skills, contact | experience + education.
            On mobile: photo, intro, skills, work, contact. */}
        <div className="AboutField_grid">
          <figure className="AboutField_portrait AboutField_cellPhoto">
            <img
              src="/about-portrait-close.webp"
              alt="Chirag Rajdeo"
              className="AboutField_portraitImg"
            />
          </figure>

          <div className="AboutField_col AboutField_cellText">
            <SectionBlock label="Introduction" delay={0.05}>
              <p className="AboutField_introText">
                Hello! I am Chirag. A multidisciplinary designer pursuing my
                Master&apos;s in New Media Design at NID Gandhinagar, building on
                five years in
                visual communication, film production, and learning experience
                design. Working across human-computer interaction, physical
                computing, generative AI, and speculative design, I build both
                functional systems for today and critical prototypes that
                question how we might live with technology tomorrow.
              </p>
            </SectionBlock>

            <SectionBlock label="Capabilities" delay={0.1}>
              <SkillIndex />
            </SectionBlock>
          </div>

          <div className="AboutField_subgrid AboutField_cellWork">
            <SectionBlock label="Experience" delay={0.15}>
              <div className="AboutField_entryList">
                {EXPERIENCE.map((item) => (
                  <article key={item.org} className="AboutField_entry">
                    <h3 className="AboutField_org">{item.org}</h3>
                    <p className="AboutField_meta">{item.meta}</p>
                    <p className="AboutField_entryDesc">{item.description}</p>
                  </article>
                ))}
              </div>
            </SectionBlock>

            <SectionBlock label="Education" delay={0.25}>
              <div className="AboutField_eduList">
                {EDUCATION.map((edu) => (
                  <div key={edu.institution} className="AboutField_eduItem">
                    <h3 className="AboutField_org">{edu.institution}</h3>
                    <p className="AboutField_eduDegree">{edu.degree}</p>
                    <p className="AboutField_meta">{edu.period}</p>
                  </div>
                ))}
              </div>
            </SectionBlock>
          </div>

          <div className="AboutField_cellContact">
            <SectionBlock label="Contact" delay={0.12}>
              <div className="AboutField_contact">
                <p className="AboutField_bodyText">
                  Have something interesting in mind? I&apos;d be happy to hear
                  from you.
                </p>
                <ul className="AboutField_contactLinks">
                  <li>
                    <a
                      href="mailto:rajdevc123@gmail.com"
                      className="AboutField_link"
                    >
                      rajdevc123@gmail.com
                    </a>
                  </li>
                  <li>
                    <span className="AboutField_contactPrefix">LinkedIn: </span>
                    <a
                      href="https://linkedin.com/in/chirag-rajdeo"
                      target="_blank"
                      rel="noreferrer"
                      className="AboutField_link"
                    >
                      linkedin.com/in/chirag-rajdeo
                    </a>
                  </li>
                  <li>
                    <span className="AboutField_contactPrefix">GitHub: </span>
                    <a
                      href="https://github.com/rajdevc123"
                      target="_blank"
                      rel="noreferrer"
                      className="AboutField_link"
                    >
                      github.com/rajdevc123
                    </a>
                  </li>
                  <li className="AboutField_resumeItem">
                    <a
                      href="/Chirag_Rajdeo_Resume_2026.pdf"
                      download="Chirag_Rajdeo_Resume_2026.pdf"
                      className="AboutField_link AboutField_resumeLink"
                    >
                      Download Resume (PDF) ↗
                    </a>
                  </li>
                </ul>
              </div>
            </SectionBlock>
          </div>
        </div>
      </InfiniteScroller>
    </div>
  );
}

