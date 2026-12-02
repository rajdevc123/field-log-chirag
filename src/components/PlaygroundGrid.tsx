'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { PlaygroundItem } from '@/content/getPlayground';
import { easeOutExpo } from './easings';
import { BodyCopyLarge, BodyCopyMedium, Title } from './Text';
import { RevealMask } from './RevealMask';
import { PageTitle } from './MarqueeHeading';

function splitPlaygroundTitle(title: string): [string, string] {
  const clean = title.replace(/\s*—\s*/g, ' ').trim();
  const words = clean.split(/\s+/);
  if (words.length <= 1) return [clean, 'Study'];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

function isVideoSrc(src: string) {
  return /\.(mp4|webm|mov)$/i.test(src);
}

function isImageSrc(src: string) {
  return /\.(png|jpg|jpeg|webp|svg|gif)$/i.test(src);
}

function isHtmlSrc(src: string) {
  return /\.html(\?.*)?$/i.test(src);
}

const playgroundHref = (slug: string) =>
  `/playground?open=${encodeURIComponent(slug)}`;

/** Let modified clicks (new tab, etc.) fall through to the browser. */
function isPlainClick(e: React.MouseEvent) {
  return !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
}

/**
 * Thumbnail loop for the "More in Playground" strip. It rests on a still and
 * plays only while its card is hovered or focused, so the strip doesn't
 * compete with the piece being watched.
 */
function SwitcherVideo({ src, poster }: { src: string; poster?: string }) {
  const ref = React.useRef<HTMLVideoElement>(null);

  React.useEffect(() => {
    const video = ref.current;
    const card = video?.closest('a');
    if (!video || !card) return;
    const play = () => {
      video.play().catch(() => {});
    };
    const stop = () => {
      video.pause();
      video.currentTime = 0;
    };
    card.addEventListener('mouseenter', play);
    card.addEventListener('focus', play);
    card.addEventListener('mouseleave', stop);
    card.addEventListener('blur', stop);
    return () => {
      card.removeEventListener('mouseenter', play);
      card.removeEventListener('focus', play);
      card.removeEventListener('mouseleave', stop);
      card.removeEventListener('blur', stop);
    };
  }, []);

  return (
    <video
      ref={ref}
      // Without a poster, the fragment makes Safari paint the first frame.
      src={poster ? src : `${src}#t=0.1`}
      muted
      loop
      playsInline
      preload="metadata"
      poster={poster || undefined}
    />
  );
}

function PlaygroundMediaViewer({ item }: { item: PlaygroundItem }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);

  useEffect(() => {
    const handleFsChange = () => {
      const active = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement
      );
      setIsFullscreen(active);
      if (!active) {
        setIsCssFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Explicitly release media decoder / range stream when switching pieces
  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (vid) {
        try {
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
        } catch {
          // ignore
        }
      }
    };
  }, [item.embed]);

  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;

    if (isCssFullscreen) {
      setIsCssFullscreen(false);
      setIsFullscreen(false);
      return;
    }

    if (
      document.fullscreenElement ||
      (document as any).webkitFullscreenElement
    ) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          (document as any).webkitExitFullscreen();
        }
      } catch (e) {
        console.error(e);
      }
      setIsFullscreen(false);
      return;
    }

    try {
      if (container.requestFullscreen) {
        await container.requestFullscreen();
        setIsFullscreen(true);
      } else if ((container as any).webkitRequestFullscreen) {
        (container as any).webkitRequestFullscreen();
        setIsFullscreen(true);
      } else {
        setIsCssFullscreen(true);
        setIsFullscreen(true);
      }
    } catch {
      setIsCssFullscreen(true);
      setIsFullscreen(true);
    }
  };

  const isHtml = item.embed && isHtmlSrc(item.embed);
  const isVideo = item.embed && isVideoSrc(item.embed);
  const isImage = item.embed && isImageSrc(item.embed);

  return (
    <div
      ref={containerRef}
      className={`Playground_mediaCard ${
        isCssFullscreen ? 'Playground_cssFullscreen' : ''
      }`}
    >
      {isHtml ? (
        <div className="Playground_iframeContainer">
          <div className="Playground_interactiveBar">
            <span className="Playground_interactiveHint">
              Interactive 3D · Click to Play
            </span>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="Playground_actionBtn"
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 size={13} strokeWidth={2.2} />
                  <span>Exit</span>
                </>
              ) : (
                <>
                  <Maximize2 size={13} strokeWidth={2.2} />
                  <span>Fullscreen</span>
                </>
              )}
            </button>
          </div>
          <iframe
            src={item.embed}
            title={item.title}
            allow="accelerometer; autoplay; fullscreen; gyroscope"
            className="Playground_iframeElement"
          />
        </div>
      ) : isVideo ? (
        <div className="Playground_mediaContainer">
          <video
            ref={videoRef}
            key={item.embed}
            src={item.embed}
            autoPlay
            loop
            playsInline
            controls
            preload="metadata"
            poster={item.poster || undefined}
            className="Playground_videoElement"
          />
        </div>
      ) : isImage ? (
        <div className="Playground_mediaContainer">
          <img
            src={item.embed}
            alt={item.title}
            className="Playground_imageElement"
          />
        </div>
      ) : (
        <div className="Playground_mediaContainer">
          <img
            src={item.thumbnail}
            alt={item.title}
            className="Playground_imageElement"
          />
        </div>
      )}
    </div>
  );
}

