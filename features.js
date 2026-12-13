(() => {
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const videos = all('video[autoplay]');
  const reveals = all('.story-card.feat-media, #features .feat-device, #features .feat-copy');
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const heroStage = document.querySelector('.hero-mac-stage');
  const heroBody = heroStage && heroStage.querySelector('.mac-body');

  if (heroStage && heroBody && !reducedMotion) {
    heroStage.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const bounds = heroStage.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      heroBody.style.setProperty('--hero-rotate-x', `${-y * 2.4}deg`);
      heroBody.style.setProperty('--hero-rotate-y', `${x * 4.5}deg`);
    });
    heroStage.addEventListener('pointerleave', () => {
      heroBody.style.setProperty('--hero-rotate-x', '0deg');
      heroBody.style.setProperty('--hero-rotate-y', '0deg');
    });
  }

  if (!('IntersectionObserver' in window)) {
    reveals.forEach((element) => element.classList.add('in'));
    videos.forEach((video) => video.play().catch(() => {}));
    return;
  }

  const videoObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    });
  }, { rootMargin: '120px 0px', threshold: 0 });
  videos.forEach((video) => videoObserver.observe(video));

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) target.classList.add('in');
    });
  }, { threshold: 0.15 });
  reveals.forEach((element) => revealObserver.observe(element));
})();
