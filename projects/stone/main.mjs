import { faceChapter, orbitStart, priceChapter, signoffChapter, watchPose } from './motion.mjs?v=stone-1';
import { animatePrice } from './price.mjs?v=story-4';

const page = document.documentElement;
const stage = document.querySelector('.stage');
const canvas = document.querySelector('.watch');
const chapters = [...document.querySelectorAll('.chapter')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const price = document.querySelector('#watch-price-value [aria-hidden]');
const priceSection = chapters[priceChapter];
const signoffSection = chapters[signoffChapter];
const editorial = chapters.slice(faceChapter, priceChapter);
const narrow = matchMedia('(max-width: 710px)');
const drag = { yaw: 0, pitch: 0 };
const openingHoldMs = 750;
const openingMotionMs = 2400;
const openingYaw = watchPose(0).yaw;
const lightPaper = [229, 230, 226];
const darkPaper = [21, 25, 22];

let watch;
let frame = 0;
let stops = [];
let selected = -1;
let target = 0;
let progress = 0;
let pointer;
let lastTime = 0;
let timeInOverview = 0;
let priceAnimation;
let lastDark;
let lastShift;
let openingYawLimit = .46;
let lastReveal = 0;

function measureScroll() {
  const position = scrollY;
  let next = stops.findIndex(top => top > position + 1);
  if (next < 0) next = stops.length;
  const previous = Math.max(next - 1, 0);
  target = next === stops.length ? previous :
    previous + (position - stops[previous]) / Math.max(1, stops[next] - stops[previous]);
  target = Math.max(0, Math.min(chapters.length - 1, target));
  selected = previous;
  canvas.classList.toggle('is-automatic', selected >= orbitStart);
  requestRender();
}

function measure() {
  const position = scrollY;
  stops = chapters.map(chapter => chapter.getBoundingClientRect().top + position);
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  openingYawLimit = narrow.matches ? .46 : Math.max(.32, Math.min(.46, width / height * .32));
  watch?.resize(width, height, narrow.matches);
  measureScroll();
}

function setColors(dark) {
  if (dark === lastDark) return;
  lastDark = dark;
  page.style.setProperty('--stage', 'rgb(' + lightPaper.map((value, i) => Math.round(value + (darkPaper[i] - value) * dark)).join(',') + ')');
  page.style.setProperty('--scale', (.62 - dark * .42).toFixed(2));
  const lightInk = dark > .545;
  page.style.setProperty('--ink', lightInk ? '#fff' : dark > .32 ? '#080b08' : '#202421');
  page.style.setProperty('--sub', lightInk ? (dark < .69 ? '#fff' : '#d2d9d0') : (dark > .32 ? '#080b08' : '#414841'));
  page.style.setProperty('--line', lightInk ? '#f1f3ec38' : '#20242136');
}

function render(now) {
  frame = 0;
  if (!watch || document.hidden) return;
  const elapsed = lastTime ? now - lastTime : 16;
  const delta = Math.min(elapsed, 32);
  lastTime = now;
  const still = reducedMotion.matches;
  const goal = still ? selected : target;
  progress = still || Math.abs(goal - progress) < .001 ? goal :
    progress + (goal - progress) * (1 - Math.exp(-delta / 78));
  const inOverview = progress < .18 && target < .18;
  const openingEnd = openingHoldMs + openingMotionMs;
  const animate = !still && inOverview && !pointer && timeInOverview < openingEnd;
  if (animate) timeInOverview = Math.min(openingEnd, timeInOverview + elapsed);
  const phase = Math.max(0, (timeInOverview - openingHoldMs) / openingMotionMs);
  const shine = inOverview && !still ? (1 - Math.cos(phase * 2 * Math.PI)) / 2 : 0;
  const swing = shine * .12 * (1 - progress / .18);
  draw(swing, shine);
  if ((animate && timeInOverview < openingEnd) || progress !== goal) requestRender();
  else lastTime = 0;
}

function draw(swing, shine) {
  const pose = watchPose(progress, narrow.matches);
  setColors(pose.dark);
  if (selected === 0) swing = Math.min(swing, openingYawLimit - pose.yaw - drag.yaw);
  watch.render(pose, drag, swing, shine);
  const reveal = Math.round(pose.reveal * 1000) / 1000;
  if (reveal !== lastReveal) {
    lastReveal = reveal;
    document.body.classList.toggle('is-stone-reveal', reveal > 0);
    document.body.style.setProperty('--stone-reveal', reveal);
  }
  const shift = progress < orbitStart ? 0 : Math.round((pose.x - .154) * 11700) / 100;
  if (shift !== lastShift) {
    lastShift = shift;
    stage.style.setProperty('--stage-shift', `${shift}vw`);
  }
  const priceStart = priceChapter - .045;
  const priceEnd = priceChapter + .25;
  const showingPrice = progress >= priceStart && progress <= priceEnd;
  document.body.classList.toggle('is-closing-frame', progress >= priceChapter - .045);
  document.body.classList.toggle('is-reading-frame', pose.reading > .15);
  priceSection.classList.toggle('is-settled', showingPrice);
  signoffSection.classList.toggle('is-settled', progress >= signoffChapter - .10);
  editorial.forEach((chapter, index) => {
    const positionInChapter = progress - faceChapter - index;
    chapter.classList.toggle('is-settled', positionInChapter >= -.08 && positionInChapter <= .25);
  });
  // Leave a margin outside the visible range so small scroll movements don't restart the count.
  if (target < priceStart - .075 || target > priceEnd + .075) {
    priceAnimation?.finish();
    priceAnimation = undefined;
  } else if (showingPrice && target >= priceStart && target <= priceEnd && !priceAnimation && !reducedMotion.matches) {
    priceAnimation = animatePrice(price);
  }
}

function requestRender() {
  if (!frame && watch && !document.hidden) frame = requestAnimationFrame(render);
}

function showFallback() {
  watch = null;
  document.body.classList.remove('scene-ready', 'is-closing-frame', 'is-reading-frame', 'is-stone-reveal');
  stage.style.removeProperty('--stage-shift');
  document.dispatchEvent(new Event('watchfallback'));
  for (const property of ['--stage', '--scale', '--ink', '--sub', '--line']) page.style.removeProperty(property);
  measure();
}

reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) priceAnimation?.finish();
  measure();
});
window.addEventListener('scroll', measureScroll, { passive: true });
window.addEventListener('resize', measure, { passive: true });
document.fonts.ready.then(measure);
document.addEventListener('visibilitychange', () => {
  lastTime = 0;
  if (document.hidden && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else requestRender();
});
for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener('click', event => {
    const chapter = document.getElementById(link.hash.slice(1));
    if (!chapter || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    drag.yaw = drag.pitch = 0;
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    chapter.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    chapter.querySelector('h1, h2')?.focus({ preventScroll: true });
  });
}
for (const heading of document.querySelectorAll('.chapter h1, .chapter h2')) heading.tabIndex = -1;

canvas.addEventListener('pointerdown', event => {
  if (!watch || reducedMotion.matches || target >= orbitStart || event.button !== 0 || pointer) return;
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', event => {
  if (pointer?.id !== event.pointerId) return;
  const maxYaw = selected === 0 ? openingYawLimit - openingYaw : 1.5;
  const maxPitch = selected === 0 ? .25 : .5;
  drag.yaw = Math.max(-1.5, Math.min(maxYaw, drag.yaw + (event.clientX - pointer.x) * .009));
  drag.pitch = Math.max(-maxPitch, Math.min(maxPitch, drag.pitch + (event.clientY - pointer.y) * .006));
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  requestRender();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (pointer?.id !== event.pointerId) return;
    pointer = null;
    canvas.classList.remove('dragging');
    requestRender();
  });
}
let orbitChapter = 0;
window.addEventListener('scroll', () => {
  if (orbitChapter === selected) return;
  orbitChapter = selected;
  drag.yaw = drag.pitch = 0;
  if (selected >= orbitStart && pointer && canvas.hasPointerCapture(pointer.id)) {
    canvas.releasePointerCapture(pointer.id);
  }
}, { passive: true });

measure();
try {
  const { createWatch } = await import('./watch.mjs?v=mobile-2');
  watch = createWatch(canvas, showFallback);
  document.body.classList.add('scene-ready');
  measure();
  const initialChapter = chapters.find(chapter => '#' + chapter.id === location.hash);
  if (initialChapter) initialChapter.scrollIntoView({ behavior: 'instant' });
  measureScroll();
  progress = reducedMotion.matches ? selected : target;
  draw(0, 0);
  requestRender();
} catch (error) {
  console.info('3D недоступно, показаны изображения часов', error);
  showFallback();
}
