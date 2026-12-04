// Prototype behaviour only: mobile menu, mock inquiry forms and motion.
// Nothing is sent anywhere and no analytics or tags are loaded.
(function () {
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('primary-nav');
  if (toggle && nav) {
    var label = toggle.querySelector('.menu-toggle__label');
    var setOpen = function (open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (label) label.textContent = open ? 'Close' : 'Menu';
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', function (e) {
      if (e.matches) setOpen(false);
    });
  }

  // Mock forms: validate required fields, then show a prototype notice in
  // place of a submission. No data leaves the page.
  document.querySelectorAll('form[data-mock-form]').forEach(function (form) {
    var status = form.querySelector('.form-status');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstInvalid = null;
      form.querySelectorAll('[required]').forEach(function (input) {
        var err = document.getElementById(input.id + '-error');
        var ok = input.checkValidity();
        input.setAttribute('aria-invalid', ok ? 'false' : 'true');
        if (err) err.hidden = ok;
        if (!ok && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }
      if (status) {
        status.hidden = false;
        status.focus();
      }
    });
  });

  // Header gains its rule once the page has scrolled.
  var header = document.querySelector('.site-header');
  var onScrollHeader = function () {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  var root = document.documentElement;
  if (!root.classList.contains('motion')) return;

  // ---- Scroll reveals ----
  // Only elements that start below the fold are hidden, so nothing the
  // visitor can already see ever blinks out. Siblings stagger by index.
  var groups = [
    '.section-top', '.intro__grid > *', '.included li', '.rooms-grid > *',
    '.duo > *', '.nearby li', '.map-preview', '.split > *', '.audience li',
    '.band-list li', '.rewards-strip__inner > *', '.closing__inner > *',
    '.book-band__inner > *', '.glance__grid > div', '.prose > *', '.notice'
  ];
  var targets = [];
  var fold = window.innerHeight * 0.92;
  document.querySelectorAll(groups.join(',')).forEach(function (el) {
    if (el.hasAttribute('data-reveal') || el.closest('[data-reveal]') || el.closest('.page-head, .hero-home')) return;
    if (el.getBoundingClientRect().top < fold) return;
    var siblings = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.matches(groups.join(',')); });
    el.style.setProperty('--d', String(Math.min(siblings.indexOf(el), 5)));
    el.setAttribute('data-reveal', '');
    targets.push(el);
  });

  var show = function (el) { el.classList.add('is-in'); };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
  } else {
    targets.forEach(show);
  }

  // Failsafes: anything already scrolled past (anchor jumps, restored scroll
  // position) shows at once, and after 3s nothing above the viewport bottom
  // may still be hidden.
  var sweep = function (all) {
    targets.forEach(function (el) {
      if (el.classList.contains('is-in')) return;
      if (all || el.getBoundingClientRect().top < window.innerHeight) show(el);
    });
  };
  window.addEventListener('load', function () { sweep(false); });
  setTimeout(function () {
    sweep(false);
    // Entrances finish by ~1.9s. If the animation clock is frozen or heavily
    // throttled (background tabs, capture tools), jump them to their end
    // state so the headline is never left hidden.
    if (document.getAnimations) {
      document.getAnimations().forEach(function (a) {
        if (a.playState !== 'finished' && /^(rise|settle|unveil)$/.test(a.animationName || '')) a.finish();
      });
    }
  }, 3000);
  window.addEventListener('hashchange', function () { sweep(false); });
  window.addEventListener('beforeprint', function () { sweep(true); });

  // ---- Panorama drift ----
  // The hero image eases from 1.06 to 1 as it scrolls out: a garnish on a
  // composition that has already landed.
  var pano = document.querySelector('.hero-home__pano .photo');
  if (pano) {
    var fill = pano.querySelector('.photo__fill');
    var ticking = false;
    var update = function () {
      ticking = false;
      var r = pano.getBoundingClientRect();
      var p = Math.min(Math.max((window.innerHeight - r.top) / (window.innerHeight + r.height), 0), 1);
      if (fill) fill.style.setProperty('--pano-scale', (1.06 - p * 0.06).toFixed(4));
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }
})();
