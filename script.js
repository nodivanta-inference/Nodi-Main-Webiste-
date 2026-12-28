(function () {
  'use strict';

  const header = document.getElementById('site-header');
  const navToggle = document.querySelector('.nav-toggle');
  const navMenu = document.getElementById('nav-menu');
  const dropdowns = Array.from(document.querySelectorAll('.nav-dropdown'));
  const mobileMq = window.matchMedia('(max-width: 760px)');
  const main = document.getElementById('main');
  const footer = document.querySelector('.site-footer');

  // Sticky header border emphasis
  const updateHeader = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    window.requestAnimationFrame(() => {
      updateHeader();
      ticking = false;
    });
    ticking = true;
  }, { passive: true });
  updateHeader();

  // Dropdown menus
  const closeDropdowns = (except = null) => {
    dropdowns.forEach((dd) => {
      if (dd === except) return;
      dd.classList.remove('is-open');
      const btn = dd.querySelector('.nav-dropdown-toggle');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  };

  dropdowns.forEach((dd) => {
    const btn = dd.querySelector('.nav-dropdown-toggle');
    if (!btn) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !dd.classList.contains('is-open');
      closeDropdowns(willOpen ? dd : null);
      dd.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });
    dd.addEventListener('focusout', (e) => {
      if (mobileMq.matches) return;
      if (!dd.contains(e.relatedTarget)) {
        dd.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.nav-dropdown')) closeDropdowns();
  });

  // Mobile menu with inert background & focus trap
  const getFocusable = (el) =>
    Array.from(el.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter((n) => n.offsetParent !== null);

  const setInert = (state) => {
    [main, footer].forEach((el) => {
      if (!el) return;
      if (state) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
      }
    });
  };

  const closeNav = (restoreFocus = true) => {
    if (!navToggle || !navMenu) return;
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open navigation menu');
    navMenu.classList.remove('is-open');
    document.body.style.overflow = '';
    setInert(false);
    closeDropdowns();
    if (restoreFocus) navToggle.focus();
  };

  const openNav = () => {
    if (!navToggle || !navMenu) return;
    navToggle.setAttribute('aria-expanded', 'true');
    navToggle.setAttribute('aria-label', 'Close navigation menu');
    navMenu.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    setInert(true);
    const items = getFocusable(navMenu);
    if (items[0]) items[0].focus();
  };

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const open = navToggle.getAttribute('aria-expanded') === 'true';
      open ? closeNav(true) : openNav();
    });
    navMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (mobileMq.matches) closeNav(false);
        else closeDropdowns();
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (navMenu.classList.contains('is-open')) {
          e.preventDefault();
          closeNav(true);
        } else {
          closeDropdowns();
        }
        return;
      }
      if (e.key === 'Tab' && navMenu.classList.contains('is-open')) {
        const items = [navToggle, ...getFocusable(navMenu)];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    mobileMq.addEventListener('change', () => {
      if (!mobileMq.matches && navMenu.classList.contains('is-open')) closeNav(false);
    });
  }

  // Reusable Horizontal Pill-Tab Groups (supports keyboard arrow nav + clean panel toggle)
  const tabGroups = Array.from(document.querySelectorAll('[data-tab-group]'));
  tabGroups.forEach((group) => {
    const tabs = Array.from(group.querySelectorAll('[role="tab"]'));
    const panels = Array.from(group.querySelectorAll('[role="tabpanel"]'));
    if (!tabs.length) return;

    const activate = (tab) => {
      const targetId = tab.getAttribute('aria-controls');
      tabs.forEach((t) => {
        const isActive = t === tab;
        t.setAttribute('aria-selected', String(isActive));
        t.setAttribute('tabindex', isActive ? '0' : '-1');
      });
      panels.forEach((p) => {
        p.hidden = p.id !== targetId;
      });
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const next = tabs[(idx + 1) % tabs.length];
          activate(next);
          next.focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
          activate(prev);
          prev.focus();
        }
      });
    });
  });

  // Full-bleed edge-to-edge inference-platform canvas background (replace with MP4/WebM when generated)
  const heroCanvas = document.getElementById('hero-inference-canvas');
  if (heroCanvas && heroCanvas.getContext && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ctx = heroCanvas.getContext('2d');
    let rafId = null;
    const resize = () => {
      const rect = heroCanvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      heroCanvas.width = rect.width * dpr;
      heroCanvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const sources = [
      { rx: 0.42, ry: 0.16, label: 'Health' },
      { rx: 0.38, ry: 0.46, label: 'Education' },
      { rx: 0.44, ry: 0.78, label: 'Water & Agri' },
      { rx: 0.56, ry: 0.90, label: 'Sensors' }
    ];
    const outputs = [
      { rx: 0.90, ry: 0.18, label: 'Client Apps' },
      { rx: 0.93, ry: 0.48, label: 'Workflows' },
      { rx: 0.88, ry: 0.78, label: 'Field Systems' }
    ];

    let t = 0;
    const draw = () => {
      const w = heroCanvas.clientWidth;
      const h = heroCanvas.clientHeight;
      const cx = w * 0.69;
      const cy = h * 0.49;
      ctx.clearRect(0, 0, w, h);

      // Subtle architectural grid across the whole hero canvas
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      const step = 64;
      for (let x = 0; x < w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Expansive concentric rings centered in the right open space
      [70, 130, 200, 290, 400].forEach((r, i) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = i < 2 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      const drawStream = (node, i, outbound) => {
        const nx = w * node.rx;
        const ny = h * node.ry;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(cx, cy);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const progress = ((t * 0.004) + i * 0.23) % 1;
        const px = outbound ? cx + (nx - cx) * progress : nx + (cx - nx) * progress;
        const py = outbound ? cy + (ny - cy) * progress : ny + (cy - ny) * progress;
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#132333';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        if (w >= 760) {
          ctx.font = '500 11px Inter, sans-serif';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
          ctx.textAlign = 'center';
          ctx.fillText(node.label, nx, ny + 18);
        }
      };

      sources.forEach((n, i) => drawStream(n, i, false));
      outputs.forEach((n, i) => drawStream(n, i + 2, true));

      // Central NodiVanta inference core
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillStyle = '#233B53';
      ctx.textAlign = 'center';
      ctx.fillText('Inference', cx, cy + 4);

      t += 1;
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);
    window.addEventListener('beforeunload', () => { if (rafId) cancelAnimationFrame(rafId); });
  }

  // Polarity-flip Expandable Cards (Engagements, Ecosystem, Programs)
  const expCards = Array.from(document.querySelectorAll('.exp-card'));
  expCards.forEach((card) => {
    const trigger = card.querySelector('.exp-trigger');
    const labelSpan = card.querySelector('.exp-toggle-text');
    if (!trigger) return;

    trigger.addEventListener('click', () => {
      const willOpen = !card.classList.contains('is-open');
      card.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
      if (labelSpan) labelSpan.textContent = willOpen ? 'Hide details' : 'View details';
    });
  });

  // Open expandable card automatically if linked via hash (e.g. ecosystem.html#language-hub)
  if (window.location.hash) {
    const target = document.querySelector(window.location.hash);
    if (target && target.classList.contains('exp-card')) {
      target.classList.add('is-open');
      const trig = target.querySelector('.exp-trigger');
      const lbl = target.querySelector('.exp-toggle-text');
      if (trig) trig.setAttribute('aria-expanded', 'true');
      if (lbl) lbl.textContent = 'Hide details';
    }
  }

  // Country Switcher Tabs (Local Language Model Hub — Uganda first)
  const countryTabs = Array.from(document.querySelectorAll('.country-tab'));
  if (countryTabs.length) {
    const noteEl = document.getElementById('country-note');
    const countries = {
      uganda: '<strong>Uganda (Initial focus · In design):</strong> Programme architecture is focused on community participation, review standards, and evaluation pathways for local-language voice and text models. No datasets or models are published yet.',
      rwanda: '<strong>Rwanda (Future expansion):</strong> Considered for future expansion once local-language scope and partners are agreed. No language datasets or services are active here yet. Rwanda currently hosts the separate Applied Intelligence & Robotics Data Hub.',
      kenya: '<strong>Kenya (Future expansion):</strong> Planned for future expansion once regional partnerships are established. Work has not started.',
      tanzania: '<strong>Tanzania (Future expansion):</strong> Planned for future expansion once regional partnerships are established. Work has not started.',
      ghana: '<strong>Ghana (Future expansion):</strong> Planned for future expansion once regional partnerships are established. Work has not started.'
    };
    countryTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        countryTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        if (noteEl) noteEl.innerHTML = countries[tab.dataset.country] || countries.uganda;
      });
    });
  }

  // Contact form validation + ?interest= prefill
  const enquiryForm = document.getElementById('enquiry-form');
  if (enquiryForm) {
    const typeSelect = enquiryForm.querySelector('#type');
    const formStatus = document.getElementById('form-status');
    const interest = new URLSearchParams(window.location.search).get('interest');
    if (interest && typeSelect) {
      const match = Array.from(typeSelect.options).find(
        (opt) => opt.value.toLowerCase() === interest.toLowerCase()
      );
      if (match) typeSelect.value = match.value;
    }

    const fieldIds = ['name', 'org', 'email', 'type', 'message'];
    const setErr = (id, msg) => {
      const input = enquiryForm.querySelector('#' + id);
      const err = enquiryForm.querySelector('#' + id + '-error');
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) err.textContent = msg || '';
    };
    fieldIds.forEach((id) => {
      const input = enquiryForm.querySelector('#' + id);
      if (input) input.addEventListener('input', () => setErr(id, ''));
    });

    enquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      fieldIds.forEach((id) => setErr(id, ''));
      if (formStatus) formStatus.textContent = '';

      const name = enquiryForm.querySelector('#name').value.trim();
      const org = enquiryForm.querySelector('#org').value.trim();
      const emailInput = enquiryForm.querySelector('#email');
      const email = emailInput.value.trim();
      const type = typeSelect ? typeSelect.value : 'System Challenge';
      const message = enquiryForm.querySelector('#message').value.trim();

      let firstInvalid = null;
      if (!name) { setErr('name', 'Enter your full name.'); firstInvalid = firstInvalid || enquiryForm.querySelector('#name'); }
      if (!org) { setErr('org', 'Enter your organization.'); firstInvalid = firstInvalid || enquiryForm.querySelector('#org'); }
      if (!email) { setErr('email', 'Enter your work email.'); firstInvalid = firstInvalid || emailInput; }
      else if (!emailInput.validity.valid) { setErr('email', 'Enter a valid email address.'); firstInvalid = firstInvalid || emailInput; }
      if (!message) { setErr('message', 'Describe your enquiry or project context.'); firstInvalid = firstInvalid || enquiryForm.querySelector('#message'); }

      if (firstInvalid) {
        if (formStatus) formStatus.textContent = 'Check the highlighted fields above.';
        firstInvalid.focus();
        return;
      }

      const subject = encodeURIComponent(`${type} - ${org}`);
      const body = encodeURIComponent(`Name: ${name}\nOrganization: ${org}\nEmail: ${email}\nTopic: ${type}\n\nDetails:\n${message}\n`);
      if (formStatus) formStatus.textContent = 'Opening your email client...';
      window.location.href = `mailto:hello@nodivanta.com?subject=${subject}&body=${body}`;
    });
  }
})();
