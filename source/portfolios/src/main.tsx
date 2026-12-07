import { createRoot } from 'react-dom/client';
import { useLayoutEffect, useRef, useState } from 'react';
import { content } from './content';
import { Art, Scene, Demo } from './role';
import './style.css';

function ScrollStory() {
  const wrapper = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  useLayoutEffect(() => {
    const motion = matchMedia('(min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!motion.matches || !wrapper.current || !stage.current) return;
      const rect = wrapper.current.getBoundingClientRect();
      const travel = rect.height - stage.current.getBoundingClientRect().height;
      setProgress(travel > 0 ? Math.max(0, Math.min(1, -rect.top / travel)) : 0);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    motion.addEventListener('change', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('pageshow', schedule);
      motion.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <section id="case-study" className="story" aria-labelledby="story-title">
    <div className="shell section-intro">
      <p className="label">01 / The case study</p>
      <h2 id="story-title">{content.story.title}</h2>
      <p>{content.story.intro}</p>
      <a className="text-link" href="#story-notes">Read the steps ↓</a>
    </div>
    <div className="scroll-wrap" ref={wrapper} style={{ height: `${content.story.height}svh` }}>
      <div className="sticky" ref={stage} data-progress={progress.toFixed(4)} aria-hidden="true">
        <div className="shell stage">
          <div className="stage-top label"><span>{content.title} / LIVE PLATE</span><span>{Math.round(progress * 100).toString().padStart(2, '0')}%</span></div>
          <Scene p={progress} />
          <div className="progress"><i style={{ transform: `scaleX(${progress})` }} /></div>
        </div>
      </div>
    </div>
    <div id="story-notes" className="shell transcript" tabIndex={-1}>
      <p className="label">Field notes / {content.story.steps.length} frames</p>
      <ol>{content.story.steps.map(([title, text]) => <li key={title} data-fit><strong>{title}</strong><p>{text}</p></li>)}</ol>
    </div>
  </section>;
}

function Portfolio() {
  return <>
    <a href="#main" className="skip">Skip to content</a>
    <header className="shell masthead"><a href="#top" className="brand"><i /> {content.name}</a><nav aria-label="Primary"><a href="#work">Work</a><a href="#contact">Contact</a></nav></header>
    <main id="main" tabIndex={-1}>
      <section id="top" className="shell hero" aria-labelledby="headline">
        <div className="hero-copy">
          <p className="label"><b>{content.index} / 11</b> {content.role}</p>
          <h1 id="headline">{content.headline}</h1>
          <p className="lead">{content.description}</p>
          <div className="actions"><a href="#case-study" className="button primary">Explore the case <span aria-hidden="true">↘</span></a><a href="#work" className="text-link">View work</a></div>
        </div>
        <figure className="hero-art" aria-hidden="true"><Art /><figcaption className="label"><span>FIG. {content.index} / {content.title}</span><span>●</span></figcaption></figure>
      </section>
      <ScrollStory />
      <section id="demo" className="demo-section" aria-labelledby="demo-title"><div className="shell demo-layout">
        <div><p className="label">02 / Try it</p><h2 id="demo-title">{content.demo[0]}</h2><p>{content.demo[1]}</p></div>
        <div className="demo-panel"><Demo /></div>
      </div></section>
      <section id="work" className="shell work" aria-labelledby="work-title">
        <p className="label">03 / Project index</p><h2 id="work-title">Selected work</h2>
        <div className="projects">{content.projects.map(([title, detail, tradeoff], index) => <article key={title}>
          <p className="label">EXP. 0{index + 1} / Sample project</p><h3>{title}</h3><p>{detail}</p><p className="small">{tradeoff}</p>
        </article>)}</div>
      </section>
      <footer id="contact" className="contact"><div className="shell">
        <p className="label">04 / Contact</p><h2>{content.contactLine}</h2><p>{content.name} · {content.role}</p>
        {content.email ? <a className="button primary" href={`mailto:${content.email}`}>Email {content.name}</a> : <p className="small">Portfolio concept · Sample profile</p>}
        {content.resume && <a className="text-link" href={content.resume}>Résumé</a>}
        <a href="#top" className="text-link">Back to top ↑</a>
      </div></footer>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<Portfolio />);
