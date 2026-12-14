'use client';

import { useEffect } from 'react';
import { initializeProcessNavigation } from '@/components/marketing/process-navigation';

// Keep every movement on the navigation clock, including pauses and manual tab changes.
// Times are authored at 1x. The shared clock applies the homepage's 2.5x playback rate.
function animateFrame(frame: HTMLElement, start: number, duration: number, first: boolean, last: boolean) {
  const effects: Animation[] = [];
  function cue(element: Element, delay: number, length: number, frames: Keyframe[], fill: FillMode = 'both') {
    const animation = element.animate(frames, {
      delay, duration: length, easing: 'cubic-bezier(.22,.75,.22,1)', fill,
    });
    animation.pause();
    effects.push(animation);
  }

  if (!first) {
    cue(frame, -440, 1340, [
      { opacity: 0, transform: 'translateY(6%) scale(.94)' },
      { opacity: 1, transform: 'none' },
    ], 'backwards');
  }
  if (!last) {
    cue(frame, duration - 840, 1040, [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translateY(-5%) scale(.96)' },
    ], 'forwards');
  }

  frame.querySelectorAll<HTMLElement>('[data-rise]').forEach(element => {
    cue(element, Number(element.dataset.rise), 1350, [
      { opacity: 0, transform: 'translateY(1.6em) scale(.96)' },
      { opacity: 1, transform: 'none' },
    ]);
  });
  frame.querySelectorAll<HTMLElement>('[data-pop]').forEach(element => {
    cue(element, Number(element.dataset.pop), 1150, [
      { opacity: 0, transform: 'scale(.5)' },
      { opacity: 1, transform: 'scale(1.08)', offset: .7 },
      { opacity: 1, transform: 'scale(1)' },
    ]);
  });

  const gauge = frame.querySelector('.gauge span');
  if (gauge) cue(gauge, 180, 2600, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }]);

  const typing = frame.querySelector<HTMLElement>('.typing');
  if (typing) {
    cue(typing, 1050, Number(typing.dataset.until) - 1050, [
      { opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 1, offset: .84 }, { opacity: 0 },
    ]);
    typing.querySelectorAll('i').forEach((dot, i) => {
      cue(dot, 1400 + i * 270, 1000, [
        { transform: 'none' }, { transform: 'translateY(-65%)' }, { transform: 'none' },
      ]);
    });
  }

  const route = frame.querySelector('[data-draw]');
  if (route) {
    cue(route, 300, 4100, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }]);
    cue(frame, 0, duration, [{ scale: '1' }, { scale: '1.055' }]);
  }
  frame.querySelectorAll<HTMLElement>('[data-file]').forEach(paper => {
    const index = Number(paper.dataset.file);
    cue(paper, index * 2700 - 750, 2150, [
      { opacity: 0, transform: 'translateY(-55%) rotate(-6deg)' },
      { opacity: 1, transform: 'translateY(3%) rotate(.5deg)', offset: .65 },
      { opacity: 1, transform: 'none' },
    ]);
  });

  // Only seek animations that are in or near the current transition.
  let previous = -Infinity;
  return {
    name: frame.dataset.frame,
    end: start + duration,
    render(time: number) {
      const local = Math.max(-440, Math.min(time - start, duration + 200));
      if (local === previous) return;
      previous = local;
      for (const effect of effects) effect.currentTime = local;
    },
    destroy() { effects.forEach(effect => effect.cancel()); },
  };
}

function createScene(figure: HTMLElement) {
  const control = figure.querySelector<HTMLButtonElement>('.ml-sequence-control')!;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const frames = Array.from(figure.querySelectorAll<HTMLElement>('[data-frame]'));
  let duration = 0;
  const clips = frames.map((frame, i) => {
    const clip = animateFrame(frame, duration, Number(frame.dataset.duration), i === 0, i === frames.length - 1);
    duration = clip.end;
    return clip;
  });
  let visible = false;
  let paused = false;
  let current = 0;
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .4;
  }, { threshold: .4 });
  observer.observe(figure);

  function render(time: number) {
    clips.forEach(clip => clip.render(time));
    current = clips.findIndex(clip => time < clip.end);
    if (current === -1) current = clips.length - 1;
  }
  function updateControl() {
    const next = clips[(current + 1) % clips.length];
    control.dataset.mode = motion.matches ? 'static' : paused ? 'paused' : 'playing';
    control.ariaLabel = motion.matches ? `Voir la suite · ${next.name}`
      : paused ? 'Reprendre l’animation' : 'Mettre l’animation en pause';
  }
  function reset() {
    paused = false;
    render(motion.matches ? clips[0].end - 1100 : 0);
    updateControl();
  }
  function toggle() {
    if (motion.matches) render(clips[(current + 1) % clips.length].end - 1100);
    else paused = !paused;
    updateControl();
  }
  function changeMotion() {
    if (motion.matches) render(clips[current].end - 1100);
    updateControl();
  }
  control.addEventListener('click', toggle);
  motion.addEventListener('change', changeMotion);
  control.hidden = false;
  figure.dataset.ready = 'true';
  reset();

  return {
    duration, render, reset,
    canPlay: () => visible && !paused && !motion.matches,
    destroy() {
      observer.disconnect();
      control.removeEventListener('click', toggle);
      motion.removeEventListener('change', changeMotion);
      control.hidden = true;
      delete figure.dataset.ready;
      clips.forEach(clip => clip.destroy());
    },
  };
}

export function ScenePlayer() {
  useEffect(() => {
    const scenes = Array.from(document.querySelectorAll<HTMLElement>('.ml-process .scene'), createScene);
    const dispose = initializeProcessNavigation(...scenes);
    return () => {
      dispose?.();
      scenes.forEach(scene => scene.destroy());
    };
  }, []);
  return null;
}
