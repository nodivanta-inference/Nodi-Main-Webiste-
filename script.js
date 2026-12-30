(function () {
  'use strict';

  // Enable progressive enhancement tab hiding only when JS executes
  document.documentElement.classList.add('js-enabled');

  // Pure deterministic TwinWaters synthetic water-balance calculation (P11)
  function computeWaterBalance(rawInflow, rawAuthConsumption) {
    const inflowStr = String(rawInflow ?? '').trim();
    const authStr = String(rawAuthConsumption ?? '').trim();

    if (inflowStr === '' || authStr === '') {
      return {
        valid: false,
        error: 'Enter numeric daily values (0 or greater) for both zone inflow and authorised consumption.'
      };
    }

    const inflow = Number(inflowStr);
    const authorised = Number(authStr);

    if (!Number.isFinite(inflow) || !Number.isFinite(authorised)) {
      return {
        valid: false,
        error: 'Inputs must be finite numbers in cubic metres per day.'
      };
    }

    if (inflow < 0 || authorised < 0) {
      return {
        valid: false,
        error: 'Negative volumes are rejected. Enter 0 or a positive value in m³/day.'
      };
    }

    const round1 = (v) => (v === 0 ? 0 : Math.sign(v) * Math.round(Math.abs(v) * 10) / 10);
    const round2 = (v) => (v === 0 ? 0 : Math.sign(v) * Math.round(Math.abs(v) * 100) / 100);
    const residual = round2(inflow - authorised);
    const sharePct = inflow > 0 ? round1((residual / inflow) * 100) : null;
    const exceedsInflow = authorised > inflow;

    return {
      valid: true,
      inflow,
      authorised,
      residual,
      sharePct,
      exceedsInflow
    };
  }

  // Expose pure calculation for automated browser & test-suite verification
  window.NodivantaWaterBalance = { computeWaterBalance };

  const header = document.getElementById('site-header');
  const navToggle = document.querySelector('.nav-toggle');
  const navMenu = document.getElementById('nav-menu');
  const mobileMq = window.matchMedia('(max-width: 780px)');
  const main = document.getElementById('main');
  const footer = document.querySelector('.site-footer');

  // Accessible Company Dropdown Navigation (keyboard, touch, click-outside & Escape)
  const navDropdowns = Array.from(document.querySelectorAll('[data-nav-dropdown]'));
  navDropdowns.forEach((dd) => {
    const trigger = dd.querySelector('.nav-dropdown-trigger');
    const menu = dd.querySelector('.nav-dropdown-menu');
    if (!trigger || !menu) return;
    const items = Array.from(menu.querySelectorAll('a'));

    const closeDropdown = (restoreFocus = false) => {
      trigger.setAttribute('aria-expanded', 'false');
      menu.hidden = true;
      if (restoreFocus) trigger.focus();
    };
    const openDropdown = (focusFirst = false) => {
      trigger.setAttribute('aria-expanded', 'true');
      menu.hidden = false;
      if (focusFirst && items[0]) items[0].focus();
    };

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const expanded = trigger.getAttribute('aria-expanded') === 'true';
      expanded ? closeDropdown(false) : openDropdown(false);
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openDropdown(true);
      } else if (e.key === 'Escape') {
        closeDropdown(true);
      }
    });

    menu.addEventListener('keydown', (e) => {
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDropdown(true);
      } else if (e.key === 'ArrowDown' && idx >= 0) {
        e.preventDefault();
        items[(idx + 1) % items.length].focus();
      } else if (e.key === 'ArrowUp' && idx >= 0) {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        if (items[0]) items[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        if (items.length) items[items.length - 1].focus();
      }
    });

    document.addEventListener('click', (e) => {
      if (!dd.contains(e.target) && trigger.getAttribute('aria-expanded') === 'true') {
        closeDropdown(false);
      }
    });

    dd.addEventListener('focusout', (e) => {
      if (!dd.contains(e.relatedTarget) && trigger.getAttribute('aria-expanded') === 'true') {
        closeDropdown(false);
      }
    });
  });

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

  // Accessible mobile drawer with inert background, Escape close, focus restoration & resize guard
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
      const isOpen = navToggle.getAttribute('aria-expanded') === 'true';
      isOpen ? closeNav(true) : openNav();
    });
    navMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (mobileMq.matches) closeNav(false);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (!navMenu.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeNav(true);
        return;
      }
      if (e.key === 'Tab') {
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
    const handleViewportResize = () => {
      if (!mobileMq.matches && navMenu.classList.contains('is-open')) {
        closeNav(false);
      }
    };
    mobileMq.addEventListener('change', handleViewportResize);
    window.addEventListener('resize', handleViewportResize);
  }

  // Selective Motion Pause / Resume Control (P20)
  const motionBtns = Array.from(document.querySelectorAll('[data-motion-toggle]'));
  if (motionBtns.length) {
    const syncMotionButtons = (paused) => {
      document.documentElement.classList.toggle('motion-paused', paused);
      motionBtns.forEach((btn) => {
        btn.setAttribute('aria-pressed', String(paused));
        btn.textContent = paused ? 'Resume pulse' : 'Pause pulse';
      });
    };
    motionBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPaused = !document.documentElement.classList.contains('motion-paused');
        syncMotionButtons(nextPaused);
      });
    });
  }

  // Interactive SVG Layer / Zone Highlighters on What We Build & Sectors (P20)
  const highlightGroups = Array.from(document.querySelectorAll('[data-svg-highlighter]'));
  highlightGroups.forEach((wrap) => {
    const svgId = wrap.getAttribute('data-target-svg');
    const svgEl = svgId ? document.getElementById(svgId) : null;
    if (!svgEl) return;
    const buttons = Array.from(wrap.querySelectorAll('[data-highlight-layer]'));
    const layers = Array.from(svgEl.querySelectorAll('.svg-layer-group'));

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetLayer = btn.getAttribute('data-highlight-layer');
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        layers.forEach((g) => {
          if (!targetLayer || targetLayer === 'all') {
            g.classList.remove('svg-layer-dim');
          } else {
            g.classList.toggle('svg-layer-dim', g.id !== targetLayer);
          }
        });
      });
    });
  });

  // Single-open Accessible Accordion (Sectors page — supports arrow keys & #hash deep links)
  const accordions = Array.from(document.querySelectorAll('[data-accordion]'));
  accordions.forEach((acc) => {
    const triggers = Array.from(acc.querySelectorAll('.accordion-trigger'));
    if (!triggers.length) return;

    const setOpen = (activeTrigger, scrollIntoView = false) => {
      triggers.forEach((btn) => {
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        const icon = btn.querySelector('.accordion-icon');
        const isTarget = btn === activeTrigger;
        btn.setAttribute('aria-expanded', String(isTarget));
        if (panel) panel.hidden = !isTarget;
        if (icon) icon.textContent = isTarget ? '−' : '+';
      });
      if (scrollIntoView && activeTrigger) {
        const item = activeTrigger.closest('.accordion-item') || activeTrigger;
        item.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const toggle = (btn) => {
      const isOpen = btn.getAttribute('aria-expanded') === 'true';
      if (isOpen) {
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        const icon = btn.querySelector('.accordion-icon');
        btn.setAttribute('aria-expanded', 'false');
        if (panel) panel.hidden = true;
        if (icon) icon.textContent = '+';
      } else {
        setOpen(btn, false);
      }
    };

    triggers.forEach((btn, idx) => {
      btn.addEventListener('click', () => toggle(btn));
      btn.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowDown') nextIdx = (idx + 1) % triggers.length;
        else if (e.key === 'ArrowUp') nextIdx = (idx - 1 + triggers.length) % triggers.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = triggers.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          triggers[nextIdx].focus();
        }
      });
    });

    const openFromHash = () => {
      const hashId = window.location.hash.replace(/^#/, '');
      if (!hashId) return;
      const targetItem = document.getElementById(hashId);
      if (!targetItem || !acc.contains(targetItem)) return;
      const trigger = targetItem.matches('.accordion-trigger')
        ? targetItem
        : targetItem.querySelector('.accordion-trigger');
      if (trigger) setOpen(trigger, true);
    };

    if (window.location.hash) {
      openFromHash();
    } else {
      // Collapse all except first? Keep all closed initially for effortless scanning, or open via hash
      triggers.forEach((btn) => {
        const panel = document.getElementById(btn.getAttribute('aria-controls'));
        const icon = btn.querySelector('.accordion-icon');
        btn.setAttribute('aria-expanded', 'false');
        if (panel) panel.hidden = true;
        if (icon) icon.textContent = '+';
      });
    }
    window.addEventListener('hashchange', openFromHash);
  });

  // WAI-ARIA Tab Groups with roving tabindex, ArrowLeft/ArrowRight & Home/End (P22, P24)
  const tabGroups = Array.from(document.querySelectorAll('[data-tab-group]'));
  tabGroups.forEach((group) => {
    const tablist = group.querySelector('[role="tablist"]');
    if (!tablist) return;
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = tabs
      .map((t) => document.getElementById(t.getAttribute('aria-controls')))
      .filter(Boolean);
    if (!tabs.length || !panels.length) return;

    const activate = (tab) => {
      const targetId = tab.getAttribute('aria-controls');
      tabs.forEach((t) => {
        const isActive = t === tab;
        t.setAttribute('aria-selected', String(isActive));
        t.setAttribute('tabindex', isActive ? '0' : '-1');
      });
      panels.forEach((p) => {
        p.classList.toggle('is-panel-hidden', p.id !== targetId);
      });
    };

    // Initialise panels cleanly on load
    const initialTab = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    activate(initialTab);

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => activate(tab));
      tab.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          activate(tabs[nextIdx]);
          tabs[nextIdx].focus();
        }
      });
    });
  });

  // Country Status Tabs with full WAI-ARIA ArrowLeft/ArrowRight/Home/End keyboard navigation (P24)
  const countryTablists = Array.from(document.querySelectorAll('[data-country-tablist]'));
  countryTablists.forEach((tablist) => {
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const statusId = tablist.getAttribute('data-status-target') || 'country-status-text';
    const statusEl = document.getElementById(statusId);
    if (!tabs.length || !statusEl) return;

    const copy = {
      uganda: '<strong>Uganda (Initial geographic scope · Stage 02 In design):</strong> Programme design focuses on contributor permission protocols, community review boards and evaluation criteria for Ugandan languages across speech and text. No public datasets or trained models exist yet.',
      rwanda: '<strong>Rwanda (Future possibility · Not active):</strong> Listed as a candidate for future language expansion subject to institutional agreement. No language collection or model training has commenced here. Rwanda serves separately as the initial base for the proposed Rwanda Applied Intelligence &amp; Robotics Data Hub.',
      kenya: '<strong>Kenya (Future possibility · Not active):</strong> Considered for potential future expansion once regional partnerships and governance terms are established. No work has commenced.',
      tanzania: '<strong>Tanzania (Future possibility · Not active):</strong> Considered for potential future expansion once regional partnerships and governance terms are established. No work has commenced.',
      ghana: '<strong>Ghana (Future possibility · Not active):</strong> Considered for potential future expansion once regional partnerships and governance terms are established. No work has commenced.'
    };

    const selectCountry = (tab) => {
      tabs.forEach((t) => {
        const isSelected = t === tab;
        t.setAttribute('aria-selected', String(isSelected));
        t.setAttribute('tabindex', isSelected ? '0' : '-1');
      });
      statusEl.innerHTML = copy[tab.dataset.country] || copy.uganda;
    };

    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => selectCountry(tab));
      tab.addEventListener('keydown', (e) => {
        let nextIdx = null;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = tabs.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          selectCountry(tabs[nextIdx]);
          tabs[nextIdx].focus();
        }
      });
    });
  });

  // TwinWaters Synthetic Water-Balance Demonstrator UI Binding (P11, P22)
  const demoContainers = Array.from(document.querySelectorAll('[data-water-balance-demo]'));
  demoContainers.forEach((demo) => {
    const inflowInput = demo.querySelector('[data-wb-inflow]');
    const authInput = demo.querySelector('[data-wb-authorised]');
    const residualEl = demo.querySelector('[data-wb-residual]');
    const shareEl = demo.querySelector('[data-wb-share]');
    const statusEl = demo.querySelector('[data-wb-status]');
    const resetBtn = demo.querySelector('[data-wb-reset]');
    if (!inflowInput || !authInput || !residualEl || !shareEl || !statusEl) return;

    const formatNum = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

    const updateDemo = () => {
      const res = computeWaterBalance(inflowInput.value, authInput.value);
      if (!res.valid) {
        residualEl.textContent = 'Invalid input';
        shareEl.textContent = 'Not calculated';
        statusEl.classList.add('is-anomaly');
        statusEl.textContent = res.error;
        inflowInput.setAttribute('aria-invalid', String(!Number.isFinite(Number(inflowInput.value)) || Number(inflowInput.value) < 0 || inflowInput.value.trim() === ''));
        authInput.setAttribute('aria-invalid', String(!Number.isFinite(Number(authInput.value)) || Number(authInput.value) < 0 || authInput.value.trim() === ''));
        return;
      }

      inflowInput.setAttribute('aria-invalid', 'false');
      authInput.setAttribute('aria-invalid', 'false');
      residualEl.textContent = `${formatNum(res.residual)} m³`;
      shareEl.textContent = res.sharePct !== null ? `${formatNum(res.sharePct)}%` : 'No percentage (0 m³ inflow)';

      if (res.exceedsInflow) {
        statusEl.classList.add('is-anomaly');
        statusEl.textContent = `Reconciliation flag: Authorised consumption (${formatNum(res.authorised)} m³) exceeds recorded zone inflow (${formatNum(res.inflow)} m³) by ${formatNum(Math.abs(res.residual))} m³. An engineer must inspect meter calibration, billing-window alignment, unmetered boundary inflows or storage drawdown before drawing operational conclusions.`;
      } else if (res.inflow === 0) {
        statusEl.classList.remove('is-anomaly');
        statusEl.textContent = 'Zero zone inflow entered: residual volume is 0 m³ and percentage share is suppressed because division by zero inflow is undefined.';
      } else {
        statusEl.classList.remove('is-anomaly');
        statusEl.textContent = `Illustrative zone residual is ${formatNum(res.residual)} m³/day (${formatNum(res.sharePct)}% of inflow) assuming zero net storage change and no other boundary flows. This residual combines metering uncertainty, timing lag, unbilled authorised uses and potential physical losses; it requires utility engineer review before field investigation.`;
      }
    };

    inflowInput.addEventListener('input', updateDemo);
    authInput.addEventListener('input', updateDemo);
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        inflowInput.value = '1000';
        authInput.value = '820';
        updateDemo();
        inflowInput.focus();
      });
    }
    updateDemo();
  });

  // One-click Copyable Direct Email Button (P01)
  const copyBtns = Array.from(document.querySelectorAll('[data-copy-email]'));
  copyBtns.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const addr = btn.getAttribute('data-copy-email') || 'nodivanta@gmail.com';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(addr);
          const orig = btn.textContent;
          btn.textContent = 'Copied nodivanta@gmail.com';
          setTimeout(() => { btn.textContent = orig; }, 2400);
        }
      } catch (_) {
        btn.textContent = addr;
      }
    });
  });

  // Allow-listed Enquiry Journey & Safe HTTPS POST Integration (P01, P02, P07)
  const enquiryForm = document.getElementById('enquiry-form');
  if (enquiryForm) {
    const ALLOWED_TOPICS = new Map([
      ['discovery & assessment', 'Discovery & Assessment'],
      ['architecture & design', 'Architecture & Design'],
      ['prototype & pilot', 'Prototype & Pilot'],
      ['integration & deployment', 'Integration & Deployment'],
      ['assurance & stewardship', 'Assurance & Stewardship'],
      ['system challenge', 'Discovery & Assessment'],
      ['twinwaters', 'TwinWaters'],
      ['grading box', 'Grading Box'],
      ['nodivanta praxis', 'Nodivanta Praxis'],
      ['praxis', 'Nodivanta Praxis'],
      ['local language model hub', 'Local Language Model Hub'],
      ['rwanda data & robotics hub', 'Rwanda Data & Robotics Hub'],
      ['builders & challenges', 'Builders & Challenges'],
      ['skillfield & fellowship', 'Skillfield & Technovation Fellowship'],
      ['ppi & research programme', 'Education, Industry & PPi Research'],
      ['autonomous systems & axiom', 'Autonomous Systems & Axiom R&D'],
      ['pilot partnership', 'Prototype & Pilot'],
      ['research collaboration', 'Research Collaboration'],
      ['procurement', 'Capability Statement & Procurement'],
      ['request updates', 'Request Programme Updates'],
      ['flagship initiative', 'Flagship Initiative'],
      ['services & knowledge operations', 'Services & Knowledge Operations'],
      ['procurement / capability statement', 'Procurement / Capability Statement'],
      ['general enquiry', 'General Enquiry'],
      ['other', 'General Enquiry']
    ]);

    const ALLOWED_SECTORS = new Map([
      ['education & assessment', 'Education & Assessment'],
      ['water & infrastructure', 'Water & Infrastructure'],
      ['agriculture & food systems', 'Agriculture & Food Systems'],
      ['industrial sensing', 'Industrial Sensing'],
      ['healthcare', 'Healthcare'],
      ['energy & microgrids', 'Energy & Microgrids'],
      ['manufacturing & logistics', 'Manufacturing & Logistics'],
      ['services', 'Services'],
      ['specialist practice', 'Specialist Professional Practice'],
      ['cross-sector / general', 'Cross-Sector / General']
    ]);

    const topicSelect = enquiryForm.querySelector('#type');
    const sectorSelect = enquiryForm.querySelector('#sector');
    const subjectInputEl = enquiryForm.querySelector('#subject');
    const contextNoteEl = document.getElementById('selected-topic-note');
    const formStatus = document.getElementById('form-status');
    const submitBtn = document.getElementById('enquiry-submit-btn');
    const mailDraftBtn = document.getElementById('open-mail-draft-btn');

    const params = new URLSearchParams(window.location.search);
    const rawInterest = (params.get('interest') || '').trim().toLowerCase();
    const rawSector = (params.get('sector') || '').trim().toLowerCase();

    const FLAGSHIP_KEYS = new Set([
      'twinwaters', 'grading box', 'nodivanta praxis', 'praxis',
      'local language model hub', 'rwanda data & robotics hub',
      'builders & challenges', 'skillfield & fellowship',
      'skillfield & technovation fellowship', 'autonomous systems & axiom',
      'autonomous systems & axiom r&d'
    ]);

    if (rawInterest && ALLOWED_TOPICS.has(rawInterest)) {
      const resolvedLabel = ALLOWED_TOPICS.get(rawInterest);
      if (topicSelect) {
        const hasExact = Array.from(topicSelect.options).some((o) => o.value === resolvedLabel);
        if (hasExact) {
          topicSelect.value = resolvedLabel;
        } else if (FLAGSHIP_KEYS.has(rawInterest)) {
          topicSelect.value = 'Flagship Initiative';
        } else if (rawInterest.includes('ppi') || rawInterest.includes('research')) {
          topicSelect.value = 'Research Collaboration';
        } else if (rawInterest.includes('procurement')) {
          topicSelect.value = 'Procurement / Capability Statement';
        } else if (rawInterest.includes('update')) {
          topicSelect.value = 'General Enquiry';
        }
      }
      if (subjectInputEl && !subjectInputEl.value && resolvedLabel) {
        subjectInputEl.value = resolvedLabel;
      }
      if (contextNoteEl && resolvedLabel) {
        contextNoteEl.hidden = false;
        contextNoteEl.textContent = `Selected interest: ${resolvedLabel}`;
      }
    }
    if (rawSector && ALLOWED_SECTORS.has(rawSector) && sectorSelect) {
      sectorSelect.value = ALLOWED_SECTORS.get(rawSector);
    }

    // Configured HTTPS POST endpoint (null on unconfigured static GitHub Pages; set via window.NODIVANTA_ENQUIRY_ENDPOINT in production, or ?mock_endpoint=1 strictly on 127.0.0.1/localhost QA)
    const getEndpoint = () => {
      const ep = window.NODIVANTA_ENQUIRY_ENDPOINT;
      if (typeof ep === 'string' && ep.trim().length > 0) return ep.trim();
      const host = window.location.hostname;
      if ((host === '127.0.0.1' || host === 'localhost') && params.get('mock_endpoint') === '1') {
        return 'http://127.0.0.1:8788/api/enquiries';
      }
      return null;
    };

    const syncEndpointUI = () => {
      const ep = getEndpoint();
      if (!ep) {
        if (submitBtn) {
          submitBtn.hidden = true;
          submitBtn.disabled = true;
          submitBtn.setAttribute('aria-disabled', 'true');
        }
      } else {
        if (submitBtn) {
          submitBtn.hidden = false;
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-disabled');
          submitBtn.classList.add('btn-cobalt');
          submitBtn.classList.remove('btn-quiet');
          submitBtn.textContent = 'Submit enquiry';
        }
      }
    };
    syncEndpointUI();
    window.NodivantaRefreshEnquiryConfig = syncEndpointUI;

    const fieldIds = ['name', 'org', 'email', 'type', 'sector', 'subject', 'message'];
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

    const validateFields = () => {
      fieldIds.forEach((id) => setErr(id, ''));
      if (formStatus) {
        formStatus.textContent = '';
        formStatus.classList.remove('is-error');
      }

      const name = enquiryForm.querySelector('#name').value.trim();
      const org = enquiryForm.querySelector('#org').value.trim();
      const emailInput = enquiryForm.querySelector('#email');
      const email = emailInput.value.trim();
      const type = topicSelect ? topicSelect.value : 'Discovery & Assessment';
      const sector = (sectorSelect && sectorSelect.value.trim()) ? sectorSelect.value.trim() : 'Cross-Sector / General';
      const sectorChosen = Boolean(sectorSelect && sectorSelect.value.trim());
      const subjectInput = enquiryForm.querySelector('#subject');
      const subjectText = subjectInput ? subjectInput.value.trim() : '';
      const message = enquiryForm.querySelector('#message').value.trim();
      const honeypot = (enquiryForm.querySelector('#website_url') || {}).value || '';

      let firstInvalid = null;
      if (!name) {
        setErr('name', 'Enter your full name.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#name');
      } else if (name.length > 120) {
        setErr('name', 'Name must be 120 characters or fewer.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#name');
      }

      if (!org) {
        setErr('org', 'Enter your organisation or institution.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#org');
      } else if (org.length > 160) {
        setErr('org', 'Organisation must be 160 characters or fewer.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#org');
      }

      if (!email) {
        setErr('email', 'Enter your work email address.');
        firstInvalid = firstInvalid || emailInput;
      } else if (email.length > 160 || !emailInput.validity.valid || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setErr('email', 'Enter a valid email address (for example, name@organisation.org).');
        firstInvalid = firstInvalid || emailInput;
      }

      if (subjectInput) {
        if (!subjectText) {
          setErr('subject', 'Enter a short subject line.');
          firstInvalid = firstInvalid || subjectInput;
        } else if (subjectText.length > 160) {
          setErr('subject', 'Subject must be 160 characters or fewer.');
          firstInvalid = firstInvalid || subjectInput;
        }
      }

      if (!message) {
        setErr('message', 'Describe your operational context, project interest or enquiry.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#message');
      } else if (message.length > 3000) {
        setErr('message', 'Message must be 3,000 characters or fewer.');
        firstInvalid = firstInvalid || enquiryForm.querySelector('#message');
      }

      if (firstInvalid) {
        if (formStatus) {
          formStatus.classList.add('is-error');
          formStatus.textContent = 'Please correct the highlighted fields before continuing.';
        }
        firstInvalid.focus();
        return null;
      }

      return { name, organisation: org, email, topic: type, sector, subject: subjectText, message, website_url: honeypot };
    };

    // Explicit local email-client draft button (retains subject, topic & sector cleanly for inbox filtering)
    if (mailDraftBtn) {
      mailDraftBtn.addEventListener('click', () => {
        const data = validateFields();
        if (!data) return;
        const subjectLine = data.subject
          ? `[${data.topic} | ${data.sector}] ${data.subject}`
          : `[${data.topic} | ${data.sector}] ${data.organisation}`;
        const subject = encodeURIComponent(subjectLine);
        const body = encodeURIComponent(
          `Subject: ${data.subject}\nName: ${data.name}\nOrganisation: ${data.organisation}\nWork email: ${data.email}\nTopic / Initiative: ${data.topic}\nSector: ${data.sector}\n\nOperational context & enquiry:\n${data.message}\n`
        );
        if (formStatus) {
          formStatus.classList.remove('is-error');
          formStatus.textContent = `Prepared local email draft for "${data.topic}" (${data.sector}). Confirm and send inside your mail application, or email nodivanta@gmail.com directly.`;
        }
        window.location.href = `mailto:nodivanta@gmail.com?subject=${subject}&body=${body}`;
      });
    }

    let inFlight = false;
    enquiryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (inFlight) return;

      const endpoint = getEndpoint();
      if (!endpoint) {
        if (formStatus) {
          formStatus.classList.add('is-error');
          formStatus.textContent = 'Automated server submission is disabled because no HTTPS enquiry endpoint is configured on this static host. Use "Open pre-filled email draft" or email nodivanta@gmail.com directly.';
        }
        return;
      }

      const payload = validateFields();
      if (!payload) return;

      inFlight = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting enquiry…';
      }

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        clearTimeout(timer);

        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (body && body.fieldErrors && typeof body.fieldErrors === 'object') {
            Object.entries(body.fieldErrors).forEach(([k, msg]) => setErr(k === 'organisation' ? 'org' : k, String(msg)));
          }
          throw new Error(body.error || `Server returned HTTP ${res.status}. You may retry or email nodivanta@gmail.com.`);
        }

        if (formStatus) {
          formStatus.classList.remove('is-error');
          const deliveryNote = body.deliveryStatus === 'delivered'
            ? 'Delivery confirmed by mail transport.'
            : 'Accepted for processing (queued; delivery not yet confirmed).';
          formStatus.textContent = `Reference ${body.referenceId || 'recorded'} — ${deliveryNote} Topic: ${payload.topic} (${payload.sector}).`;
        }
        enquiryForm.reset();
        // Restore selected topic & sector context after reset
        if (topicSelect) topicSelect.value = payload.topic;
        if (sectorSelect) sectorSelect.value = payload.sector;
      } catch (err) {
        if (formStatus) {
          formStatus.classList.add('is-error');
          formStatus.textContent = err.name === 'AbortError'
            ? 'Connection timed out. Please retry submission or email nodivanta@gmail.com directly.'
            : (err.message || 'Unable to reach enquiry endpoint. Please retry or email nodivanta@gmail.com directly.');
        }
      } finally {
        inFlight = false;
        syncEndpointUI();
      }
    });
  }
})();
