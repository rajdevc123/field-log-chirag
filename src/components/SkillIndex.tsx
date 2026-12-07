'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RELATIONS, SKILL_PILLARS } from '@/content/skills';

// The skill stack as a collapsible index. At first glance only the four
// areas of practice show; each opens to its sections, set side by side with
// their tools underneath. If the visitor hasn't opened any by the time the
// index is well into view, all four cascade open on their own.
// Items that cross into another practice carry a dotted underline; hovering
// one lights up whatever it connects to.

const AUTO_OPEN_AT = 0.6; // index top above 60% of the viewport height
const CASCADE_MS = 180;

export function SkillIndex() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<boolean[]>(() => SKILL_PILLARS.map(() => false));
  const touched = useRef(false);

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

  // Cascade open once the index has been scrolled well into view.
  useEffect(() => {
    const timers: number[] = [];
    const check = () => {
      const el = rootRef.current;
      if (!el || touched.current) return done();
      if (window.scrollY <= 0) return;
      if (el.getBoundingClientRect().top > window.innerHeight * AUTO_OPEN_AT) return;
      done();
      SKILL_PILLARS.forEach((_, i) => {
        timers.push(
          window.setTimeout(() => {
            if (touched.current) return;
            setOpen((prev) => prev.map((v, j) => (j === i ? true : v)));
          }, i * CASCADE_MS)
        );
      });
    };
    const done = () => window.removeEventListener('scroll', check);
    window.addEventListener('scroll', check, { passive: true });
    return () => {
      done();
      timers.forEach(clearTimeout);
    };
  }, []);

  const toggle = (i: number) => {
    touched.current = true;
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
    <div ref={rootRef} className="SkillIndex_root">
      {SKILL_PILLARS.map((p, i) => {
        const panelId = `skills-${p.code}`;
        return (
          <section key={p.code} className={`SkillIndex_pillar${open[i] ? ' is-open' : ''}`}>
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
