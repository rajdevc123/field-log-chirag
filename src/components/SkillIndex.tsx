'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RELATIONS, SKILL_PILLARS } from '@/content/skills';

// The skill stack as a collapsible index. At first glance only the four
// areas of practice show; each opens to its sections, set side by side with
// their tools underneath. A short line invites a click, and the first time the
// index comes into view the + markers nudge one after another. The hint fades
// once anything has been opened.
// Items that cross into another practice carry a dotted underline; hovering
// one lights up whatever it connects to.

export function SkillIndex() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<boolean[]>(() => SKILL_PILLARS.map(() => false));
  const [nudge, setNudge] = useState(false);

  const related = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const link = (a: string, b: string) => map.set(a, (map.get(a) ?? new Set()).add(b));
    RELATIONS.forEach(([a, b]) => {
      link(a, b);
      link(b, a);
    });
    return map;
  }, []);
  const [active, setActive] = useState<string | null>(null);
  const lit = active ? related.get(active) : undefined;

  // Nudge the + markers once, when the index first comes well into view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setNudge(true);
        timer = window.setTimeout(() => setNudge(false), 2000);
      },
      { rootMargin: '0px 0px -30% 0px', threshold: 0.6 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, []);

  const anyOpen = open.some(Boolean);
  const toggle = (i: number) => {
    setOpen((prev) => prev.map((v, j) => (j === i ? !v : v)));
  };

  const state = (key: string) => {
    if (!related.has(key)) return '';
    if (key === active) return ' is-active';
    if (lit?.has(key)) return ' is-related';
    return ' has-links';
  };
  const hoverProps = (key: string) =>
    related.has(key)
      ? {
          onMouseEnter: () => setActive(key),
          onMouseLeave: () => setActive(null),
          onFocus: () => setActive(key),
          onBlur: () => setActive(null),
          tabIndex: 0,
        }
      : {};

  return (
    <div ref={rootRef} className={`SkillIndex_root${nudge ? ' is-nudging' : ''}`}>
      <p className={`SkillIndex_hint${anyOpen ? ' is-hidden' : ''}`}>
        Open a capability to see the tools and methods behind it
      </p>
      {SKILL_PILLARS.map((p, i) => {
        const panelId = `skills-${p.code}`;
        return (
          <section
            key={p.code}
            className={`SkillIndex_pillar${open[i] ? ' is-open' : ''}`}
            style={{ '--i': i } as React.CSSProperties}
          >
            <h3 className="SkillIndex_pillarHead">
              <button
                type="button"
                className="SkillIndex_toggle"
                aria-expanded={open[i]}
                aria-controls={panelId}
                onClick={() => toggle(i)}
              >
                <span className="SkillIndex_code">{p.code}</span>
                <span className="SkillIndex_pillarTitle">{p.title}</span>
                <span className="SkillIndex_count">{p.subs.length} areas</span>
                <span className="SkillIndex_icon" aria-hidden="true" />
              </button>
            </h3>
            <div id={panelId} className="SkillIndex_panel" role="region" aria-label={p.title}>
              <div className="SkillIndex_panelInner">
                <div className="SkillIndex_subs" style={{ '--subs': p.subs.length } as React.CSSProperties}>
                  {p.subs.map((s) => (
                    <div key={s.code} className="SkillIndex_sub">
                      <h4 className="SkillIndex_subHead">
                        <span className="SkillIndex_code">{s.code}</span>
                        <span className={`SkillIndex_subTitle${state(s.code)}`} {...hoverProps(s.code)}>
                          {s.title}
                        </span>
                      </h4>
                      <ul className="SkillIndex_items">
                        {[...(s.tools ?? []), ...(s.methods ?? [])].map((item) => (
                          <li key={item} className="SkillIndex_item">
                            <span className={`SkillIndex_itemText${state(item)}`} {...hoverProps(item)}>
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default SkillIndex;
