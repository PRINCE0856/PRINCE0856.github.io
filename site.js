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

// Projects page: two tabs, Transportation and Machine learning.
// Links such as projects.html#machine-learning open a tab directly.
(function () {
  const tablist = document.querySelector('[data-project-picker]');
  if (!tablist) return;
  const tabs = Array.from(tablist.querySelectorAll('[data-target]'));
  const panels = document.querySelectorAll('.project-panel');
  const ids = tabs.map(function (t) { return t.dataset.target; });

  function show(id) {
    tabs.forEach(function (t) {
      const on = t.dataset.target === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) { p.classList.toggle('is-open', p.id === id); });
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () {
      try { history.replaceState(null, '', '#' + t.dataset.target); } catch (e) { /* ignore */ }
      show(t.dataset.target);
    });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus(); next.click();
    });
  });

  function fromHash() {
    const id = location.hash.slice(1);
    show(ids.indexOf(id) >= 0 ? id : ids[0]);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
