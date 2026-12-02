'use client';

import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { siteConfig } from '@/content/site';
import { BodyCopyLarge, HeroTitle, Subtitle } from './Text';
import { RevealMask } from './RevealMask';
import { Sep, SlicedText } from './MarqueeHeading';
import { Culture } from './Culture';
import { BumpLine, useBumpLines } from './BumpLines';
import { DomainTitle } from './DomainTitle';

// Every word is cut into the same number of slices, which slide into place once.
const TITLE_SLICES = 4;

export function HomeHero() {
  const router = useRouter();
  const { title, domains, description } = siteConfig.home;
  const navigatedRef = useRef(false);
  const accumWheelRef = useRef(0);
  const mountTimeRef = useRef(0);
  const { register: registerLine } = useBumpLines();

  // Smooth, deliberate scroll transition from Home to Projects (/work)
  useEffect(() => {
    navigatedRef.current = false;
    accumWheelRef.current = 0;
    mountTimeRef.current = Date.now();

    let rafId = 0;
    let lastTime = performance.now();

    // Smoothly decay accumulated wheel delta so accidental micro-gestures don't linger
    const decayLoop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (accumWheelRef.current > 0) {
        accumWheelRef.current *= Math.pow(0.85, dt * 60);
        if (accumWheelRef.current < 0.5) accumWheelRef.current = 0;
      }

      rafId = requestAnimationFrame(decayLoop);
    };
    rafId = requestAnimationFrame(decayLoop);

    const onWheel = (e: WheelEvent) => {
      // Ignore initial spillover wheel events when navigating to home
      if (Date.now() - mountTimeRef.current < 450) return;

      const rawDelta =
        e.deltaMode === 1
          ? e.deltaY * 20
          : e.deltaMode === 2
            ? e.deltaY * 100
            : e.deltaY;

      if (rawDelta > 0) {
        accumWheelRef.current += rawDelta;
        // Require a deliberate, intentional downward scroll gesture (threshold 420)
        if (accumWheelRef.current > 420 && !navigatedRef.current) {
          navigatedRef.current = true;
          router.push('/work');
        }
      } else {
        accumWheelRef.current = 0;
      }
    };

    let touchStartY = 0;
    let touchStartX = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
        touchStartX = e.touches[0].clientX;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (Date.now() - mountTimeRef.current < 450) return;
      if (e.changedTouches.length === 1) {
        const dy = touchStartY - e.changedTouches[0].clientY;
        const dx = Math.abs(touchStartX - e.changedTouches[0].clientX);
        // Deliberate upward swipe gesture transitions to /work
        if (dy > 75 && dy > dx * 1.4 && !navigatedRef.current) {
          navigatedRef.current = true;
          router.push('/work');
        }
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [router]);

  return (
    <div className="Home_home" id="home">
      {/* Reserved ambient slot for Phase C Airavata layered puppet */}
      <div
        id="airavata-ambient-slot"
        data-ambient-slot="airavata"
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 2,
        }}
      />

      <section className="HomeHero_homeHero">
        <Culture
          obstacles=".HomeHero_title .HomeHero_titlePart .HomeHero_word, .HomeHero_descriptionLabel, .HomeHero_pre, .HomeHero_sayHi, .Contact_navLinks, .Contact_year"
          leftReach={0.42}
        />

        <HeroTitle className="HomeHero_title" aria-label={title.join(' ')}>
          <span className="HomeHero_titlePart" aria-hidden="true">
            {title[0].split(' ').map((word, idx) => (
              <span key={idx} className="HomeHero_word">
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <SlicedText
                    text={word}
                    from="0%"
                    iterations={TITLE_SLICES}
                    show={true}
                    delay={0.08 * idx}
                  />
                </motion.span>
              </span>
            ))}
          </span>

          <Sep />

          <DomainTitle domains={domains} slices={TITLE_SLICES} delay={0.16} />
        </HeroTitle>


        <div className="HomeHero_content">
          <div className="HomeHero_description">
            <BodyCopyLarge as="span" className="HomeHero_pre">
              <div>
                <RevealMask show={true}>—</RevealMask>
                <br />
                <RevealMask show={true}>info info</RevealMask>
              </div>
            </BodyCopyLarge>

            <Subtitle className="HomeHero_descriptionLabel">
              {description.map((line, idx) => (
                <BumpLine
                  key={idx}
                  register={registerLine}
                  className={`HomeHero_line${idx > 0 ? ' HomeHero_neg' : ''}`}
                >
                  <RevealMask
                    show={true}
                    delay={0.05 * idx}
                    className="HomeHero_reveal"
                  >
                    {line}
                  </RevealMask>
                </BumpLine>
              ))}
            </Subtitle>

            {/* A short version of About > Contact. */}
            <BodyCopyLarge as="div" className="HomeHero_sayHi">
              <span className="HomeHero_sayHiLine">
                <RevealMask show={true} delay={0.55}>
                  <span className="HomeHero_sayHiLabel">Say hi</span>{' '}
                  <a href="mailto:rajdevc123@gmail.com" className="HomeHero_sayHiLink">
                    rajdevc123@gmail.com
                  </a>
                </RevealMask>
              </span>
              <span className="HomeHero_sayHiLine">
                <RevealMask show={true} delay={0.6}>
                  <a
                    href="https://linkedin.com/in/chirag-rajdeo"
                    target="_blank"
                    rel="noreferrer"
                    className="HomeHero_sayHiLink"
                  >
                    LinkedIn
                  </a>
                </RevealMask>
              </span>
              <span className="HomeHero_sayHiLine">
                <RevealMask show={true} delay={0.65}>
                  <a
                    href="/Chirag_Rajdeo_Resume_2026.pdf"
                    download="Chirag_Rajdeo_Resume_2026.pdf"
                    className="HomeHero_sayHiLink"
                  >
                    Resume (PDF)
                  </a>
                </RevealMask>
              </span>
            </BodyCopyLarge>
          </div>
        </div>

      </section>
    </div>
  );
}

export default HomeHero;
