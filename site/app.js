/* Authored, local interactions only. No fetch, accounts, analytics, or runtime execution. */
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const one = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const parse = (id) => { const el = document.getElementById(id); return el ? JSON.parse(el.textContent) : null; };
  const ui = parse('ui-data');
  const identity = window.BOUNDARY_IDENTITY;

  function applyIdentity() {
    if (!identity) return;
    const tokenNames = {
      strongLine: 'strong-line',
      onNight: 'on-night',
      nightMuted: 'night-muted',
      noteBg: 'note-bg',
      noteLine: 'note-line',
      faultBg: 'fault-bg',
    };
    Object.entries(identity.tokens.palette).forEach(([key, value]) => {
      if (typeof value === 'string' && value.startsWith('#')) {
        document.documentElement.style.setProperty(`--${tokenNames[key] || key}`, value);
      }
    });
    document.documentElement.dataset.mark = identity.mark.id;
    document.documentElement.dataset.palette = identity.tokens.palette.id;
    all('svg[data-mark]').forEach((mark) => { mark.innerHTML = identity.mark.geometry; });
  }

  applyIdentity();
  const params = () => new URLSearchParams(location.search);
  function syncLanguage() {
    const link = one('.language');
    if (!link) return;
    const target = new URL(link.getAttribute('href'), document.baseURI);
    target.search = location.search;
    link.setAttribute('href', target.href);
  }
  function writeParams(changes) {
    const url = new URL(location.href);
    Object.entries(changes).forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
    try { history.replaceState(null, '', url); } catch { /* file/sandbox history may be unavailable */ }
    syncLanguage();
  }
  syncLanguage();

  // Accessible small-screen navigation. Escape closes and returns focus.
  const menu = one('#menu-button');
  const nav = one('#primary-nav');
  function closeMenu(returnFocus = false) {
    nav?.classList.remove('open');
    menu?.setAttribute('aria-expanded', 'false');
    if (returnFocus) menu?.focus();
  }
  menu?.addEventListener('click', () => {
    const expanded = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(expanded));
    nav.classList.toggle('open', expanded);
  });
  nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => closeMenu()));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  const mobile = matchMedia('(max-width:780px)');
  mobile.addEventListener('change', () => { if (!mobile.matches) closeMenu(); });

  function bridgeMarkup(isBroken) {
    if (isBroken) {
      return (
        '<svg class="bridge-line" viewBox="0 0 26 20" aria-hidden="true">'
        + '<line x1="0" y1="10" x2="26" y2="10" stroke="#D79B88" stroke-width="1.5" stroke-dasharray="3 2.5"/>'
        + '<circle class="fault-ring" cx="13" cy="10" r="8" fill="none" stroke="#B85A3A" stroke-width="1.4" opacity="0"/>'
        + '<circle cx="13" cy="10" r="8" fill="#FDF6F2" stroke="#E7C2B5" stroke-width="1"/>'
        + '<path d="M10.2 7.2 L15.8 12.8 M15.8 7.2 L10.2 12.8" stroke="#B85A3A" stroke-width="1.5" stroke-linecap="round"/>'
        + '</svg>'
        + '<svg class="bridge-vertical" viewBox="0 0 24 22" aria-hidden="true">'
        + '<line x1="12" y1="0" x2="12" y2="22" stroke="#D79B88" stroke-width="1.5" stroke-dasharray="3 2.5"/>'
        + '<circle cx="12" cy="11" r="7.5" fill="#FDF6F2" stroke="#E7C2B5" stroke-width="1"/>'
        + '<path d="M9.5 8.5 L14.5 13.5 M14.5 8.5 L9.5 13.5" stroke="#B85A3A" stroke-width="1.4" stroke-linecap="round"/>'
        + '</svg>'
      );
    }
    return (
      '<svg class="bridge-line" viewBox="0 0 26 20" aria-hidden="true">'
      + '<line x1="1" y1="10" x2="21" y2="10" stroke="#85A1E5" stroke-width="1.5"/>'
      + '<path d="M17.5 6.5 L21.5 10 L17.5 13.5" fill="none" stroke="#85A1E5" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<circle class="signal-dot" cx="4" cy="10" r="2.3" fill="#2E52B8"/>'
      + '</svg>'
      + '<svg class="bridge-vertical" viewBox="0 0 24 22" aria-hidden="true">'
      + '<line x1="12" y1="1" x2="12" y2="17" stroke="#85A1E5" stroke-width="1.5"/>'
      + '<path d="M8.5 14 L12 18 L15.5 14" fill="none" stroke="#85A1E5" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
      + '</svg>'
    );
  }

  // Authored Glazed Porcelain boundary specimens; never executes a live host call.
  const study = parse('study-data');
  const gridEl = one('#node-grid');
  const cycleController = one('#trace-controller');
  const cycleBtn = one('#trace-cycle');
  const replayBtn = one('#trace-replay');
  const cycleStages = ['before', 'retired', 'after'];
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let currentStageKey = 'before';
  let cycleTimer = null;
  let pulseTimer = null;

  function pulseTrace() {
    if (!gridEl || reducedMotion?.matches) return;
    clearTimeout(pulseTimer);
    gridEl.classList.remove('is-pulsing');
    void gridEl.offsetWidth;
    gridEl.classList.add('is-pulsing');
    pulseTimer = setTimeout(() => gridEl.classList.remove('is-pulsing'), 1450);
  }

  function setCycleState(running) {
    if (cycleController) cycleController.dataset.cycling = String(running);
    if (cycleBtn) cycleBtn.setAttribute('aria-pressed', String(running));
  }

  function stopCycle() {
    if (cycleTimer) {
      clearInterval(cycleTimer);
      cycleTimer = null;
    }
    setCycleState(false);
  }

  function startCycle() {
    if (cycleTimer || !study) return;
    setCycleState(true);
    pulseTrace();
    cycleTimer = setInterval(() => {
      const next = cycleStages[(cycleStages.indexOf(currentStageKey) + 1) % cycleStages.length];
      selectStage(next);
    }, 3400);
  }

  function selectStage(key, write = true, { pulse = true } = {}) {
    if (!study || !Object.hasOwn(study, key)) return;
    currentStageKey = key;
    const state = study[key];
    if (gridEl) gridEl.dataset.state = key;
    if (one('#study-case-num') && state.caseLabel) one('#study-case-num').textContent = state.caseLabel;
    if (one('#study-headline') && state.headline) one('#study-headline').textContent = state.headline;
    const pill = one('#study-pill');
    if (pill && state.pill) {
      pill.textContent = state.pill;
      pill.classList.toggle('is-aligned', Boolean(state.aligned));
    }
    const count = state.files.length;
    for (let i = 0; i < count; i++) {
      const node = one(`#path-node-${i}`);
      if (node && state.nodeClasses?.[i]) node.className = `path-node ${state.nodeClasses[i]}`;
      if (one(`#node-layer-${i}`) && state.layers?.[i]) one(`#node-layer-${i}`).textContent = state.layers[i];
      if (one(`#node-file-${i}`)) one(`#node-file-${i}`).textContent = state.files[i];
      if (one(`#node-detail-${i}`)) one(`#node-detail-${i}`).textContent = state.details[i];
      if (one(`#node-status-${i}`)) one(`#node-status-${i}`).textContent = state.states[i];
    }
    for (let i = 0; i < count - 1; i++) {
      const bridge = one(`#bridge-${i}`);
      if (bridge) bridge.innerHTML = bridgeMarkup(state.brokenAt === i);
    }
    // Only checked-in author copy is rendered as HTML; never URL or user input content.
    if (one('#study-summary')) one('#study-summary').innerHTML = state.summary;
    if (state.proof) {
      if (one('#proof-established')) one('#proof-established').textContent = state.proof.established;
      if (one('#proof-middle-label')) one('#proof-middle-label').textContent = state.proof.middleLabel;
      if (one('#proof-middle')) one('#proof-middle').textContent = state.proof.middle;
      const middleItem = one('#proof-middle-item');
      if (middleItem) middleItem.dataset.aligned = String(Boolean(state.aligned));
      if (one('#proof-open')) one('#proof-open').textContent = state.proof.open;
    }
    all('[data-stage]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.stage === key)));
    if (pulse) pulseTrace();
    if (write) writeParams({ stage: key === 'before' ? null : key });
  }
  all('[data-stage]').forEach((button) => button.addEventListener('click', () => {
    stopCycle();
    selectStage(button.dataset.stage, true, { pulse: true });
  }));
  cycleBtn?.addEventListener('click', () => (cycleTimer ? stopCycle() : startCycle()));
  replayBtn?.addEventListener('click', () => pulseTrace());
  function syncMotionPreference() {
    if (!replayBtn) return;
    replayBtn.disabled = Boolean(reducedMotion?.matches);
    if (replayBtn.disabled) {
      clearTimeout(pulseTimer);
      gridEl?.classList.remove('is-pulsing');
    }
  }
  syncMotionPreference();
  reducedMotion?.addEventListener('change', syncMotionPreference);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCycle();
  });
  if (study) {
    const requestedStage = params().get('stage');
    selectStage(requestedStage && Object.hasOwn(study, requestedStage) ? requestedStage : 'before', false, { pulse: false });
  }

  function setWorkflowStep(panel, stepIndex) {
    if (!panel) return;
    const idx = String(stepIndex);
    panel.querySelectorAll('.wf-step[data-step], .wf-trace-row[data-step]').forEach((item) => {
      item.classList.toggle('is-active', item.dataset.step === idx);
    });
  }

  const tabs = all('[data-workflow]');
  const tablist = one('.workflow-tabs');
  const singleColumn = window.matchMedia?.('(max-width: 440px)');
  function setOrientation() {
    tablist?.setAttribute('aria-orientation', singleColumn?.matches ? 'vertical' : 'horizontal');
  }
  setOrientation();
  singleColumn?.addEventListener('change', setOrientation);
  let wfEnterTimer = null;
  function selectWorkflow(key, { focus = false, write = true, animate = true } = {}) {
    const selected = tabs.find((tab) => tab.dataset.workflow === key);
    if (!selected) return;
    clearTimeout(wfEnterTimer);
    tabs.forEach((tab) => {
      const active = tab === selected;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (panel) {
        panel.classList.remove('is-entering');
        panel.hidden = !active;
        if (active) {
          setWorkflowStep(panel, 0);
          if (animate && !reducedMotion?.matches) {
            void panel.offsetWidth;
            panel.classList.add('is-entering');
            wfEnterTimer = setTimeout(() => panel.classList.remove('is-entering'), 520);
          }
        }
      }
    });
    if (focus) selected.focus({ preventScroll: true });
    if (write) writeParams({ task: key === 'repair' ? null : key });
  }
  all('.workflow-panel').forEach((panel) => {
    panel.querySelectorAll('.wf-step[data-step], .wf-trace-row[data-step]').forEach((item) => {
      const activate = () => setWorkflowStep(panel, item.dataset.step);
      item.addEventListener('mouseenter', activate);
      item.addEventListener('click', activate);
    });
  });
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectWorkflow(tab.dataset.workflow));
    tab.addEventListener('keydown', (event) => {
      let next;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      selectWorkflow(tabs[next].dataset.workflow, { focus: true });
    });
  });
  all('[data-select-workflow]').forEach((link) => link.addEventListener('click', () => selectWorkflow(link.dataset.selectWorkflow)));
  if (tabs.length) {
    const requested = params().get('task');
    selectWorkflow(tabs.some((tab) => tab.dataset.workflow === requested) ? requested : 'repair', { write: false, animate: false });
  }

  // Clipboard permission failure opens a manual fallback dialog and restores focus on close.
  let toastTimer;
  function toast(text) {
    const el = one('#toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  let previousFocus = null;
  async function copyText(text, trigger) {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      toast(ui.copied);
    } catch {
      const dialog = one('#copy-dialog');
      const field = one('#copy-fallback');
      previousFocus = trigger;
      field.value = text;
      if (!dialog.open) dialog.showModal();
      field.focus();
      field.select();
    }
  }
  all('[data-copy]').forEach((button) => button.addEventListener('click', () => {
    const source = document.getElementById(button.dataset.copy);
    if (source) copyText(source.textContent.trim(), button);
  }));
  one('#close-dialog')?.addEventListener('click', () => one('#copy-dialog').close());
  one('#copy-dialog')?.addEventListener('close', () => { previousFocus?.focus(); });

  // Search only this small authored index; links remain ordinary repository URLs.
  const search = one('#library-search');
  const resources = all('[data-resource]');
  let surface = ['guide', 'lab'].includes(params().get('surface')) ? params().get('surface') : 'all';
  const normalize = (value) => value.normalize('NFKC').toLocaleLowerCase().trim();
  function filterLibrary(write = true) {
    if (!search) return;
    const query = normalize(search.value);
    const terms = query.split(/\s+/).filter(Boolean);
    let count = 0;
    resources.forEach((resource) => {
      const haystack = normalize(resource.dataset.search);
      const matches = (surface === 'all' || resource.dataset.surface === surface) && terms.every((term) => haystack.includes(term));
      resource.hidden = !matches;
      if (matches) count++;
    });
    all('[data-resource-group]').forEach((group) => { group.hidden = ![...group.querySelectorAll('[data-resource]')].some((resource) => !resource.hidden); });
    all('[data-filter]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === surface)));
    one('#search-count').textContent = `${count} ${ui.countSuffix}`;
    one('#empty-state').hidden = count !== 0;
    if (write) writeParams({ surface: surface === 'all' ? null : surface, q: search.value.trim() || null });
  }
  if (search) {
    search.value = params().get('q') || '';
    filterLibrary(false);
    search.addEventListener('input', () => filterLibrary());
    all('[data-filter]').forEach((button) => button.addEventListener('click', () => { surface = button.dataset.filter; filterLibrary(); }));
  }
})();
