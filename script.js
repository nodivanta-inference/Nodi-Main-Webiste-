(function () {
  'use strict';

  const header = document.getElementById('site-header');
  const navToggle = document.querySelector('.nav-toggle');
  const navMenu = document.getElementById('nav-menu');
  const dropdowns = Array.from(document.querySelectorAll('.nav-dropdown'));
  const mobileMq = window.matchMedia('(max-width: 760px)');
  const main = document.getElementById('main');
  const footer = document.querySelector('.site-footer');

  // Sticky header border emphasis on scroll
  const setHeaderState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    window.requestAnimationFrame(() => {
      setHeaderState();
      ticking = false;
    });
    ticking = true;
  }, { passive: true });
  setHeaderState();

  // Dropdown navigation (desktop click/hover-safe & mobile accordion)
  const closeAllDropdowns = (except = null) => {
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
      closeAllDropdowns(willOpen ? dd : null);
      dd.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    // Keyboard: close when focus leaves dropdown on desktop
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
      closeAllDropdowns();
    }
  });

  // Mobile navigation drawer with inert & focus trap
  const getFocusable = (el) =>
    Array.from(el.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'))
      .filter((node) => node.offsetParent !== null);

  const setBackgroundInert = (inert) => {
    [main, footer].forEach((el) => {
      if (!el) return;
      if (inert) {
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
    setBackgroundInert(false);
    closeAllDropdowns();
    if (restoreFocus) navToggle.focus();
  };

  const openNav = () => {
    if (!navToggle || !navMenu) return;
    navToggle.setAttribute('aria-expanded', 'true');
    navToggle.setAttribute('aria-label', 'Close navigation menu');
    navMenu.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    setBackgroundInert(true);
    const focusable = getFocusable(navMenu);
    if (focusable[0]) focusable[0].focus();
  };

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      if (isOpen) {
        closeNav(true);
      } else {
        openNav();
      }
    });

    navMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (mobileMq.matches) closeNav(false);
        else closeAllDropdowns();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (navMenu.classList.contains('is-open')) {
          e.preventDefault();
          closeNav(true);
        } else {
          closeAllDropdowns();
        }
        return;
      }
      if (e.key === 'Tab' && navMenu.classList.contains('is-open')) {
        const focusable = [navToggle, ...getFocusable(navMenu)];
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    const syncViewport = () => {
      if (!mobileMq.matches && navMenu.classList.contains('is-open')) {
        closeNav(false);
      }
    };
    mobileMq.addEventListener('change', syncViewport);
  }

  // Ecosystem page: Country selector for Local Language Model Hub
  const countrySelect = document.getElementById('language-country-select');
  if (countrySelect) {
    const countryData = {
      uganda: {
        name: 'Uganda',
        status: 'In design · Initial focus',
        statusClass: 'status-label status-label--navy',
        copy: 'Uganda is the initial geographic focus for the Local Language Model Hub. Programme design focuses on establishing structured community participation, governance, and evaluation pathways for local-language voice, text, and industrial translation models. No datasets or models are published yet.'
      },
      rwanda: {
        name: 'Rwanda',
        status: 'Future expansion',
        statusClass: 'status-label',
        copy: 'Rwanda is considered for future expansion as institutional partnerships and scope are confirmed. No local-language datasets, models, or services are currently available under this hub for Rwanda. Rwanda currently serves as the initial focus for the separate Rwanda Applied Intelligence & Robotics Data Hub.'
      },
      kenya: {
        name: 'Kenya',
        status: 'Future expansion',
        statusClass: 'status-label',
        copy: 'Kenya is listed as a potential future expansion market. Implementation has not commenced, and no datasets, models, or language services are currently available.'
      },
      tanzania: {
        name: 'Tanzania',
        status: 'Future expansion',
        statusClass: 'status-label',
        copy: 'Tanzania is listed as a potential future expansion market pending partnership and scoping agreements. Implementation has not commenced.'
      },
      ethiopia: {
        name: 'Ethiopia',
        status: 'Future expansion',
        statusClass: 'status-label',
        copy: 'Ethiopia is listed as a potential future expansion market pending partnership and scoping agreements. Implementation has not commenced.'
      },
      ghana: {
        name: 'Ghana',
        status: 'Future expansion',
        statusClass: 'status-label',
        copy: 'Ghana is listed as a potential future expansion market pending partnership and scoping agreements. Implementation has not commenced.'
      }
    };

    const titleEl = document.getElementById('country-panel-title');
    const statusEl = document.getElementById('country-panel-status');
    const copyEl = document.getElementById('country-panel-copy');

    const renderCountry = (key) => {
      const data = countryData[key] || countryData.uganda;
      if (titleEl) titleEl.textContent = data.name;
      if (statusEl) {
        statusEl.textContent = data.status;
        statusEl.className = data.statusClass;
      }
      if (copyEl) copyEl.textContent = data.copy;
    };

    countrySelect.addEventListener('change', (e) => renderCountry(e.target.value));
    renderCountry(countrySelect.value);
  }

  // Contact page: Enquiry form validation + ?interest= prefill + mailto handoff
  const enquiryForm = document.getElementById('enquiry-form');
  if (enquiryForm) {
    const typeSelect = enquiryForm.querySelector('#type');
    const formStatus = document.getElementById('form-status');
    const params = new URLSearchParams(window.location.search);
    const interest = params.get('interest');
    if (interest && typeSelect) {
      const match = Array.from(typeSelect.options).find(
        (opt) => opt.value.toLowerCase() === interest.toLowerCase()
      );
      if (match) typeSelect.value = match.value;
    }

    const fieldIds = ['name', 'org', 'email', 'type', 'message'];
    const setFieldError = (id, msg) => {
      const input = enquiryForm.querySelector('#' + id);
      const err = enquiryForm.querySelector('#' + id + '-error');
      if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (err) err.textContent = msg || '';
    };
    const clearErrors = () => fieldIds.forEach((id) => setFieldError(id, ''));
    fieldIds.forEach((id) => {
      const input = enquiryForm.querySelector('#' + id);
      if (input) input.addEventListener('input', () => setFieldError(id, ''));
    });

    enquiryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearErrors();
      if (formStatus) formStatus.textContent = '';

      const name = enquiryForm.querySelector('#name').value.trim();
      const org = enquiryForm.querySelector('#org').value.trim();
      const emailInput = enquiryForm.querySelector('#email');
      const email = emailInput.value.trim();
      const type = typeSelect ? typeSelect.value : 'System Challenge';
      const message = enquiryForm.querySelector('#message').value.trim();

      let firstInvalid = null;
      if (!name) {
        setFieldError('name', 'Please enter your full name.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#name');
      }
      if (!org) {
        setFieldError('org', 'Please enter your organization or affiliation.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#org');
      }
      if (!email) {
        setFieldError('email', 'Please enter your work email address.');
        firstInvalid = firstInvalid || emailInput;
      } else if (!emailInput.validity.valid) {
        setFieldError('email', 'Please enter a valid email address (e.g., name@organization.com).');
        firstInvalid = firstInvalid || emailInput;
      }
      if (!message) {
        setFieldError('message', 'Please describe your enquiry, challenge, or collaboration interest.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#message');
      }

      if (firstInvalid) {
        if (formStatus) formStatus.textContent = 'Please correct the highlighted fields above.';
        firstInvalid.focus();
        return;
      }

      const subject = encodeURIComponent(`${type} — ${org}`);
      const body = encodeURIComponent(
        `Name: ${name}\nOrganization: ${org}\nEmail: ${email}\nEnquiry topic: ${type}\n\nDetails:\n${message}\n`
      );
      if (formStatus) formStatus.textContent = 'Opening your email client with a pre-filled enquiry…';
      window.location.href = `mailto:hello@nodivanta.com?subject=${subject}&body=${body}`;
    });
  }

  // Smooth anchor subnav active tracking (on pages with .subnav)
  const subnavLinks = Array.from(document.querySelectorAll('.subnav-link[href^="#"]'));
  if (subnavLinks.length && 'IntersectionObserver' in window) {
    const sections = subnavLinks
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = '#' + entry.target.id;
          subnavLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('href') === id);
          });
        });
      },
      { rootMargin: '-25% 0px -65% 0px' }
    );
    sections.forEach((sec) => observer.observe(sec));
  }
})();
