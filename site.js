// Mobile menu
(function () {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.side-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', function () {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '×' : '☰';
  });
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      if (window.innerWidth <= 820) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = '☰';
      }
    });
  });
})();

// Projects page: click a category sign to open its projects.
// Links such as projects.html#transportation or projects.html#machine-learning open a category directly.
(function () {
  const picker = document.querySelector('[data-project-picker]');
  if (!picker) return;
  const signs = picker.querySelectorAll('[data-target]');
  const panels = document.querySelectorAll('.project-panel');
  const hint = document.querySelector('.projects-hint');
  const ids = Array.from(signs).map(function (s) { return s.dataset.target; });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function show(id, scroll) {
    signs.forEach(function (s) {
      const on = s.dataset.target === id;
      s.classList.toggle('is-active', on);
      s.setAttribute('aria-expanded', String(on));
    });
    panels.forEach(function (p) { p.classList.toggle('is-open', p.id === id); });
    picker.classList.toggle('has-choice', Boolean(id));
    if (hint) hint.hidden = Boolean(id);
    if (id && scroll) {
      const panel = document.getElementById(id);
      if (panel.getBoundingClientRect().top > window.innerHeight * 0.55) {
        panel.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  signs.forEach(function (s) {
    s.addEventListener('click', function () {
      const id = s.dataset.target;
      try { history.replaceState(null, '', '#' + id); } catch (e) { /* ignore */ }
      show(id, true);
    });
  });

  function fromHash() {
    const id = location.hash.slice(1);
    show(ids.indexOf(id) >= 0 ? id : null, false);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
