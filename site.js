// Menu button: on phones it opens and closes the menu; on larger screens it
// collapses and expands the left sidebar (the choice is remembered).
(function () {
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.side-nav');
  if (!toggle || !nav) return;
  const mobile = window.matchMedia('(max-width: 820px)');
  let collapsed = false;
  try { collapsed = localStorage.getItem('navCollapsed') === '1'; } catch (e) { /* ignore */ }

  function apply() {
    if (mobile.matches) {
      document.body.classList.remove('nav-collapsed');
      const open = nav.classList.contains('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      toggle.textContent = open ? '×' : '☰';
    } else {
      nav.classList.remove('open');
      document.body.classList.toggle('nav-collapsed', collapsed);
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.setAttribute('aria-label', collapsed ? 'Show sidebar' : 'Hide sidebar');
      toggle.textContent = '☰';
    }
  }

  toggle.addEventListener('click', function () {
    if (mobile.matches) {
      nav.classList.toggle('open');
    } else {
      collapsed = !collapsed;
      try { localStorage.setItem('navCollapsed', collapsed ? '1' : '0'); } catch (e) { /* ignore */ }
    }
    apply();
  });
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      if (mobile.matches) { nav.classList.remove('open'); apply(); }
    });
  });
  if (mobile.addEventListener) mobile.addEventListener('change', apply);
  apply();
  // Turn on the slide animation only after the first layout, so pages do not animate on load
  requestAnimationFrame(function () { document.body.classList.add('nav-ready'); });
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