export function PlaygroundGrid({ items }: { items: PlaygroundItem[] }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  // True when the open piece was pushed onto history from this page, so
  // closing it can step back instead of stacking another grid entry.
  const openedFromGridRef = useRef(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    searchParams.get('open')
  );
  const [hoveredSlug, setHoveredSlug] = useState<string>(
    items[0]?.slug || ''
  );

  useEffect(() => {
    const paramOpen = searchParams.get('open');
    setSelectedSlug(paramOpen);
  }, [searchParams]);

  const activeItem =
    items.find((item) => item.slug === selectedSlug) || null;
  const focusedItem =
    activeItem ||
    items.find((item) => item.slug === hoveredSlug) ||
    items[0];

  const totalStr = String(items.length).padStart(2, '0');
  const currentStr = focusedItem ? focusedItem.displayNumber : '01';

  const cardRefs = useRef<(HTMLElement | null)[]>([]);

  // The open piece lives in the URL (?open=<slug>) so it can be linked to and
  // browser Back closes it. Opening from the grid pushes a history entry;
  // switching between open pieces replaces it.
  const openExperiment = (slug: string, mode: 'push' | 'replace' = 'push') => {
    setSelectedSlug(slug);
    if (mode === 'push') {
      openedFromGridRef.current = true;
      router.push(playgroundHref(slug), { scroll: false });
    } else {
      router.replace(playgroundHref(slug), { scroll: false });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeExperiment = () => {
    setSelectedSlug(null);
    if (openedFromGridRef.current) {
      openedFromGridRef.current = false;
      router.back();
    } else {
      router.replace('/playground', { scroll: false });
    }
  };

  // Escape key closes selected piece back to grid; Arrow keys cycle pieces
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedSlug) {
        e.preventDefault();
        closeExperiment();
      } else if (
        (e.key === 'ArrowRight' || e.key === 'ArrowDown') &&
        selectedSlug
      ) {
        e.preventDefault();
        const idx = items.findIndex((i) => i.slug === selectedSlug);
        if (idx !== -1) {
          openExperiment(items[(idx + 1) % items.length].slug, 'replace');
        }
      } else if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowUp') &&
        selectedSlug
      ) {
        e.preventDefault();
        const idx = items.findIndex((i) => i.slug === selectedSlug);
        if (idx !== -1) {
          openExperiment(
            items[(idx - 1 + items.length) % items.length].slug,
            'replace'
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, selectedSlug]);

  // Demand-driven parallax card motion on scroll (sleeps when idle or in detail view)
  useEffect(() => {
    if (selectedSlug) return;

    let rafId = 0;
    let currentScroll = window.scrollY;
    let running = false;

    const updateParallax = () => {
      const targetScroll = window.scrollY;
      const diff = targetScroll - currentScroll;
      currentScroll += diff * 0.14;

      const isDesktop = window.matchMedia('(min-width: 900px)').matches;
      for (let i = 0; i < cardRefs.current.length; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        if (!isDesktop) {
          el.style.transform = '';
          continue;
        }
        const speed = i % 2 === 1 ? -0.05 : 0.025;
        const yOffset = currentScroll * speed;
        el.style.transform = `translate3d(0, ${yOffset}px, 0)`;
      }

      if (Math.abs(diff) > 0.5) {
        rafId = requestAnimationFrame(updateParallax);
      } else {
        running = false;
      }
    };

    const onScroll = () => {
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(updateParallax);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafId);
    };
  }, [selectedSlug]);

  const activeTitleParts = activeItem
    ? splitPlaygroundTitle(activeItem.title)
    : ['Playground'];

  const otherItems = React.useMemo(() => {
    if (!activeItem) return items;
    return items.filter((i) => i.slug !== activeItem.slug);
  }, [activeItem, items]);

  return (
    <div id="projects" className="Projects_projects">
      <div className="Spacer_spacer" />

      {/* Top-Left Title: "Playground" in grid view, or the selected piece's 2-line title when clicked */}
      <div key={activeItem ? activeItem.slug : 'playground-root'}>
        <PageTitle
          title={activeTitleParts}
          titleOffset={activeItem ? ['38%', '46%'] : ['45%']}
          show={true}
        />
      </div>

      {/* Top-Right Counter */}
      <div
        className={`ProjectsList_progressWrapper ${
          activeItem ? 'Playground_progressWrapper' : ''
        }`}
      >
        <div className="ProjectsList_current">
          <RevealMask show={true}>
            <Title as="span" className="ProjectsList_currentLabel">
              {currentStr}
            </Title>
          </RevealMask>
        </div>
        <div className="ProjectsList_rest">
          <RevealMask show={true} delay={0.1}>
            <Title as="span" className="ProjectsList_sep">
              /
            </Title>
          </RevealMask>
          <RevealMask show={true} delay={0.2}>
            <Title as="span" className="ProjectsList_totalLabel">
              {totalStr}
            </Title>
          </RevealMask>
        </div>
      </div>

      {!activeItem ? (
        /* STATE 1: Clean Thumbnail Grid */
        <motion.section
          key="playground-grid"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="Playground_gridSection"
          style={{
            marginTop: 'max(2.5rem, 5vw)',
            paddingBottom: 'calc(var(--indent) * 8)',
            display: 'grid',
            gridTemplateColumns:
              'repeat(auto-fill, minmax(min(100%, 400px), 1fr))',
            gap: 'var(--indent)',
            width: '100%',
          }}
        >
          {items.map((item, idx) => (
            <article
              key={item.slug}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              onMouseEnter={() => setHoveredSlug(item.slug)}
              className="Playground_cardArticle"
              style={{ willChange: 'transform' }}
            >
              {/* Whole-card link, layered over the media so the live
                  iframe preview isn't nested inside an <a>. */}
              <Link
                href={playgroundHref(item.slug)}
                scroll={false}
                className="Playground_cardLink"
                aria-label={`${item.displayNumber}. ${item.title}`}
                onFocus={() => setHoveredSlug(item.slug)}
                onClick={(e) => {
                  if (!isPlainClick(e)) return;
                  e.preventDefault();
                  openExperiment(item.slug);
                }}
              />
              <div className="MediaGrid_mediaContent">
                {isVideoSrc(item.thumbnail) ? (
                  <video
                    src={item.thumbnail}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    poster={item.poster || undefined}
                  />
                ) : isHtmlSrc(item.thumbnail) ? (
                  <iframe
                    src={item.thumbnail}
                    title={item.title}
                    tabIndex={-1}
                    loading="lazy"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      border: 0,
                      display: 'block',
                      pointerEvents: 'none',
                      zIndex: 2,
                    }}
                  />
                ) : (
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    loading="lazy"
                  />
                )}
              </div>
              <div className="PlaygroundMobile_cardMeta" aria-hidden="true">
                <BodyCopyMedium as="span">
                  {item.displayNumber}. {item.title}
                </BodyCopyMedium>
              </div>
            </article>
          ))}
        </motion.section>
      ) : (
        /* STATE 2: Option B — In-Flow Dual-Column (Data on Left, Media on Right) */
        <motion.div
          key={`playground-detail-${activeItem.slug}`}
          className="Playground_detail"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: easeOutExpo }}
        >
          <div className="Playground_detailLayout">
            {/* Left Column: Metadata */}
            <aside className="Playground_detailSidebar">
              <div className="List_listWrapper Project_role">
                <BodyCopyLarge className="List_listTitle">
                  <RevealMask show={true} delay={0.08}>
                    Medium & Tools
                  </RevealMask>
                </BodyCopyLarge>
                <ul>
                  <li className="List_listItem">
                    <BodyCopyMedium>
                      <RevealMask show={true} delay={0.14}>
                        {activeItem.tech.join(' / ')}
                      </RevealMask>
                    </BodyCopyMedium>
                  </li>
                </ul>
              </div>

              <div
                className="List_listWrapper Project_summary"
                style={{ whiteSpace: 'normal', maxWidth: '32rem' }}
              >
                <BodyCopyLarge className="List_listTitle">
                  <RevealMask show={true} delay={0.24}>
                    Summary
                  </RevealMask>
                </BodyCopyLarge>
                <ul>
                  {activeItem.note && (
                    <li className="List_listItem">
                      <BodyCopyMedium>
                        <RevealMask show={true} delay={0.3}>
                          {activeItem.note}
                        </RevealMask>
                      </BodyCopyMedium>
                    </li>
                  )}
                  {activeItem.content &&
                    activeItem.content !== activeItem.note && (
                      <li
                        className="List_listItem"
                        style={{ marginTop: '0.75em' }}
                      >
                        <BodyCopyMedium>
                          <RevealMask show={true} delay={0.36}>
                            {activeItem.content}
                          </RevealMask>
                        </BodyCopyMedium>
                      </li>
                    )}
                </ul>
              </div>
            </aside>

            {/* Right Column: Clean Media Viewport + Switcher */}
            <section className="Playground_mediaColumn">
              <PlaygroundMediaViewer item={activeItem} />

              {/* Switcher Strip of other experiments (excludes active item & avoids heavy 3D iframes in tiny thumbs) */}
              <nav
                className="Playground_switcherSection"
                aria-label="More in Playground"
              >
                <div className="Playground_switcherHeader">
                  <span className="Playground_switcherLabel">
                    More in Playground
                  </span>
                  <Link
                    href="/playground"
                    scroll={false}
                    className="Playground_switcherAll"
                    onClick={(e) => {
                      if (!isPlainClick(e)) return;
                      e.preventDefault();
                      closeExperiment();
                    }}
                  >
                    All pieces
                  </Link>
                </div>
                <div className="Playground_switcherGrid">
                  {otherItems.map((other) => (
                    <Link
                      key={other.slug}
                      href={playgroundHref(other.slug)}
                      replace
                      scroll={false}
                      className="Playground_switcherCard"
                      aria-label={other.title}
                      onClick={(e) => {
                        if (!isPlainClick(e)) return;
                        e.preventDefault();
                        openExperiment(other.slug, 'replace');
                      }}
                    >
                      <div className="Playground_switcherThumb">
                        {isVideoSrc(other.thumbnail) ? (
                          <SwitcherVideo
                            src={other.thumbnail}
                            poster={other.poster}
                          />
                        ) : isHtmlSrc(other.thumbnail) ? (
                          other.poster ? (
                            <img
                              src={other.poster}
                              alt=""
                              loading="lazy"
                            />
                          ) : null
                        ) : (
                          <img
                            src={other.thumbnail}
                            alt={other.title}
                            loading="lazy"
                          />
                        )}
                      </div>
                      <div className="Playground_switcherCardMeta">
                        <span className="Playground_switcherNum">
                          {other.displayNumber}
                        </span>
                        <span className="Playground_switcherTitle">
                          {other.title}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </nav>
            </section>
          </div>
        </motion.div>
      )}
    </div>
  );
}

export default PlaygroundGrid;
