// Talon's symbol glitch on the pictures: now and then, and on hover, red and cyan slices slip sideways (css/site.css).
const calm = matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.glitch').forEach((box, i) => {
  box.style.setProperty('--src', `url("${box.querySelector('img').src}")`);
  box.style.setProperty('--late', `${-i * 2.3}s`);
});
const mark = document.querySelector('#mark');
const spin = () => { if (calm.matches) mark.pause(); else mark.play().catch(() => {}); };
calm.addEventListener('change', spin); spin();
