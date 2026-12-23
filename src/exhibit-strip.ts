/** The exhibit strip is a jump menu (index.html); underline the cell of the exhibit being read. */
export function watchExhibitStrip(): void {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.exhibit-strip-item')];
  let frame = 0;
  const mark = (): void => {
    frame = 0;
    // An exhibit is current once its top has passed just under the sticky top bar.
    const line = (document.querySelector('.cl-topbar')?.getBoundingClientRect().bottom ?? 0) + 32;
    const targets = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
    let current = -1;
    targets.forEach((target, i) => {
      if (target && target.getBoundingClientRect().top <= line) current = i;
    });
    // Past the end of the last exhibit (Further reading and below), no cell is current.
    if (current === targets.length - 1 && (targets[current]?.getBoundingClientRect().bottom ?? 0) < line) current = -1;
    links.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll', () => {
    if (!frame) frame = requestAnimationFrame(mark);
  }, { passive: true });
  window.addEventListener('resize', mark);
  mark();
}
