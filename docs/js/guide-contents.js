// Marks the section being read in a guide's "In this guide" list.
(() => {
  const links = [...document.querySelectorAll('.dp-guide .boundary-contents a')];
  const heads = links.map(a => document.getElementById(a.hash.slice(1)));
  if (!links.length || heads.includes(null)) return;
  const mark = () => {
    let current = -1;
    heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.3) current = i; });
    links.forEach((a, i) => i === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  let queued = false;
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mark(); }); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  mark();
})();
