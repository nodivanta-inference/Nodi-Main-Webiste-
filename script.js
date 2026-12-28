(function () {
  'use strict';

  const header = document.getElementById('site-header');
  const navToggle = document.querySelector('.nav-toggle');
  const navMenu = document.getElementById('nav-menu');
  const dropdowns = Array.from(document.querySelectorAll('.nav-dropdown'));
  const mobileMq = window.matchMedia('(max-width: 760px)');
  const main = document.getElementById('main');
  const footer = document.querySelector('.site-footer');

  // Sticky / Overlay header state (transparent at top of 100vh hero, solid white on scroll or menu open)
  const heroEl = document.querySelector('.hero');
  const updateHeader = () => {
    if (!header) return;
    const scrolled = window.scrollY > 8;
    header.classList.toggle('is-scrolled', scrolled);
    if (document.body.classList.contains('has-immersive-hero')) {
      const threshold = heroEl ? Math.max(heroEl.offsetHeight - 90, 80) : 80;
      const menuOpen = navMenu && navMenu.classList.contains('is-open');
      const ddOpen = dropdowns.some((d) => d.classList.contains('is-open'));
      header.classList.toggle('is-solid', window.scrollY > threshold || menuOpen || ddOpen);
    }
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
      updateHeader();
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
    if (!e.target.closest('.nav-dropdown')) {
      closeDropdowns();
      updateHeader();
    }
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
    updateHeader();
    if (restoreFocus) navToggle.focus();
  };

  const openNav = () => {
    if (!navToggle || !navMenu) return;
    navToggle.setAttribute('aria-expanded', 'true');
    navToggle.setAttribute('aria-label', 'Close navigation menu');
    navMenu.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    setInert(true);
    updateHeader();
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

  // Full-Viewport 3D Perspective Inference Plane & Atmospheric Horizon (Satlyt-inspired spatial depth)
  const heroCanvas = document.getElementById('hero-inference-canvas');
  if (heroCanvas && heroCanvas.getContext) {
    const ctx = heroCanvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = null;

    const resize = () => {
      const parent = heroCanvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      heroCanvas.width = rect.width * dpr;
      heroCanvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // 3D perspective camera helper projecting onto right-weighted horizon focal point
    const project = (x, y, z, vpX, vpY, fov) => {
      const scale = fov / (fov + z);
      return {
        x: vpX + x * scale,
        y: vpY + y * scale,
        s: scale
      };
    };

    const pulses = Array.from({ length: 18 }, (_, i) => ({
      lane: (i % 9) - 4,
      z: (i * 95) % 1400,
      speed: 2.2 + (i % 4) * 0.55,
      inbound: i % 3 !== 0
    }));

    let tick = 0;
    const render = () => {
      const w = heroCanvas.clientWidth;
      const h = heroCanvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      // 1. Deep nocturnal atmosphere + curved planetary/terrestrial horizon glow on upper-left limb
      const sky = ctx.createLinearGradient(0, 0, w, h);
      sky.addColorStop(0, '#060C14');
      sky.addColorStop(0.55, '#0B1724');
      sky.addColorStop(1, '#07101A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Subtle atmospheric earth/horizon limb on upper-left (echoing Satlyt's natural physical grounding)
      const limbX = -w * 0.18;
      const limbY = h * 0.18;
      const limbR = Math.max(w, h) * 0.52;
      const atmo = ctx.createRadialGradient(limbX, limbY, limbR * 0.82, limbX, limbY, limbR * 1.06);
      atmo.addColorStop(0, 'rgba(35, 59, 83, 0.34)');
      atmo.addColorStop(0.65, 'rgba(78, 124, 168, 0.22)');
      atmo.addColorStop(0.86, 'rgba(130, 178, 220, 0.12)');
      atmo.addColorStop(1, 'rgba(7, 14, 23, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(limbX, limbY, limbR * 1.06, 0, Math.PI * 2);
      ctx.fill();

      // Thin crisp horizon arc
      ctx.beginPath();
      ctx.arc(limbX, limbY, limbR * 0.91, -0.35, 1.15);
      ctx.strokeStyle = 'rgba(145, 190, 232, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 2. Vanishing point for the receding 3D inference array plane (weighted right so left text breathes)
      const vpX = w >= 760 ? w * 0.64 : w * 0.54;
      const vpY = h * 0.43;
      const fov = 520;
      const deckY = 175;
      const maxZ = 1450;
      const lanes = 6;
      const laneSpacing = 88;

      // Ambient glow around the distant Inference Core monolith
      const coreGlow = ctx.createRadialGradient(vpX, vpY - 18, 6, vpX, vpY - 18, 220);
      coreGlow.addColorStop(0, 'rgba(135, 182, 224, 0.28)');
      coreGlow.addColorStop(0.45, 'rgba(35, 59, 83, 0.22)');
      coreGlow.addColorStop(1, 'rgba(7, 14, 23, 0)');
      ctx.fillStyle = coreGlow;
      ctx.fillRect(0, 0, w, h);

      // 3. Draw dark reflective 3D modular array panels (receding toward the core)
      const zStep = 110;
      const zOffset = (tick * 0.45) % zStep;
      for (let z = maxZ; z >= 40; z -= zStep) {
        const z1 = z - zOffset;
        const z2 = Math.max(10, z1 - zStep * 0.88);
        if (z1 < 20) continue;

        for (let l = -lanes; l < lanes; l++) {
          const x1 = l * laneSpacing + 4;
          const x2 = (l + 1) * laneSpacing - 4;
          const p1 = project(x1, deckY, z1, vpX, vpY, fov);
          const p2 = project(x2, deckY, z1, vpX, vpY, fov);
          const p3 = project(x2, deckY, z2, vpX, vpY, fov);
          const p4 = project(x1, deckY, z2, vpX, vpY, fov);

          const depthAlpha = Math.max(0.04, Math.min(0.42, 1 - z1 / maxZ));
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.lineTo(p4.x, p4.y);
          ctx.closePath();

          // Dark specular tile fill + crisp architectural seam
          ctx.fillStyle = `rgba(17, 33, 50, ${depthAlpha * 0.85})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(140, 182, 222, ${depthAlpha * 0.55})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();

          // Precision node dot on panel corner
          if ((l + Math.round(z / zStep)) % 2 === 0) {
            ctx.beginPath();
            ctx.arc((p1.x + p3.x) * 0.5, (p1.y + p3.y) * 0.5, Math.max(0.8, 1.8 * p1.s), 0, Math.PI * 2);
            ctx.fillStyle = `rgba(165, 204, 240, ${depthAlpha * 0.7})`;
            ctx.fill();
          }
        }
      }

      // 4. Longitudinal perspective rails converging into the Inference Core
      for (let l = -lanes; l <= lanes; l++) {
        const near = project(l * laneSpacing, deckY, 15, vpX, vpY, fov);
        const far = project(l * laneSpacing, deckY, maxZ, vpX, vpY, fov);
        ctx.beginPath();
        ctx.moveTo(near.x, near.y);
        ctx.lineTo(far.x, far.y);
        ctx.strokeStyle = l === 0 ? 'rgba(180, 214, 245, 0.42)' : 'rgba(120, 162, 202, 0.18)';
        ctx.lineWidth = l === 0 ? 1.3 : 0.8;
        ctx.stroke();
      }

      // 5. Flowing inference signal pulses traveling along the 3D rails
      pulses.forEach((p) => {
        if (!reducedMotion) {
          p.z += p.inbound ? p.speed * 3.2 : -p.speed * 3.2;
          if (p.z > maxZ) p.z = 30;
          if (p.z < 30) p.z = maxZ;
        }
        const lx = p.lane * laneSpacing;
        const head = project(lx, deckY - 1, p.z, vpX, vpY, fov);
        const tailZ = p.inbound ? Math.max(20, p.z - 85) : Math.min(maxZ, p.z + 85);
        const tail = project(lx, deckY - 1, tailZ, vpX, vpY, fov);

        const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        grad.addColorStop(0, 'rgba(140, 188, 232, 0)');
        grad.addColorStop(1, p.inbound ? 'rgba(255, 255, 255, 0.92)' : 'rgba(135, 192, 245, 0.95)');
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.2, 2.8 * head.s);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(head.x, head.y, Math.max(1.4, 3.2 * head.s), 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
      });

      // 6. Architectural 3D Inference Core structure rising at the horizon focal point
      const baseZ = maxZ * 0.92;
      const tiers = [
        { w: 170, yTop: 40, yBot: deckY },
        { w: 112, yTop: -42, yBot: 40 },
        { w: 58, yTop: -105, yBot: -42 }
      ];
      tiers.forEach((tr, idx) => {
        const bl = project(-tr.w, tr.yBot, baseZ, vpX, vpY, fov);
        const br = project(tr.w, tr.yBot, baseZ, vpX, vpY, fov);
        const trp = project(tr.w, tr.yTop, baseZ, vpX, vpY, fov);
        const tlp = project(-tr.w, tr.yTop, baseZ, vpX, vpY, fov);

        ctx.beginPath();
        ctx.moveTo(bl.x, bl.y);
        ctx.lineTo(br.x, br.y);
        ctx.lineTo(trp.x, trp.y);
        ctx.lineTo(tlp.x, tlp.y);
        ctx.closePath();
        ctx.fillStyle = idx === 2 ? 'rgba(35, 59, 83, 0.92)' : 'rgba(18, 34, 52, 0.88)';
        ctx.fill();
        ctx.strokeStyle = idx === 2 ? 'rgba(210, 232, 252, 0.75)' : 'rgba(140, 182, 222, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      });

      // Subtle beacon pulse at apex of Inference Core
      const apex = project(0, -74, baseZ, vpX, vpY, fov);
      const pulseR = 4 + Math.sin(tick * 0.05) * 1.5;
      ctx.beginPath();
      ctx.arc(apex.x, apex.y, pulseR * 3.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(160, 206, 248, 0.16)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(apex.x, apex.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Elevated workflow arcs branching above the core (representing apps & workflows built on top)
      [-2.4, -1.1, 1.1, 2.4].forEach((arcLane, i) => {
        const end = project(arcLane * 190, -130 - (i % 2) * 36, 520, vpX, vpY, fov);
        ctx.beginPath();
        ctx.moveTo(apex.x, apex.y);
        ctx.quadraticCurveTo((apex.x + end.x) * 0.5, Math.min(apex.y, end.y) - 34, end.x, end.y);
        ctx.strokeStyle = 'rgba(150, 195, 236, 0.22)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(end.x, end.y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(220, 238, 255, 0.8)';
        ctx.fill();
      });

      if (!reducedMotion) {
        tick += 1;
        rafId = window.requestAnimationFrame(render);
      }
    };

    render();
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
