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

  // Interactive System Stack Explorer (Homepage hero)
  const stackTabs = Array.from(document.querySelectorAll('.stack-tab'));
  if (stackTabs.length) {
    const titleEl = document.getElementById('stack-readout-title');
    const descEl = document.getElementById('stack-readout-desc');
    const selectTab = (tab) => {
      stackTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      if (titleEl) titleEl.textContent = tab.dataset.title || '';
      if (descEl) descEl.textContent = tab.dataset.desc || '';
    };
    stackTabs.forEach((tab) => {
      tab.addEventListener('click', () => selectTab(tab));
    });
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
