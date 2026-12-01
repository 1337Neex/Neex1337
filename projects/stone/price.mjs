export function animatePrice(element) {
  const target = 20000;
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: 0, useGrouping: false
  });
  const duration = 700;
  const start = performance.now();
  let frame;

  function finish() {
    cancelAnimationFrame(frame);
    element.textContent = formatter.format(target);
  }

  function tick(now) {
    const time = Math.min(1, Math.max(0, (now - start) / duration));
    if (time === 1) {
      finish();
      return;
    }

    const progress = time * time * (3 - 2 * time);
    element.textContent = formatter.format(Math.round(target * progress));
    frame = requestAnimationFrame(tick);
  }

  element.textContent = formatter.format(0);
  frame = requestAnimationFrame(tick);
  return { finish };
}
