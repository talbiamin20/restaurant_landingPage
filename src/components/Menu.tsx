import { useRef, useState } from 'react';
import { COURSES, SIDES } from '../data';
import { onScreen, scrollTo, view, world } from '../lib/motion';
import { AddButton, Tear, useScene } from './shared';

export default function Menu() {
  const [active, setActive] = useState(0);
  const last = useRef(0);
  const blocks = useRef<(HTMLElement | null)[]>([]);
  const course = COURSES[active];

  const ref = useScene<HTMLElement>('menu', () => {
    if (!onScreen('menu')) return;
    let now = 0;
    blocks.current.forEach((b, i) => {
      if (b && b.getBoundingClientRect().top < view.h * 0.5) now = i;
    });
    if (now !== last.current) {
      last.current = now;
      world.course = now;
      setActive(now);
    }
  });

  return (
    <section
      id="menu"
      ref={ref}
      className="menu"
      style={{ '--paint': course.paint, '--accent': course.accent } as React.CSSProperties}
    >
      <Tear fill="var(--paint)" seed={21} />
      <h2 className="sr-only">Menu</h2>

      <nav className="menu-tabs" aria-label="Courses">
        <ul>
          {COURSES.map((c, i) => (
            <li key={c.id}>
              <a
                href={`#${c.id}`}
                aria-current={i === active ? 'true' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  scrollTo(`#${c.id}`);
                }}
              >
                <span className="tab-long">{c.name}</span>
                <span className="tab-short">{c.short}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="menu-body">
        <div className="menu-courses">
          {COURSES.map((c, i) => (
            <article key={c.id} id={c.id} className="course" ref={(n) => { blocks.current[i] = n; }}>
              <header>
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.script}</p>
                </div>
                <img src={`/${c.dish}.webp`} alt="" loading="lazy" decoding="async" />
              </header>
              <ul>
                {c.items.map((it) => (
                  <li key={it.id} className="row">
                    <div className="row-text">
                      <h4>{it.name}</h4>
                      <p>{it.note}</p>
                    </div>
                    <span className="price">${it.price}</span>
                    <AddButton id={it.id} />
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="menu-stage" data-menu-stage role="img" aria-label={course.alt}>
          <img key={course.dish} className="gl-off" src={`/${course.dish}.webp`} alt="" />
        </div>
      </div>

      <div className="sides">
        <h3>Also on the pass</h3>
        <ul>
          {SIDES.map((s) => (
            <li key={s.id}>
              <h4>{s.name}</h4>
              <span className="price">${s.price}</span>
              <AddButton id={s.id} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
