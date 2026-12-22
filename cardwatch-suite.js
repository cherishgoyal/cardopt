/* ============================================================================
   CARDOPT x CARDWATCH MULTI-VIEW ENGINE
   Exact functional & data parity with CardWatch across Dedicated Obsidian/Gold
   screens, keeping Cardopt Overview 100% preserved.
   ============================================================================ */
(function () {
  'use strict';

  const DATA = window.CARDWATCH_DATA;
  if (!DATA || !Array.isArray(DATA.cards)) return;

  const CARDS = DATA.cards;
  const LIVE_DEVALS = DATA.liveDevaluations || [];
  const HELPLINES = DATA.helplines || [];
  const TRAVEL_DESTS = DATA.travelDestinations || [];
  const FLIGHT_PROFILES = DATA.flightProfiles || [];
  const DEFAULT_BILLING = DATA.defaultBilling || {};

  // ---- Storage Keys & Helpers ----
  const STORE_WALLET = 'cardopt_cw_wallet';
  const STORE_COMPARE = 'cardopt_cw_compare';
  const STORE_BILLING = 'cardopt_cw_billing';
  const STORE_PREFS = 'cardopt_cw_prefs';

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // ignore quota errors
    }
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtInr(num) {
    return '₹' + Math.round(Number(num) || 0).toLocaleString('en-IN');
  }

  function getCardById(id) {
    return CARDS.find(c => c.id === id) || CARDS[0];
  }

  function getHelpline(bankName) {
    const norm = (bankName || '').toLowerCase();
    return (
      HELPLINES.find(h =>
        norm.includes(h.shortName.toLowerCase()) ||
        norm.includes(h.bank.toLowerCase()) ||
        h.bank.toLowerCase().includes(norm)
      ) || HELPLINES[0] || {
        bank: bankName || 'Bank Support',
        shortName: bankName || 'Support',
        conciergeNumber: '1800-266-4332',
        generalSupport: '1800-202-6161',
        email: 'support@cardopt.example',
        whatsappSupport: 'Digital Support Desk',
        portalUrl: 'https://cardopt.vercel.app',
      }
    );
  }

  function getInitialBillingForCard(cardId) {
    if (DEFAULT_BILLING[cardId]) {
      return { cardId, ...DEFAULT_BILLING[cardId] };
    }
    const card = CARDS.find(c => c.id === cardId);
    let creditLimit = 300000;
    let usedAmount = 50000;
    let billAmount = 24000;
    let daysRemaining = 4;
    if (card && card.tier === 'Super Premium') {
      creditLimit = 1000000; usedAmount = 240000; billAmount = 75000; daysRemaining = 4;
    } else if (card && card.tier === 'Premium') {
      creditLimit = 500000; usedAmount = 110000; billAmount = 38000; daysRemaining = 3;
    } else if (card && card.tier === 'Entry Level') {
      creditLimit = 150000; usedAmount = 28000; billAmount = 12500; daysRemaining = 5;
    }
    return {
      cardId,
      creditLimit,
      usedAmount,
      billAmount,
      minimumDue: Math.round(billAmount * 0.05),
      dueDate: (14 + daysRemaining) + ' Nov 2026',
      daysRemaining,
      isPaid: false,
    };
  }

  // ---- Application State ----
  const state = {
    view: 'overview',
    selectedCardId: 'hdfc-regalia-gold',
    previousListView: 'explorer',
    detailTab: 'overview',
    walletIds: loadJson(STORE_WALLET, ['hdfc-regalia-gold', 'sbi-cashback']),
    compareIds: loadJson(STORE_COMPARE, ['amex-platinum', 'hdfc-diners-black']),
    billingMap: loadJson(STORE_BILLING, {}),
    notifPrefs: loadJson(STORE_PREFS, {
      devaluations: true,
      loungeThresholds: true,
      feeRevisions: true,
      expiringOffers: true,
    }),

    // Devaluations filter state
    devalSearch: '',
    devalBank: 'ALL',
    devalType: 'all',

    // Explorer filter state
    expStatus: 'active',
    expSearch: '',
    expCategory: 'all',
    expSalary: 200000,
    expFilterBySalary: false,
    expLtfOnly: false,
    expSort: 'popular',

    // Compare state
    compareTopSearch: '',
    compareTopTarget: 0,
    compareFilter: 'all',
    compareFeedback: '',

    // Tailor state
    tailorLifestyles: ['fly', 'dining'],
    tailorSpendMode: 'monthly',
    tailorMonthlySpend: 50000,
    tailorSalary: 120000,
    tailorCibil: 780,
    tailorPreferLtf: false,

    // Wallet UI state
    walletToast: '',

    // Airplane Mode state
    travelTab: 'all',
    travelFlightSpend: 100000,
    travelLoungeVisits: 8,
    travelDestIndex: 0,

    // Reward Points Calculator state
    calcCardId: 'hdfc-regalia-gold',
    calcSpends: {
      onlineShopping: 25000,
      flightsHotels: 15000,
      dining: 8000,
      grocery: 12000,
      fuel: 5000,
      utilities: 6000,
      offline: 15000,
    },

    // AI Dock state
    aiOpen: false,
    aiTyping: false,
    aiMessages: [
      { id: 'init', sender: 'ai', text: 'Hi! How can I help you today? Ask about any of our 49 verified Indian credit cards, 0% forex, lounge rules, or reward points math.' }
    ],
  };

  // Ensure initial wallet cards have billing records
  state.walletIds.forEach(id => {
    if (!state.billingMap[id]) state.billingMap[id] = getInitialBillingForCard(id);
  });

  // ---- DOM Elements ----
  const topbar = document.getElementById('co-topbar');
  const homeView = document.getElementById('co-home-view');
  const subviewRoot = document.getElementById('co-subview-root');
  const modalRoot = document.getElementById('co-card-modal');
  const dockRoot = document.getElementById('co-ai-dock');
  const menuEl = document.getElementById('menu');
  const burgerEl = document.querySelector('.burger');

  // ---- Toast Helper ----
  let toastTimer = null;
  function showToast(msg) {
    let el = document.getElementById('co-global-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'co-global-toast';
      el.className = 'co-toast';
      document.body.appendChild(el);
    }
    el.innerHTML = '<span>&#x2728;</span><span>' + esc(msg) + '</span>';
    el.style.display = 'flex';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (el) el.style.display = 'none';
    }, 3200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    showToast('Copied: ' + text);
  }

  // ---- Dynamic Badges ----
  function syncNavUI() {
    const alertCardsCount = CARDS.filter(c => c.recentChangeAlert).length;
    const totalDevalBadge = alertCardsCount + LIVE_DEVALS.length;
    const devalBadgeEl = document.getElementById('co-deval-badge');
    if (devalBadgeEl) devalBadgeEl.textContent = String(totalDevalBadge);

    const walletBadgeEl = document.getElementById('co-wallet-badge');
    if (walletBadgeEl) walletBadgeEl.textContent = String(state.walletIds.length);

    document.querySelectorAll('.co-nav-btn[data-co-view]').forEach(btn => {
      const target = btn.getAttribute('data-co-view');
      const active =
        state.view === target ||
        (state.view === 'card-details' && target === state.previousListView);
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (topbar) {
      if (state.view === 'overview') {
        topbar.classList.toggle('is-over-hero', window.scrollY < 90);
      } else {
        topbar.classList.remove('is-over-hero');
      }
    }
  }

  // ---- View Switching ----
  let revealObserver = null;
  function setupScrollReveal() {
    if (revealObserver) revealObserver.disconnect();
    const els = subviewRoot.querySelectorAll('.co-sc-reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('is-shown'));
      return;
    }
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('is-shown');
          revealObserver.unobserve(e.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -30px 0px' });
    els.forEach(el => revealObserver.observe(el));
  }

  function closeMobileMenu() {
    if (menuEl && menuEl.classList.contains('is-open')) {
      menuEl.classList.remove('is-open');
    }
    if (burgerEl) {
      burgerEl.setAttribute('aria-expanded', 'false');
      burgerEl.setAttribute('aria-label', 'Open menu');
    }
  }

  function navigateTo(viewName, opts) {
    opts = opts || {};
    if (viewName === 'card-details' && opts.cardId) {
      if (state.view !== 'card-details') state.previousListView = state.view === 'overview' ? 'explorer' : state.view;
      state.selectedCardId = opts.cardId;
      state.detailTab = opts.tab || 'overview';
    }
    state.view = viewName;
    closeMobileMenu();

    // Update URL hash cleanly without jarring jump
    const newHash = viewName === 'card-details' ? '#card/' + state.selectedCardId : '#' + viewName;
    if (window.location.hash !== newHash && opts.pushHash !== false) {
      try { history.replaceState(null, '', newHash); } catch {}
    }

    if (viewName === 'overview') {
      homeView.classList.remove('co-view-hidden');
      subviewRoot.classList.add('co-view-hidden');
      subviewRoot.hidden = true;
      syncNavUI();
      if (opts.scrollTarget) {
        const targetEl = document.querySelector(opts.scrollTarget);
        if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo(0, 0);
      }
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
        window.dispatchEvent(new Event('scroll'));
      }, 40);
    } else {
      homeView.classList.add('co-view-hidden');
      subviewRoot.classList.remove('co-view-hidden');
      subviewRoot.hidden = false;
      renderCurrentSubview();
      syncNavUI();
      if (!opts.preserveScroll) window.scrollTo(0, 0);
      window.dispatchEvent(new Event('scroll'));
    }
  }

  // ---- Interactive 3D Card Widget ----
  function render3DCardHtml(card, uid) {
    const isVert = Boolean(card.isVertical);
    const front = esc(card.frontImage);
    const back = esc(card.backImage);
    return (
      '<div class="co-3d-stage" data-co-3d="' + esc(uid) + '">' +
        '<div class="co-3d-card ' + (isVert ? 'co-3d-card--vertical' : '') + '" data-co-3d-inner="' + esc(uid) + '">' +
          '<div class="co-3d-face co-3d-face--front">' +
            '<img src="' + front + '" alt="' + esc(card.name) + ' front" loading="eager">' +
            '<div class="co-3d-glare"></div>' +
          '</div>' +
          '<div class="co-3d-face co-3d-face--back">' +
            '<img src="' + back + '" alt="' + esc(card.name) + ' back" loading="lazy">' +
            '<div class="co-3d-glare"></div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;align-items:center;">' +
          '<button type="button" class="co-btn co-btn--sm" data-co-flip="' + esc(uid) + '">&#x21BB; Flip Front / Back</button>' +
          '<span class="co-chip" style="font-size:10px;">3D Interactive</span>' +
        '</div>' +
      '</div>'
    );
  }

  function wire3DCards(container) {
    container.querySelectorAll('[data-co-flip]').forEach(btn => {
      btn.addEventListener('click', () => {
        const uid = btn.getAttribute('data-co-flip');
        const inner = container.querySelector('[data-co-3d-inner="' + uid + '"]');
        if (inner) inner.classList.toggle('is-flipped');
      });
    });

    container.querySelectorAll('.co-3d-card').forEach(cardEl => {
      cardEl.addEventListener('mousemove', e => {
        if (cardEl.classList.contains('is-flipped')) return;
        const rect = cardEl.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        cardEl.style.transform = 'rotateY(' + (x * 24).toFixed(1) + 'deg) rotateX(' + (-y * 18).toFixed(1) + 'deg)';
      });
      cardEl.addEventListener('mouseleave', () => {
        if (!cardEl.classList.contains('is-flipped')) {
          cardEl.style.transform = '';
        }
      });
    });
  }

  // ---- Wallet & Compare Mutations ----
  function toggleWalletCard(cardId) {
    const idx = state.walletIds.indexOf(cardId);
    const card = getCardById(cardId);
    if (idx >= 0) {
      state.walletIds.splice(idx, 1);
      showToast('Removed ' + card.name + ' from My Wallet');
    } else {
      state.walletIds.push(cardId);
      if (!state.billingMap[cardId]) {
        state.billingMap[cardId] = getInitialBillingForCard(cardId);
        saveJson(STORE_BILLING, state.billingMap);
      }
      showToast('Added ' + card.name + ' to My Wallet');
    }
    saveJson(STORE_WALLET, state.walletIds);
    syncNavUI();
    renderDock();
  }

  function addCompareCard(cardId) {
    const card = getCardById(cardId);
    if (state.compareIds[0] === cardId || state.compareIds[1] === cardId) {
      navigateTo('compare');
      return;
    }
    state.compareIds = [state.compareIds[1] || 'amex-platinum', cardId];
    saveJson(STORE_COMPARE, state.compareIds);
    renderDock();
    showToast('Added ' + card.name + ' to Compare Arena');
  }

  function setCompareSlot(slot, cardId) {
    state.compareIds[slot] = cardId;
    saveJson(STORE_COMPARE, state.compareIds);
    const card = getCardById(cardId);
    state.compareFeedback = 'Placed "' + card.name + '" in ' + (slot === 0 ? 'Left' : 'Right') + ' Slot. Other card unchanged.';
    renderDock();
  }

  // =========================================================================
  // 1. DEVALUATIONS SCREEN (ChangesTrackerScreen 1:1)
  // =========================================================================
  function renderDevaluationsView() {
    const allBanks = ['ALL'].concat(
      Array.from(new Set(CARDS.map(c => c.bank).concat(LIVE_DEVALS.map(d => d.bank)).filter(Boolean))).sort()
    );

    const unified = [];
    // Include Live Breaking Devaluations first
    LIVE_DEVALS.forEach(item => {
      const matched = CARDS.find(c => c.id === item.cardId) || CARDS[0];
      unified.push({
        isBreaking: true,
        cardId: item.cardId || matched.id,
        cardName: item.cardName || matched.name,
        bank: item.bank || matched.bank,
        type: item.type || 'devaluation',
        severity: item.severity || 'high',
        title: item.title,
        summary: item.summary,
        oldValue: item.oldValue,
        newValue: item.newValue,
        announcedDate: item.announcedDate || item.date || 'Recent Notice',
        effectiveDate: item.effectiveDate || item.deadline || item.date || 'Immediate',
        officialRef: item.officialRef || 'Official Bank Circular',
        sourceUrl: item.sourceUrl || matched.officialCircularUrl,
        isUnverified: Boolean(item.isUnverified),
      });
    });

    // Include Card Change Histories
    CARDS.forEach(card => {
      (card.changeHistory || []).forEach(ch => {
        unified.push({
          isBreaking: false,
          cardId: card.id,
          cardName: card.name,
          bank: card.bank,
          type: ch.type || 'policy_update',
          severity: ch.severity || 'medium',
          title: ch.title,
          summary: ch.summary,
          oldValue: ch.oldValue,
          newValue: ch.newValue,
          announcedDate: ch.announcedDate || 'Prior Circular',
          effectiveDate: ch.deadline || ch.date || 'Enforced',
          officialRef: ch.officialRef || 'Bank Schedule of Charges',
          sourceUrl: card.officialCircularUrl,
          isUnverified: Boolean(ch.isUnverified),
        });
      });
    });

    const q = state.devalSearch.trim().toLowerCase();
    const filtered = unified.filter(item => {
      if (state.devalBank !== 'ALL' && item.bank !== state.devalBank) return false;
      if (state.devalType !== 'all' && item.type !== state.devalType) return false;
      if (!q) return true;
      return (
        item.cardName.toLowerCase().includes(q) ||
        item.bank.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (item.oldValue || '').toLowerCase().includes(q) ||
        (item.newValue || '').toLowerCase().includes(q)
      );
    });

    const typeTabs = [
      { id: 'all', label: 'All Policy Cuts' },
      { id: 'devaluation', label: 'Devaluations' },
      { id: 'restriction', label: 'Lounge & Spend Quotas' },
      { id: 'fee_revision', label: 'Fee Revisions' },
      { id: 'policy_update', label: 'Policy Updates' },
    ];

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker co-kicker--ruby"><span class="co-live-dot co-live-dot--ruby"></span><span>BANK POLICY &amp; DEVALUATION RADAR</span></div>' +
            '<h1 class="co-h1">Latest Credit Card <span class="co-gold-txt">Devaluations</span> &amp; Rule Cuts</h1>' +
            '<p class="co-sub">Stay notified before banks impose quarterly lounge spend thresholds, slash online cashback points, or charge 1% fees on rental and utility payments.</p>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">' +
            '<span class="co-chip co-chip--ruby">' + unified.length + ' CIRCULARS TRACKED</span>' +
            '<button type="button" class="co-btn co-btn--gold" id="co-deval-wallet-btn">Check My Wallet Impact (' + state.walletIds.length + ' Cards)</button>' +
          '</div>' +
        '</div>' +

        // 4 KPI Cards
        '<div class="co-kpi-grid">' +
          '<div class="co-kpi-card co-kpi-card--ruby">' +
            '<span class="co-kpi-label">LOUNGE THRESHOLDS</span>' +
            '<div class="co-kpi-val co-kpi-val--ruby">6 Banks</div>' +
            '<div class="co-kpi-meta">HDFC, ICICI, Axis, SBI, YES, Kotak · Min ₹20k–₹75k/qtr</div>' +
          '</div>' +
          '<div class="co-kpi-card co-kpi-card--amber">' +
            '<span class="co-kpi-label">REWARD SLASHES</span>' +
            '<div class="co-kpi-val co-kpi-val--gold">18 Cards</div>' +
            '<div class="co-kpi-meta">Devalued utility, rent, education &amp; capped points</div>' +
          '</div>' +
          '<div class="co-kpi-card">' +
            '<span class="co-kpi-label">NEW SURCHARGES</span>' +
            '<div class="co-kpi-val">1% – 1.5%</div>' +
            '<div class="co-kpi-meta">Rent, Education &amp; High Utility bill surcharges + GST</div>' +
          '</div>' +
          '<div class="co-kpi-card co-kpi-card--gold">' +
            '<span class="co-kpi-label">AVG VALUE LOST</span>' +
            '<div class="co-kpi-val co-kpi-val--gold">₹18,400 <small style="font-size:13px;color:var(--co-mute);">/ yr</small></div>' +
            '<div class="co-kpi-meta">Per regular spender without card optimization</div>' +
          '</div>' +
        '</div>' +

        // Industry Educational Brief
        '<div class="co-brief-banner">' +
          '<div>' +
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;flex-wrap:wrap;">' +
              '<h3>Why are Indian Banks Cutting Benefits in 2024–2026?</h3>' +
              '<span class="co-chip co-chip--gold">100% RBI &amp; Circular Verified</span>' +
            '</div>' +
            '<p>Rising funding costs, MDR caps, and RBI risk-weight increases compressed net margins on credit cards. Overcrowded domestic airport lounges pushed HDFC, ICICI, Axis, and SBI to gate complimentary visits behind ₹50,000–₹75,000 quarterly spend criteria, while commercial MCCs (rent, wallets, utilities, education) moved to 0% rewards + 1% surcharges.</p>' +
          '</div>' +
        '</div>' +

        // Filter Bar
        '<div class="co-filter-bar">' +
          '<div style="position:relative;flex:1 1 280px;">' +
            '<span style="position:absolute;left:13px;top:50%;transform:translateY(-50%);opacity:.65;">&#x1F50D;</span>' +
            '<input type="text" id="co-deval-search" class="co-input co-input--search" placeholder="Search card, Priority Pass, Accor, rent fee, circular..." value="' + esc(state.devalSearch) + '">' +
          '</div>' +
          '<select id="co-deval-bank" class="co-select" style="width:auto;min-width:190px;">' +
            allBanks.map(b => '<option value="' + esc(b) + '" ' + (state.devalBank === b ? 'selected' : '') + '>' + (b === 'ALL' ? 'All Indian Banks' : esc(b)) + '</option>').join('') +
          '</select>' +
          '<div class="co-filter-pills">' +
            typeTabs.map(t => '<button type="button" class="co-pill-tab ' + (state.devalType === t.id ? 'is-active' : '') + '" data-deval-type="' + t.id + '">' + esc(t.label) + '</button>').join('') +
          '</div>' +
        '</div>' +

        '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--co-mute);font-family:var(--co-mono);">' +
          '<span>Showing <strong style="color:var(--co-gold-hi);">' + filtered.length + '</strong> verified circulars &amp; policy updates</span>' +
          (q || state.devalBank !== 'ALL' || state.devalType !== 'all' ? '<button type="button" class="co-btn co-btn--sm" id="co-deval-reset">Reset Filters</button>' : '') +
        '</div>' +

        // Circular Feed
        '<div class="co-circular-list">' +
          (filtered.length === 0
            ? '<div class="co-panel" style="text-align:center;padding:44px;">No circulars matched your filter criteria.</div>'
            : filtered.map((item, idx) => {
                const isHigh = item.severity === 'critical' || item.severity === 'high';
                const sevClass = item.isUnverified ? 'co-chip--amber' : (item.severity === 'positive' ? 'co-chip--emerald' : (isHigh ? 'co-chip--ruby' : 'co-chip--gold'));
                return (
                  '<article class="co-circular-card ' + (isHigh ? 'co-circular-card--high' : '') + (idx > 3 ? ' co-sc-reveal' : '') + '">' +
                    '<div class="co-circular-head">' +
                      '<div style="display:grid;gap:8px;max-width:740px;">' +
                        '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">' +
                          (item.isBreaking ? '<span class="co-chip co-chip--ruby">LIVE RADAR</span>' : '') +
                          '<span class="co-chip ' + sevClass + '">' + esc((item.isUnverified ? 'UNVERIFIED CLAIM' : item.severity).toUpperCase()) + '</span>' +
                          '<span class="co-chip co-chip--gold">' + esc(item.bank) + '</span>' +
                          '<span class="co-chip">' + esc(item.type.replace('_', ' ').toUpperCase()) + '</span>' +
                        '</div>' +
                        '<h3 style="font-family:var(--display);font-size:17px;color:#fff;cursor:pointer;" data-open-card="' + esc(item.cardId) + '">' +
                          esc(item.cardName) + ' — <span style="color:var(--co-gold-hi);">' + esc(item.title) + '</span>' +
                        '</h3>' +
                        '<p style="font-size:13px;color:rgba(242,242,239,.82);line-height:1.55;">' + esc(item.summary) + '</p>' +
                      '</div>' +
                      '<div class="co-circular-dates">' +
                        '<span>Notice Sent: <strong style="color:#fff;">' + esc(item.announcedDate) + '</strong></span>' +
                        '<span>Effective / Deadline: <strong style="color:var(--co-gold-hi);">' + esc(item.effectiveDate) + '</strong></span>' +
                      '</div>' +
                    '</div>' +

                    '<div class="co-diff-grid">' +
                      '<div class="co-diff-box co-diff-box--old">' +
                        '<span class="co-diff-lbl">Previous Policy (Discontinued)</span>' +
                        '<div class="co-diff-val">' + esc(item.oldValue) + '</div>' +
                      '</div>' +
                      '<div class="co-diff-box co-diff-box--new">' +
                        '<span class="co-diff-lbl">New Strict Policy (Enforced)</span>' +
                        '<div class="co-diff-val">' + esc(item.newValue) + '</div>' +
                      '</div>' +
                    '</div>' +

                    '<div class="co-circular-foot">' +
                      '<div style="color:var(--co-mute);display:flex;gap:12px;flex-wrap:wrap;align-items:center;">' +
                        '<span>Ref: <strong style="color:#fff;">' + esc(item.officialRef) + '</strong></span>' +
                        (item.sourceUrl ? '<a href="' + esc(item.sourceUrl) + '" target="_blank" rel="noreferrer" style="color:var(--co-gold-hi);text-decoration:underline;">Official Bank Circular &#x2197;</a>' : '') +
                      '</div>' +
                      '<button type="button" class="co-btn co-btn--gold co-btn--sm" data-open-card="' + esc(item.cardId) + '">View Card Specs &amp; Alternatives &rarr;</button>' +
                    '</div>' +
                  '</article>'
                );
              }).join('')
          ) +
        '</div>' +
      '</div>';

    // Attach listeners
    document.getElementById('co-deval-wallet-btn').addEventListener('click', () => navigateTo('wallet'));
    const searchInput = document.getElementById('co-deval-search');
    searchInput.addEventListener('input', e => {
      state.devalSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderDevaluationsView();
      const again = document.getElementById('co-deval-search');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
    document.getElementById('co-deval-bank').addEventListener('change', e => {
      state.devalBank = e.target.value;
      renderDevaluationsView();
    });
    subviewRoot.querySelectorAll('[data-deval-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.devalType = btn.getAttribute('data-deval-type');
        renderDevaluationsView();
      });
    });
    const resetBtn = document.getElementById('co-deval-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.devalSearch = '';
        state.devalBank = 'ALL';
        state.devalType = 'all';
        renderDevaluationsView();
      });
    }
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
    setupScrollReveal();
  }

  // =========================================================================
  // 2. ALL CARDS EXPLORER SCREEN (ExplorerScreen 1:1)
  // =========================================================================
  function renderExplorerView() {
    const activeCards = CARDS.filter(c => c.status !== 'discontinued');
    const discontinuedCards = CARDS.filter(c => c.status === 'discontinued');
    const basePool = state.expStatus === 'active' ? activeCards : discontinuedCards;

    const q = state.expSearch.trim().toLowerCase();
    let filtered = basePool.filter(c => {
      if (state.expLtfOnly && !c.isLifetimeFree) return false;
      if (state.expFilterBySalary && c.minSalaryMonthly > state.expSalary) return false;
      if (state.expCategory !== 'all') {
        if (state.expCategory === 'lifetime-free' && !c.isLifetimeFree) return false;
        else if (state.expCategory === 'zero-forex' && c.forexMarkup !== 0) return false;
        else if (state.expCategory === 'super-premium' && c.tier !== 'Super Premium') return false;
        else if (state.expCategory !== 'lifetime-free' && state.expCategory !== 'zero-forex' && state.expCategory !== 'super-premium') {
          if (!(c.tags || []).includes(state.expCategory)) return false;
        }
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.bank.toLowerCase().includes(q) ||
        c.headlineBenefit.toLowerCase().includes(q) ||
        c.cashbackRate.toLowerCase().includes(q) ||
        (c.tags || []).some(t => t.toLowerCase().includes(q))
      );
    });

    filtered = filtered.slice().sort((a, b) => {
      if (state.expSort === 'fee-low') return (a.annualFee || 0) - (b.annualFee || 0);
      if (state.expSort === 'forex-low') return (a.forexMarkup || 0) - (b.forexMarkup || 0);
      if (state.expSort === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (state.expSort === 'salary-low') return (a.minSalaryMonthly || 0) - (b.minSalaryMonthly || 0);
      return (b.popularityIndex || 0) - (a.popularityIndex || 0);
    });

    const catPills = [
      { id: 'all', label: 'All Cards (' + basePool.length + ')' },
      { id: 'lifetime-free', label: 'Lifetime Free (₹0)' },
      { id: 'cashback', label: 'Cashback' },
      { id: 'lounge', label: 'Airport Lounge' },
      { id: 'travel', label: 'Travel & Miles' },
      { id: 'zero-forex', label: '0% Forex' },
      { id: 'upi', label: 'RuPay UPI' },
      { id: 'shopping', label: 'Online Shopping' },
      { id: 'dining', label: 'Dining & Food' },
      { id: 'fuel', label: 'Fuel' },
      { id: 'super-premium', label: 'Super Premium' },
    ];

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker"><span class="co-live-dot"></span><span>VERIFIED INDIAN CREDIT CARD DATABASE · ' + CARDS.length + ' CARDS AUDITED</span></div>' +
            '<h1 class="co-h1">Complete Credit Card <span class="co-gold-txt">Intelligence</span></h1>' +
            '<p class="co-sub">Real credit card renders, verified fees, hidden spend conditions, toll-free bank helplines, and circular-backed devaluations.</p>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
            '<button type="button" class="co-pill-tab ' + (state.expStatus === 'active' ? 'is-active' : '') + '" data-exp-status="active">Active Cards (' + activeCards.length + ')</button>' +
            '<button type="button" class="co-pill-tab ' + (state.expStatus === 'discontinued' ? 'is-active' : '') + '" data-exp-status="discontinued">Discontinued (' + discontinuedCards.length + ')</button>' +
          '</div>' +
        '</div>' +

        // Filter Panel
        '<div class="co-panel co-panel--gold" style="display:grid;gap:16px;">' +
          '<div style="display:grid;grid-template-columns:2fr 1.2fr auto;gap:14px;align-items:center;" class="co-exp-top-inputs">' +
            '<div style="position:relative;">' +
              '<span style="position:absolute;left:13px;top:50%;transform:translateY(-50%);opacity:.65;">&#x1F50D;</span>' +
              '<input type="text" id="co-exp-search" class="co-input co-input--search" placeholder="Search HDFC Infinia, Scapia, slice, Amex, 0% forex, lounge..." value="' + esc(state.expSearch) + '">' +
            '</div>' +
            '<select id="co-exp-sort" class="co-select">' +
              '<option value="popular" ' + (state.expSort === 'popular' ? 'selected' : '') + '>Sort: Most Popular</option>' +
              '<option value="fee-low" ' + (state.expSort === 'fee-low' ? 'selected' : '') + '>Sort: Annual Fee (Low to High)</option>' +
              '<option value="forex-low" ' + (state.expSort === 'forex-low' ? 'selected' : '') + '>Sort: Forex Markup (Lowest First)</option>' +
              '<option value="salary-low" ' + (state.expSort === 'salary-low' ? 'selected' : '') + '>Sort: Lowest Salary Needed</option>' +
              '<option value="rating" ' + (state.expSort === 'rating' ? 'selected' : '') + '>Sort: Highest Audited Rating</option>' +
            '</select>' +
            '<div style="display:flex;align-items:center;gap:10px;padding:8px 14px;border-radius:13px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);">' +
              '<span style="font-size:12px;font-weight:700;">LTF Only (₹0)</span>' +
              '<button type="button" class="co-switch ' + (state.expLtfOnly ? 'is-on' : '') + '" id="co-exp-ltf"><i></i></button>' +
            '</div>' +
          '</div>' +

          '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:12px 16px;border-radius:14px;background:rgba(7,8,10,.6);border:1px solid rgba(246,223,140,.15);">' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;cursor:pointer;">' +
              '<input type="checkbox" id="co-exp-sal-chk" ' + (state.expFilterBySalary ? 'checked' : '') + ' style="accent-color:#d9a938;width:15px;height:15px;">' +
              '<span>Filter strictly by Monthly In-Hand Salary:</span>' +
              '<strong style="color:var(--co-gold-hi);font-family:var(--co-mono);">' + fmtInr(state.expSalary) + '/mo</strong>' +
            '</label>' +
            '<input type="range" id="co-exp-sal-range" class="co-range" style="flex:1;min-width:220px;max-width:440px;" min="20000" max="500000" step="10000" value="' + state.expSalary + '">' +
          '</div>' +

          '<div class="co-filter-pills">' +
            catPills.map(p => '<button type="button" class="co-pill-tab ' + (state.expCategory === p.id ? 'is-active' : '') + '" data-exp-cat="' + p.id + '">' + esc(p.label) + '</button>').join('') +
          '</div>' +
        '</div>' +

        '<div style="font-size:12px;font-family:var(--co-mono);color:var(--co-mute);display:flex;justify-content:space-between;">' +
          '<span>Showing <strong style="color:var(--co-gold-hi);">' + filtered.length + '</strong> ' + state.expStatus + ' credit cards</span>' +
          '<span>Click any card to open full 5-tab dossier &amp; 3D Flip view</span>' +
        '</div>' +

        // Cards Grid
        '<div class="co-cards-grid">' +
          filtered.map((card, idx) => {
            const hl = card.helpline || getHelpline(card.bank);
            const inWallet = state.walletIds.includes(card.id);
            const inCompare = state.compareIds.includes(card.id);
            return (
              '<article class="co-card-item ' + (idx > 5 ? 'co-sc-reveal' : '') + '">' +
                '<div style="display:grid;gap:14px;">' +
                  '<div class="co-card-visual-stage" data-open-card="' + esc(card.id) + '">' +
                    '<img src="' + esc(card.frontImage) + '" alt="' + esc(card.name) + '" loading="lazy">' +
                  '</div>' +

                  '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">' +
                    '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
                      '<span class="co-chip co-chip--gold">' + esc(card.bank) + '</span>' +
                      '<span class="co-chip">' + esc(card.network) + '</span>' +
                    '</div>' +
                    (card.isLifetimeFree
                      ? '<span class="co-chip co-chip--emerald">₹0 LIFETIME FREE</span>'
                      : '<span class="co-chip">' + fmtInr(card.annualFee) + '/yr</span>') +
                  '</div>' +

                  '<div>' +
                    '<h3 style="font-family:var(--display);font-size:16px;color:#fff;cursor:pointer;line-height:1.25;" data-open-card="' + esc(card.id) + '">' + esc(card.name) + '</h3>' +
                    '<p style="font-size:12px;color:var(--co-mute);margin-top:6px;line-height:1.45;">' + esc(card.headlineBenefit) + '</p>' +
                  '</div>' +

                  '<div class="co-spec-box">' +
                    '<div class="co-spec-row"><span>Domestic Lounge</span><strong>' + esc(card.domesticLoungesPerQuarter) + ' / qtr</strong></div>' +
                    '<div class="co-spec-row"><span>Forex Markup</span><strong style="color:' + (card.forexMarkup === 0 ? '#6ee7b7' : '#fff') + ';">' + (card.forexMarkup === 0 ? '0.0% (Zero Forex)' : card.forexMarkup + '%') + '</strong></div>' +
                    '<div class="co-spec-row"><span>Min Salary</span><strong>' + fmtInr(card.minSalaryMonthly) + '/mo</strong></div>' +
                  '</div>' +

                  (card.recentChangeAlert
                    ? '<div style="padding:10px 12px;border-radius:12px;background:rgba(244,63,94,.09);border:1px solid rgba(244,63,94,.3);font-size:11.5px;color:#fecdd3;line-height:1.4;">' +
                        '<strong style="color:#fda4af;display:block;font-family:var(--co-mono);font-size:10px;text-transform:uppercase;">' + esc(card.recentChangeAlert.badge) + ' (' + esc(card.recentChangeAlert.effectiveDate) + ')</strong>' +
                        esc(card.recentChangeAlert.description) +
                      '</div>'
                    : '') +

                  '<div class="co-helpline-mini">' +
                    '<div>' +
                      '<span style="display:block;font-family:var(--co-mono);font-size:9.5px;color:var(--co-gold-hi);text-transform:uppercase;">Toll-Free Desk</span>' +
                      '<strong style="font-family:var(--co-mono);color:#fff;">' + esc(hl.conciergeNumber) + '</strong>' +
                    '</div>' +
                    '<a class="co-btn co-btn--sm" href="tel:' + esc(hl.conciergeNumber.replace(/\D/g, '')) + '">Call</a>' +
                  '</div>' +
                '</div>' +

                '<div style="display:grid;gap:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.07);">' +
                  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
                    '<button type="button" class="co-btn co-btn--sm ' + (inCompare ? 'co-btn--active' : '') + '" data-add-compare="' + esc(card.id) + '">' + (inCompare ? 'In Compare' : '+ Compare') + '</button>' +
                    '<button type="button" class="co-btn co-btn--sm ' + (inWallet ? 'co-btn--active' : '') + '" data-toggle-wallet="' + esc(card.id) + '">' + (inWallet ? '&#x2713; In Wallet' : 'I Own This') + '</button>' +
                  '</div>' +
                  '<button type="button" class="co-btn co-btn--gold" data-open-card="' + esc(card.id) + '">Review Card &amp; Helplines &rarr;</button>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +
      '</div>';

    // Listeners
    subviewRoot.querySelectorAll('[data-exp-status]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.expStatus = btn.getAttribute('data-exp-status');
        renderExplorerView();
      });
    });
    const expSearch = document.getElementById('co-exp-search');
    expSearch.addEventListener('input', e => {
      state.expSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderExplorerView();
      const again = document.getElementById('co-exp-search');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
    document.getElementById('co-exp-sort').addEventListener('change', e => {
      state.expSort = e.target.value;
      renderExplorerView();
    });
    document.getElementById('co-exp-ltf').addEventListener('click', () => {
      state.expLtfOnly = !state.expLtfOnly;
      renderExplorerView();
    });
    document.getElementById('co-exp-sal-chk').addEventListener('change', e => {
      state.expFilterBySalary = e.target.checked;
      renderExplorerView();
    });
    document.getElementById('co-exp-sal-range').addEventListener('input', e => {
      state.expSalary = Number(e.target.value);
      state.expFilterBySalary = true;
      renderExplorerView();
    });
    subviewRoot.querySelectorAll('[data-exp-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.expCategory = btn.getAttribute('data-exp-cat');
        renderExplorerView();
      });
    });
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
    subviewRoot.querySelectorAll('[data-add-compare]').forEach(btn => {
      btn.addEventListener('click', () => {
        addCompareCard(btn.getAttribute('data-add-compare'));
        renderExplorerView();
      });
    });
    subviewRoot.querySelectorAll('[data-toggle-wallet]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleWalletCard(btn.getAttribute('data-toggle-wallet'));
        renderExplorerView();
      });
    });
    setupScrollReveal();
  }

  // =========================================================================
  // 3. COMPARE SCREEN (CompareScreen 1:1 — Interactive 3D Duel Matrix)
  // =========================================================================
  function computeCompareAI(c1, c2) {
    const m1 = c1.movieBenefit || { headline: c1.movieBenefits || 'Standard Partner Offers', subline: '', hasBogo: false, score: 0 };
    const m2 = c2.movieBenefit || { headline: c2.movieBenefits || 'Standard Partner Offers', subline: '', hasBogo: false, score: 0 };
    const g1 = c1.golfBenefit || { headline: c1.golfBenefits || 'No Golf Privileges', subline: '', roundsPerQuarter: 0, score: 0 };
    const g2 = c2.golfBenefit || { headline: c2.golfBenefits || 'No Golf Privileges', subline: '', roundsPerQuarter: 0, score: 0 };
    const e1 = c1.extrasBenefit || { headline: c1.milestoneBenefits || c1.welcomeBenefit || 'Core Benefits', subline: c1.insuranceCoverage || '', score: 3 };
    const e2 = c2.extrasBenefit || { headline: c2.milestoneBenefits || c2.welcomeBenefit || 'Core Benefits', subline: c2.insuranceCoverage || '', score: 3 };

    if ((c1.id === 'amex-platinum' && c2.id === 'hdfc-diners-black') || (c2.id === 'amex-platinum' && c1.id === 'hdfc-diners-black')) {
      return {
        verdictHeadline: 'HDFC Diners Club Black wins for Maximum Financial Value & 33.3% Reward Yield; Amex Platinum wins for Uncompromised Global Centurion Luxury.',
        keyPoints: [
          'Choose HDFC Diners Club Black for 33.3% net reward yield on flights/hotels via SmartBuy, 2X weekend dining, and ₹8L fee waiver.',
          'Choose American Express Platinum for global Centurion Lounge entry with 2 free guests, 24x7 concierge, and Taj/Marriott elite memberships.',
          'Golf: Both cards provide complimentary golf (Amex: Unlimited global courses; Diners: 6 rounds/quarter).',
          'Movies: Diners Club Black includes BookMyShow BOGO weekend tickets (up to ₹250 twice/month).'
        ],
        card1Pill: c1.id === 'amex-platinum' ? 'AI LUXURY & STATUS WINNER' : 'AI VALUE & REWARDS WINNER',
        card2Pill: c2.id === 'amex-platinum' ? 'AI LUXURY & STATUS WINNER' : 'AI VALUE & REWARDS WINNER',
        m1, m2, g1, g2, e1, e2,
      };
    }

    let s1 = 0, s2 = 0;
    if (c1.isLifetimeFree && !c2.isLifetimeFree) s1 += 2;
    else if (c2.isLifetimeFree && !c1.isLifetimeFree) s2 += 2;
    else if (c1.annualFee < c2.annualFee) s1 += 1;
    else if (c2.annualFee < c1.annualFee) s2 += 1;

    if (c1.forexMarkup < c2.forexMarkup) s1 += 2;
    else if (c2.forexMarkup < c1.forexMarkup) s2 += 2;

    if (c1.domesticLoungesPerQuarter === 'Unlimited') s1 += 2;
    if (c2.domesticLoungesPerQuarter === 'Unlimited') s2 += 2;

    if (m1.score > m2.score) s1 += 1; else if (m2.score > m1.score) s2 += 1;
    if (g1.score > g2.score) s1 += 1; else if (g2.score > g1.score) s2 += 1;
    if (e1.score > e2.score) s1 += 1; else if (e2.score > e1.score) s2 += 1;

    const winner = s1 >= s2 ? c1 : c2;
    const runner = s1 >= s2 ? c2 : c1;
    const pts = [
      winner.name + ': Stronger value-to-fee ratio (' + winner.headlineBenefit + ').',
      runner.name + ': Best if your primary priority aligns with its specific ecosystem or milestone perks.'
    ];
    if (g1.roundsPerQuarter !== g2.roundsPerQuarter) {
      if (g1.roundsPerQuarter && !g2.roundsPerQuarter) pts.push('Golf Advantage: ' + c1.name + ' includes ' + g1.headline + '.');
      else if (g2.roundsPerQuarter && !g1.roundsPerQuarter) pts.push('Golf Advantage: ' + c2.name + ' includes ' + g2.headline + '.');
    }
    if (m1.hasBogo !== m2.hasBogo) {
      if (m1.hasBogo) pts.push('Cinema Advantage: ' + c1.name + ' features ' + m1.headline + '.');
      else if (m2.hasBogo) pts.push('Cinema Advantage: ' + c2.name + ' features ' + m2.headline + '.');
    }
    return {
      verdictHeadline: 'AI Recommended: ' + winner.name + ' delivers a stronger overall cost-to-benefit return for most cardholders.',
      keyPoints: pts,
      card1Pill: s1 >= s2 ? 'AI RECOMMENDED PICK' : 'ALTERNATIVE CONTENDER',
      card2Pill: s2 > s1 ? 'AI RECOMMENDED PICK' : 'ALTERNATIVE CONTENDER',
      m1, m2, g1, g2, e1, e2,
    };
  }

  function renderCompareView() {
    const card1 = getCardById(state.compareIds[0] || 'amex-platinum');
    const card2 = getCardById(state.compareIds[1] || 'hdfc-diners-black');
    const hl1 = card1.helpline || getHelpline(card1.bank);
    const hl2 = card2.helpline || getHelpline(card2.bank);
    const ai = computeCompareAI(card1, card2);

    const rows = [
      {
        id: 'lounge',
        label: 'ON THE BASES OF LOUNGE',
        title: 'Airport Lounge Access',
        diff: card1.domesticLoungesPerQuarter !== card2.domesticLoungesPerQuarter || card1.loungeSpendCondition !== card2.loungeSpendCondition,
        c1: { h: card1.domesticLoungesPerQuarter + ' Visits / Quarter', s: card1.loungeSpendCondition },
        c2: { h: card2.domesticLoungesPerQuarter + ' Visits / Quarter', s: card2.loungeSpendCondition },
        winner: card1.domesticLoungesPerQuarter === 'Unlimited' && card2.domesticLoungesPerQuarter !== 'Unlimited' ? 1 : (card2.domesticLoungesPerQuarter === 'Unlimited' && card1.domesticLoungesPerQuarter !== 'Unlimited' ? 2 : 0),
      },
      {
        id: 'movies',
        label: 'MOVIES & CINEMA',
        title: 'Movie Tickets & Entertainment BOGO',
        diff: ai.m1.headline !== ai.m2.headline,
        c1: { h: ai.m1.headline, s: ai.m1.subline },
        c2: { h: ai.m2.headline, s: ai.m2.subline },
        winner: ai.m1.score > ai.m2.score ? 1 : (ai.m2.score > ai.m1.score ? 2 : 0),
      },
      {
        id: 'golf',
        label: 'GOLF PRIVILEGES',
        title: 'Complimentary Golf Rounds & Lessons',
        diff: ai.g1.roundsPerQuarter !== ai.g2.roundsPerQuarter,
        c1: { h: ai.g1.headline, s: ai.g1.subline },
        c2: { h: ai.g2.headline, s: ai.g2.subline },
        winner: ai.g1.score > ai.g2.score ? 1 : (ai.g2.score > ai.g1.score ? 2 : 0),
      },
      {
        id: 'dining',
        label: 'DINING',
        title: 'Dining Privileges & Discounts',
        diff: true,
        c1: {
          h: card1.id === 'amex-platinum' ? 'Up to 20% Off at Taj, Oberoi & Marriott' : (card1.id === 'hdfc-diners-black' ? 'Up to 25% Off at 10,000+ Restaurants' : 'Partnered Dining Network Privileges'),
          s: card1.diningBenefits || 'Discounts on bill payments at partnered restaurants across India.',
        },
        c2: {
          h: card2.id === 'amex-platinum' ? 'Up to 20% Off at Taj, Oberoi & Marriott' : (card2.id === 'hdfc-diners-black' ? 'Up to 25% Off at 10,000+ Restaurants' : 'Partnered Dining Network Privileges'),
          s: card2.diningBenefits || 'Discounts on bill payments at partnered restaurants across India.',
        },
        winner: 0,
      },
      {
        id: 'special',
        label: 'SPECIAL',
        title: 'Special Privileges & 0% Forex',
        diff: card1.forexMarkup !== card2.forexMarkup,
        c1: { h: card1.forexMarkup === 0 ? '0.0% (Zero Forex Markup)' : card1.forexMarkup + '% Forex Markup', s: card1.headlineBenefit },
        c2: { h: card2.forexMarkup === 0 ? '0.0% (Zero Forex Markup)' : card2.forexMarkup + '% Forex Markup', s: card2.headlineBenefit },
        winner: card1.forexMarkup < card2.forexMarkup ? 1 : (card2.forexMarkup < card1.forexMarkup ? 2 : 0),
      },
      {
        id: 'extras',
        label: 'EXTRAS & LIFESTYLE',
        title: 'Elite Hotel Status, Insurance & VIP Perks',
        diff: ai.e1.headline !== ai.e2.headline,
        c1: { h: ai.e1.headline, s: ai.e1.subline },
        c2: { h: ai.e2.headline, s: ai.e2.subline },
        winner: ai.e1.score > ai.e2.score ? 1 : (ai.e2.score > ai.e1.score ? 2 : 0),
      },
      {
        id: 'rewards',
        label: 'REWARDS & YIELD',
        title: 'Cashback Rate & Reward Points',
        diff: card1.cashbackRate !== card2.cashbackRate,
        c1: { h: card1.cashbackRate, s: 'Redemption: ' + card1.rewardPointValue + ' • Cap: ' + card1.cappingDetails },
        c2: { h: card2.cashbackRate, s: 'Redemption: ' + card2.rewardPointValue + ' • Cap: ' + card2.cappingDetails },
        winner: card1.rewardPointValue.includes('1.00') && !card2.rewardPointValue.includes('1.00') ? 1 : (card2.rewardPointValue.includes('1.00') && !card1.rewardPointValue.includes('1.00') ? 2 : 0),
      },
      {
        id: 'fees',
        label: 'FEES & WAIVERS',
        title: 'Annual Fee & Waiver Rules',
        diff: card1.annualFee !== card2.annualFee || card1.isLifetimeFree !== card2.isLifetimeFree,
        c1: { h: card1.isLifetimeFree ? 'Lifetime Free (₹0)' : fmtInr(card1.annualFee) + ' / year', s: card1.annualFeeWaiverCondition },
        c2: { h: card2.isLifetimeFree ? 'Lifetime Free (₹0)' : fmtInr(card2.annualFee) + ' / year', s: card2.annualFeeWaiverCondition },
        winner: card1.annualFee < card2.annualFee ? 1 : (card2.annualFee < card1.annualFee ? 2 : 0),
      },
      {
        id: 'helpline',
        label: 'BANK HELPLINE',
        title: 'Official Bank Toll-Free & Direct Concierge',
        diff: hl1.conciergeNumber !== hl2.conciergeNumber,
        c1: { h: hl1.conciergeNumber, s: card1.bank + ' official 24x7 toll-free customer & concierge support desk.', num: hl1.conciergeNumber },
        c2: { h: hl2.conciergeNumber, s: card2.bank + ' official 24x7 toll-free customer & concierge support desk.', num: hl2.conciergeNumber },
        winner: 0,
      },
    ];

    const displayedRows = state.compareFilter === 'differences' ? rows.filter(r => r.diff) : rows;
    const tq = state.compareTopSearch.trim().toLowerCase();
    const topResults = tq ? CARDS.filter(c => c.name.toLowerCase().includes(tq) || c.bank.toLowerCase().includes(tq)).slice(0, 6) : [];

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker"><span class="co-live-dot"></span><span>INTERACTIVE 3D DUEL MATRIX · 9 COMPARISON PARAMETERS</span></div>' +
            '<h1 class="co-h1">Side-by-Side <span class="co-gold-txt">Comparison</span></h1>' +
            '<p class="co-sub">Search or pick any two credit cards independently. Drag cards in 3D, flip to inspect backs, and inspect our mathematical AI Winner verdict.</p>' +
          '</div>' +

          // Top Search with Target Slot Toggle
          '<div style="position:relative;width:min(100%, 490px);" id="co-cmp-top-wrap">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--co-mute);margin-bottom:6px;">' +
              '<span>Place searched card in:</span>' +
              '<div style="display:inline-flex;gap:4px;padding:3px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(246,223,140,.25);">' +
                '<button type="button" class="co-btn co-btn--sm ' + (state.compareTopTarget === 0 ? 'co-btn--gold' : '') + '" data-top-target="0">Left Card</button>' +
                '<button type="button" class="co-btn co-btn--sm ' + (state.compareTopTarget === 1 ? 'co-btn--gold' : '') + '" data-top-target="1">Right Card</button>' +
              '</div>' +
            '</div>' +
            '<div style="position:relative;">' +
              '<span style="position:absolute;left:13px;top:50%;transform:translateY(-50%);opacity:.65;">&#x1F50D;</span>' +
              '<input type="text" id="co-cmp-top-input" class="co-input co-input--search" placeholder="Search to replace ' + (state.compareTopTarget === 0 ? 'Left Card' : 'Right Card') + '..." value="' + esc(state.compareTopSearch) + '">' +
            '</div>' +
            (topResults.length > 0
              ? '<div class="co-dropdown">' +
                  topResults.map(c =>
                    '<div class="co-dropdown-item" style="cursor:default;">' +
                      '<div><strong style="display:block;color:#fff;">' + esc(c.name) + '</strong><small style="color:var(--co-mute);">' + esc(c.bank) + ' · ' + esc(c.tier) + '</small></div>' +
                      '<div style="display:flex;gap:6px;flex-shrink:0;">' +
                        '<button type="button" class="co-btn co-btn--sm" data-place-slot="0" data-place-id="' + esc(c.id) + '">&larr; Left</button>' +
                        '<button type="button" class="co-btn co-btn--sm" data-place-slot="1" data-place-id="' + esc(c.id) + '">Right &rarr;</button>' +
                      '</div>' +
                    '</div>'
                  ).join('') +
                '</div>'
              : '') +
          '</div>' +
        '</div>' +

        // Duel Arena
        '<div class="co-compare-arena">' +
          '<div class="co-compare-head-grid">' +
            // Col 1: Controls
            '<div class="co-compare-head-cell">' +
              '<div>' +
                '<span class="co-chip co-chip--gold" style="margin-bottom:8px;">SIDE-BY-SIDE MATRIX</span>' +
                '<h2 style="font-family:var(--display);font-size:19px;color:#fff;">Compare Parameters</h2>' +
                '<p style="font-size:12px;color:var(--co-mute);margin-top:8px;line-height:1.5;">Move your cursor across either card to tilt in 3D or flip between front artwork and back stripe.</p>' +
              '</div>' +
              '<div style="display:flex;flex-direction:column;gap:8px;">' +
                '<button type="button" class="co-btn ' + (state.compareFilter === 'differences' ? 'co-btn--gold' : '') + '" id="co-cmp-diff-toggle">' +
                  (state.compareFilter === 'all' ? 'Show Differences Only' : 'Show All 9 Features') +
                '</button>' +
                '<button type="button" class="co-btn" id="co-cmp-swap">&harr; Swap Left &amp; Right Cards</button>' +
              '</div>' +
            '</div>' +

            // Col 2: Card 1
            '<div class="co-compare-head-cell" style="align-items:center;text-align:center;">' +
              '<div style="width:100%;display:grid;gap:8px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--co-mono);font-size:10.5px;">' +
                  '<span class="co-chip co-chip--gold">LEFT CARD: ' + esc(card1.bank) + '</span>' +
                  '<span style="color:var(--co-mute);">Slot 1</span>' +
                '</div>' +
                '<select class="co-select" id="co-cmp-slot1-select">' +
                  CARDS.map(c => '<option value="' + esc(c.id) + '" ' + (c.id === card1.id ? 'selected' : '') + '>' + esc(c.name) + ' (' + esc(c.bank) + ')</option>').join('') +
                '</select>' +
              '</div>' +
              '<span class="co-chip co-chip--gold">&#x2728; ' + esc(ai.card1Pill) + '</span>' +
              render3DCardHtml(card1, 'cmp-1') +
              '<div>' +
                '<h3 style="font-family:var(--display);font-size:16px;color:#fff;cursor:pointer;" data-open-card="' + esc(card1.id) + '">' + esc(card1.name) + '</h3>' +
                '<p style="font-size:12px;color:var(--co-mute);margin-top:4px;">' + esc(card1.headlineBenefit) + '</p>' +
              '</div>' +
            '</div>' +

            // Col 3: Card 2
            '<div class="co-compare-head-cell" style="align-items:center;text-align:center;">' +
              '<div style="width:100%;display:grid;gap:8px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--co-mono);font-size:10.5px;">' +
                  '<span class="co-chip co-chip--gold">RIGHT CARD: ' + esc(card2.bank) + '</span>' +
                  '<span style="color:var(--co-mute);">Slot 2</span>' +
                '</div>' +
                '<select class="co-select" id="co-cmp-slot2-select">' +
                  CARDS.map(c => '<option value="' + esc(c.id) + '" ' + (c.id === card2.id ? 'selected' : '') + '>' + esc(c.name) + ' (' + esc(c.bank) + ')</option>').join('') +
                '</select>' +
              '</div>' +
              '<span class="co-chip co-chip--gold">&#x2728; ' + esc(ai.card2Pill) + '</span>' +
              render3DCardHtml(card2, 'cmp-2') +
              '<div>' +
                '<h3 style="font-family:var(--display);font-size:16px;color:#fff;cursor:pointer;" data-open-card="' + esc(card2.id) + '">' + esc(card2.name) + '</h3>' +
                '<p style="font-size:12px;color:var(--co-mute);margin-top:4px;">' + esc(card2.headlineBenefit) + '</p>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Matrix Rows
          displayedRows.map(r =>
            '<div class="co-compare-row">' +
              '<div class="co-compare-crit">' +
                '<span class="co-chip co-chip--gold" style="width:fit-content;font-size:10px;">' + esc(r.label) + '</span>' +
                '<strong style="font-family:var(--display);font-size:15px;color:#fff;line-height:1.3;">' + esc(r.title) + '</strong>' +
              '</div>' +

              '<div class="co-compare-val ' + (r.winner === 1 ? 'is-winner' : '') + '">' +
                '<div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
                    '<span style="font-family:var(--co-mono);font-size:10.5px;color:var(--co-mute);text-transform:uppercase;">' + esc(card1.bank) + '</span>' +
                    (r.winner === 1 ? '<span class="co-chip co-chip--gold">&#x2605; RECOMMENDED ADVANTAGE</span>' : '') +
                  '</div>' +
                  '<div style="font-family:var(--co-mono);font-size:14.5px;font-weight:800;color:#fff;line-height:1.35;">' + esc(r.c1.h) + '</div>' +
                  '<p style="font-size:12px;color:var(--co-mute);margin-top:6px;line-height:1.5;">' + esc(r.c1.s) + '</p>' +
                '</div>' +
                (r.id === 'helpline'
                  ? '<div style="display:flex;gap:8px;padding-top:6px;">' +
                      '<a href="tel:' + esc(r.c1.num.replace(/\D/g, '')) + '" class="co-btn co-btn--gold co-btn--sm">Call Toll-Free</a>' +
                      '<button type="button" class="co-btn co-btn--sm" data-copy-txt="' + esc(r.c1.num) + '">Copy</button>' +
                    '</div>'
                  : '') +
              '</div>' +

              '<div class="co-compare-val ' + (r.winner === 2 ? 'is-winner' : '') + '">' +
                '<div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
                    '<span style="font-family:var(--co-mono);font-size:10.5px;color:var(--co-mute);text-transform:uppercase;">' + esc(card2.bank) + '</span>' +
                    (r.winner === 2 ? '<span class="co-chip co-chip--gold">&#x2605; RECOMMENDED ADVANTAGE</span>' : '') +
                  '</div>' +
                  '<div style="font-family:var(--co-mono);font-size:14.5px;font-weight:800;color:#fff;line-height:1.35;">' + esc(r.c2.h) + '</div>' +
                  '<p style="font-size:12px;color:var(--co-mute);margin-top:6px;line-height:1.5;">' + esc(r.c2.s) + '</p>' +
                '</div>' +
                (r.id === 'helpline'
                  ? '<div style="display:flex;gap:8px;padding-top:6px;">' +
                      '<a href="tel:' + esc(r.c2.num.replace(/\D/g, '')) + '" class="co-btn co-btn--gold co-btn--sm">Call Toll-Free</a>' +
                      '<button type="button" class="co-btn co-btn--sm" data-copy-txt="' + esc(r.c2.num) + '">Copy</button>' +
                    '</div>'
                  : '') +
              '</div>' +
            '</div>'
          ).join('') +
        '</div>' +

        // Final AI Verdict Summary
        '<div class="co-verdict-banner co-sc-reveal">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid rgba(246,223,140,.22);padding-bottom:12px;">' +
            '<span class="co-chip co-chip--gold">&#x2728; FINAL AI SUMMARY: WHICH CARD IS MORE USEFUL?</span>' +
            '<span class="co-chip co-chip--emerald">&#x2713; COMPARISON COMPLETED</span>' +
          '</div>' +
          '<h2 style="font-family:var(--display);font-size:clamp(18px,2.2vw,25px);color:#fff;line-height:1.25;">' + esc(ai.verdictHeadline) + '</h2>' +
          '<div class="co-verdict-pts">' +
            ai.keyPoints.map(pt =>
              '<div style="padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(246,223,140,.22);font-size:12.5px;color:var(--co-bone);line-height:1.5;display:flex;gap:10px;align-items:flex-start;">' +
                '<span style="color:var(--co-gold-hi);font-weight:900;">&#x2713;</span>' +
                '<span>' + esc(pt) + '</span>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    // Listeners
    wire3DCards(subviewRoot);
    subviewRoot.querySelectorAll('[data-top-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.compareTopTarget = Number(btn.getAttribute('data-top-target'));
        renderCompareView();
      });
    });
    const topInput = document.getElementById('co-cmp-top-input');
    topInput.addEventListener('input', e => {
      state.compareTopSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderCompareView();
      const again = document.getElementById('co-cmp-top-input');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
    subviewRoot.querySelectorAll('[data-place-slot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.getAttribute('data-place-slot'));
        const id = btn.getAttribute('data-place-id');
        setCompareSlot(slot, id);
        state.compareTopSearch = '';
        showToast(state.compareFeedback);
        renderCompareView();
      });
    });
    document.getElementById('co-cmp-diff-toggle').addEventListener('click', () => {
      state.compareFilter = state.compareFilter === 'all' ? 'differences' : 'all';
      renderCompareView();
    });
    document.getElementById('co-cmp-swap').addEventListener('click', () => {
      const a = card1.id, b = card2.id;
      state.compareIds = [b, a];
      saveJson(STORE_COMPARE, state.compareIds);
      renderDock();
      showToast('Swapped Left and Right comparison cards');
      renderCompareView();
    });
    document.getElementById('co-cmp-slot1-select').addEventListener('change', e => {
      setCompareSlot(0, e.target.value);
      showToast(state.compareFeedback);
      renderCompareView();
    });
    document.getElementById('co-cmp-slot2-select').addEventListener('change', e => {
      setCompareSlot(1, e.target.value);
      showToast(state.compareFeedback);
      renderCompareView();
    });
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
    subviewRoot.querySelectorAll('[data-copy-txt]').forEach(btn => {
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy-txt')));
    });
    setupScrollReveal();
  }

  // =========================================================================
  // 4. TAILOR CARD SCREEN (TailorCardScreen 1:1)
  // =========================================================================
  function calculateSpendJudgment(card, yearlySpend) {
    const monthlySpend = Math.round(yearlySpend / 12);
    const quarterlySpend = Math.round(yearlySpend / 4);

    let feeWaiverThreshold = 300000;
    const feeMap = {
      'hdfc-regalia-gold': 400000, 'hdfc-infinia-metal': 1000000, 'hdfc-diners-black': 800000,
      'sbi-cashback': 200000, 'axis-magnus': 2500000, 'axis-atlas': 99999999,
      'swiggy-hdfc': 200000, 'hsbc-live-plus': 200000, 'sbi-simplysave': 100000,
      'axis-indianoil': 350000, 'tata-neu-infinity': 300000, 'icici-sapphiro': 600000,
      'amex-plat-travel': 99999999, 'sbi-aurum': 600000, 'amex-platinum': 99999999
    };
    if (feeMap[card.id] !== undefined) feeWaiverThreshold = feeMap[card.id];
    else if (card.isLifetimeFree) feeWaiverThreshold = 0;
    else if (card.tier === 'Super Premium') feeWaiverThreshold = 1000000;
    else if (card.tier === 'Premium') feeWaiverThreshold = 500000;
    else feeWaiverThreshold = 200000;

    const isFeeWaived = card.isLifetimeFree || yearlySpend >= feeWaiverThreshold;
    const feeSaved = isFeeWaived && !card.isLifetimeFree ? card.annualFee : 0;
    const netAnnualFee = isFeeWaived ? 0 : card.annualFee;

    let loungeSpendThreshold = 0;
    let isLoungeUnlocked = true;
    const lCond = (card.loungeSpendCondition || '').toLowerCase();
    if (card.domesticLoungesPerQuarter === 0 || card.loungeNetwork === 'None') isLoungeUnlocked = false;
    else if (card.id === 'hdfc-regalia-gold') { loungeSpendThreshold = 60000; isLoungeUnlocked = quarterlySpend >= 60000; }
    else if (card.id === 'scapia-federal' || card.id === 'idfc-first-wealth') { loungeSpendThreshold = 60000; isLoungeUnlocked = monthlySpend >= 20000; }
    else if (card.id === 'indusind-tiger' || card.id === 'axis-atlas' || card.id === 'hdfc-infinia-metal' || card.id === 'hdfc-diners-black' || card.id === 'amex-platinum') isLoungeUnlocked = true;
    else if (lCond.includes('lakh')) { loungeSpendThreshold = 100000; isLoungeUnlocked = quarterlySpend >= 100000; }
    else if (lCond.includes('50,000') || lCond.includes('50k')) { loungeSpendThreshold = 50000; isLoungeUnlocked = quarterlySpend >= 50000; }

    let grossAnnualRewards = 0;
    if (card.id === 'sbi-cashback') {
      const online = yearlySpend * 0.65;
      grossAnnualRewards = Math.round(Math.min(24000, online * 0.05) + Math.min(24000, (yearlySpend - online) * 0.01));
    } else if (card.id === 'hdfc-infinia-metal') grossAnnualRewards = Math.round(yearlySpend * 0.055);
    else if (card.id === 'hdfc-diners-black') grossAnnualRewards = Math.round(yearlySpend * 0.045);
    else if (card.id === 'hdfc-regalia-gold') grossAnnualRewards = Math.round(yearlySpend * 0.030);
    else if (card.id === 'icici-amazon-pay') grossAnnualRewards = Math.round(yearlySpend * 0.026);
    else if (card.id === 'scapia-federal') grossAnnualRewards = Math.round(yearlySpend * 0.040);
    else if (card.id === 'slice-upi') grossAnnualRewards = Math.round(yearlySpend * 0.025);
    else if (card.id === 'indusind-tiger') grossAnnualRewards = Math.round(yearlySpend * 0.028);
    else if (card.id === 'tata-neu-infinity') grossAnnualRewards = Math.round(yearlySpend * 0.035);
    else if (card.id === 'icici-sapphiro') grossAnnualRewards = Math.round(yearlySpend * 0.0075 + 12000);
    else if (card.id === 'axis-magnus') grossAnnualRewards = Math.round(yearlySpend * 0.042);
    else if (card.id === 'axis-atlas') {
      const tMiles = (Math.min(2400000, yearlySpend * 0.40) / 100) * 5;
      const gMiles = ((yearlySpend * 0.60) / 100) * 2;
      const ms = yearlySpend >= 1500000 ? 10000 : (yearlySpend >= 750000 ? 5000 : (yearlySpend >= 300000 ? 2500 : 0));
      grossAnnualRewards = Math.round((tMiles + gMiles + ms) * 1.50);
    } else if (card.id === 'amex-plat-travel') {
      grossAnnualRewards = yearlySpend >= 400000 ? Math.round(yearlySpend * 0.02 + 10000 + 16000) : Math.round(yearlySpend * 0.02);
    } else if (card.id === 'amex-platinum') {
      grossAnnualRewards = Math.round(yearlySpend * 0.025 + 44300 + (yearlySpend >= 2000000 ? 35000 : 0));
    } else if (card.id === 'idfc-first-wealth') {
      const pts = (Math.min(240000, yearlySpend) / 150) * 3 + (Math.max(0, yearlySpend - 240000) / 150) * 10;
      grossAnnualRewards = Math.round(pts * 0.25 + 6000);
    } else if (card.id === 'swiggy-hdfc') {
      grossAnnualRewards = Math.round(Math.min(18000, yearlySpend * 0.25 * 0.10) + Math.min(18000, yearlySpend * 0.45 * 0.05) + Math.min(6000, yearlySpend * 0.30 * 0.01));
    } else if (card.id === 'hsbc-live-plus') {
      grossAnnualRewards = Math.round(Math.min(14400, yearlySpend * 0.40 * 0.10) + yearlySpend * 0.60 * 0.015);
    } else if (card.id === 'sbi-simplysave') {
      grossAnnualRewards = Math.round((Math.min(60000, (yearlySpend * 0.40 / 150) * 10) + ((yearlySpend * 0.60) / 150)) * 0.25);
    } else if (card.id === 'idfc-first-millennia') {
      const baseA = Math.min(240000, yearlySpend), incA = Math.max(0, yearlySpend - 240000);
      const pts = ((baseA * 0.6) / 150) * 3 + ((baseA * 0.4) / 150) * 1 + (incA / 150) * 10;
      grossAnnualRewards = Math.round(pts * 0.25 + 1200);
    } else if (card.id === 'axis-indianoil') {
      const fuelPts = Math.min(12000, (Math.min(60000, yearlySpend * 0.35) / 100) * 20);
      const onlinePts = Math.min(3000, (Math.min(60000, yearlySpend * 0.35) / 100) * 5);
      const otherPts = (Math.max(0, yearlySpend - 120000) / 100) * 1;
      grossAnnualRewards = Math.round((fuelPts + onlinePts + otherPts) * 0.20);
    } else {
      grossAnnualRewards = Math.round(yearlySpend * 0.022);
    }

    const visitsPerQtr = typeof card.domesticLoungesPerQuarter === 'number' ? card.domesticLoungesPerQuarter : 0;
    const loungePerkValue = isLoungeUnlocked ? Math.min(24000, visitsPerQtr * 4 * 1200) : 0;
    const netAnnualBenefit = grossAnnualRewards + loungePerkValue + feeSaved - netAnnualFee;
    const netReturnRate = yearlySpend > 0 ? Number(((netAnnualBenefit / yearlySpend) * 100).toFixed(1)) : 0;

    let spendVerdict = 'Optimal Spend Match';
    if (isFeeWaived && isLoungeUnlocked) spendVerdict = 'Maximum Value Unlocked (Fee Waived & Lounges Active)';
    else if (isFeeWaived) spendVerdict = 'Fee Waived (₹0 Net Cost)';
    else if (!isFeeWaived && card.annualFee > 5000 && yearlySpend < feeWaiverThreshold) spendVerdict = 'High Fee Warning (Spend Below Waiver Target)';

    return { isFeeWaived, feeWaiverThreshold, feeSaved, netAnnualFee, isLoungeUnlocked, loungeSpendThreshold, grossAnnualRewards, loungePerkValue, netAnnualBenefit, netReturnRate, spendVerdict };
  }

  function renderTailorView() {
    const yearlySpend = state.tailorMonthlySpend * 12;
    const quarterlySpend = Math.round(yearlySpend / 4);

    const lifestyleOptions = [
      { id: 'fly', label: 'I Fly Often (Airport Lounges & Miles)' },
      { id: 'upi', label: 'UPI QR Payments (Scan & Pay)' },
      { id: 'dining', label: 'Dining & Food Delivery (Zomato/Swiggy)' },
      { id: 'shopping', label: 'Online Shopping (Amazon/Flipkart)' },
      { id: 'grocery', label: 'Grocery & Quick-Commerce' },
      { id: 'fuel', label: 'Fuel Surcharge Waiver & Petrol' },
      { id: 'movies', label: 'Movie Person (BookMyShow BOGO)' },
      { id: 'golf', label: 'Golf Lessons & Club Access' },
      { id: 'forex', label: 'International Travel (0% Forex)' },
      { id: 'new-to-cards', label: 'New to Credit Cards (First Card)' },
      { id: 'business', label: 'Business Spends & High Volume' },
    ];

    const presets = [
      { label: '₹25k/mo', monthly: 25000, yearly: '₹3L/yr' },
      { label: '₹50k/mo', monthly: 50000, yearly: '₹6L/yr' },
      { label: '₹1 Lakh/mo', monthly: 100000, yearly: '₹12L/yr' },
      { label: '₹2.5 Lakh/mo', monthly: 250000, yearly: '₹30L/yr' },
    ];

    const scored = CARDS.filter(c => c.status !== 'discontinued').map(card => {
      let score = 0;
      const reasons = [];
      const judgment = calculateSpendJudgment(card, yearlySpend);

      if (judgment.isFeeWaived) {
        score += 35;
        reasons.push(card.isLifetimeFree
          ? '100% Lifetime Free unconditionally — ₹0 annual overhead'
          : 'Annual fee (' + fmtInr(card.annualFee) + ') 100% waived on ₹' + (yearlySpend / 100000).toFixed(1) + 'L spend');
      } else {
        score -= card.annualFee >= 10000 ? 45 : 15;
      }

      if (judgment.isLoungeUnlocked && card.domesticLoungesPerQuarter) {
        score += 25;
        reasons.push('Your ₹' + Math.round(quarterlySpend / 1000) + 'k/qtr spend unlocks ' + card.domesticLoungesPerQuarter + ' lounge visits/qtr');
      } else if (card.domesticLoungesPerQuarter && !judgment.isLoungeUnlocked) {
        score -= 20;
      }

      score += Math.round(judgment.netReturnRate * 7);

      if (yearlySpend >= 1000000 && (card.tier === 'Super Premium' || card.id === 'hdfc-infinia-metal' || card.id === 'hdfc-diners-black')) {
        score += 35;
        reasons.push('Super-premium multiplier unlocks high return at ₹10L+ annual spend');
      }
      if (yearlySpend < 350000 && ((card.tags || []).includes('cashback') || card.isLifetimeFree || card.id === 'sbi-cashback')) {
        score += 30;
        reasons.push('Maximum net return for your spend bracket without heavy fee locks');
      }

      if (state.tailorLifestyles.includes('fly') && card.domesticLoungesPerQuarter) score += 20;
      if (state.tailorLifestyles.includes('upi') && (card.tags || []).includes('upi')) { score += 25; reasons.push('UPI QR scan-and-pay rewards supported'); }
      if (state.tailorLifestyles.includes('shopping') && (card.tags || []).includes('cashback')) score += 20;
      if (state.tailorLifestyles.includes('forex') && card.forexMarkup <= 2.0) { score += 25; reasons.push(card.forexMarkup === 0 ? '0% Forex Markup worldwide' : 'Low ' + card.forexMarkup + '% forex markup abroad'); }
      if (state.tailorLifestyles.includes('dining') && (card.tags || []).includes('dining')) score += 15;
      if (state.tailorLifestyles.includes('movies') && card.movieBenefit && card.movieBenefit.score >= 7) { score += 18; reasons.push(card.movieBenefit.headline); }
      if (state.tailorLifestyles.includes('golf') && card.golfBenefit && card.golfBenefit.score >= 6) { score += 18; reasons.push(card.golfBenefit.headline); }
      if (state.tailorLifestyles.includes('fuel') && (card.tags || []).includes('fuel')) score += 22;

      if (state.tailorSalary >= card.minSalaryMonthly) score += 20;
      else score -= 35;

      if (state.tailorPreferLtf) {
        if (card.isLifetimeFree) score += 40;
        else score -= 50;
      }

      return {
        card, score, judgment,
        reasons: reasons.slice(0, 3),
        approvalChance: state.tailorSalary >= card.minSalaryMonthly && state.tailorCibil >= 750 ? 'Very High (95%)' : 'Moderate (65%)',
      };
    }).sort((a, b) => b.score - a.score);

    const best = scored[0];
    const runners = scored.slice(1, 4);

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker"><span class="co-live-dot"></span><span>SPEND-BASED CARD RECOMMENDATION &amp; REFERRAL ENGINE</span></div>' +
            '<h1 class="co-h1">Tailor Card by <span class="co-gold-txt">Monthly &amp; Yearly</span> Spend</h1>' +
            '<p class="co-sub">Set your expected card spend, lifestyle habits, salary &amp; CIBIL score. Cardopt judges fee waivers, quarterly lounge gates, and net returns across 49 cards.</p>' +
          '</div>' +
        '</div>' +

        '<div class="co-two-col">' +
          // Left Column
          '<div style="display:grid;gap:20px;">' +
            '<div class="co-panel co-panel--gold" style="display:grid;gap:16px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.08);">' +
                '<div>' +
                  '<strong style="font-family:var(--co-mono);font-size:13px;color:var(--co-gold-hi);text-transform:uppercase;display:block;">1. Expected Monthly &amp; Yearly Spend</strong>' +
                  '<small style="color:var(--co-mute);">Calculates fee waivers, lounge quotas &amp; net returns</small>' +
                '</div>' +
                '<div style="display:flex;gap:4px;padding:3px;border-radius:10px;background:rgba(255,255,255,.05);border:1px solid rgba(246,223,140,.25);">' +
                  '<button type="button" class="co-btn co-btn--sm ' + (state.tailorSpendMode === 'monthly' ? 'co-btn--gold' : '') + '" data-tailor-mode="monthly">Monthly</button>' +
                  '<button type="button" class="co-btn co-btn--sm ' + (state.tailorSpendMode === 'yearly' ? 'co-btn--gold' : '') + '" data-tailor-mode="yearly">Yearly</button>' +
                '</div>' +
              '</div>' +

              '<div style="display:flex;justify-content:space-between;align-items:center;padding:16px;border-radius:16px;background:rgba(246,223,140,.06);border:1px solid rgba(246,223,140,.24);">' +
                '<div>' +
                  '<span style="font-family:var(--co-mono);font-size:10px;color:var(--co-gold-hi);text-transform:uppercase;display:block;">' + (state.tailorSpendMode === 'monthly' ? 'Estimated Monthly Spend' : 'Estimated Annual Spend') + '</span>' +
                  '<div style="font-family:var(--display);font-size:26px;font-weight:700;color:#fff;margin-top:4px;">' + fmtInr(state.tailorSpendMode === 'monthly' ? state.tailorMonthlySpend : yearlySpend) + '</div>' +
                '</div>' +
                '<div style="text-align:right;">' +
                  '<span style="font-family:var(--co-mono);font-size:11px;color:#fff;font-weight:700;display:block;">' + (state.tailorSpendMode === 'monthly' ? '₹' + (yearlySpend / 100000).toFixed(1) + ' Lakhs/yr' : fmtInr(state.tailorMonthlySpend) + '/mo') + '</span>' +
                  '<small style="font-family:var(--co-mono);color:var(--co-mute);">(₹' + Math.round(quarterlySpend / 1000) + 'k/quarter)</small>' +
                '</div>' +
              '</div>' +

              '<input type="range" id="co-tailor-spend-range" class="co-range" min="' + (state.tailorSpendMode === 'monthly' ? 10000 : 120000) + '" max="' + (state.tailorSpendMode === 'monthly' ? 300000 : 3600000) + '" step="' + (state.tailorSpendMode === 'monthly' ? 5000 : 60000) + '" value="' + (state.tailorSpendMode === 'monthly' ? state.tailorMonthlySpend : yearlySpend) + '">' +

              '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">' +
                presets.map(p =>
                  '<button type="button" class="co-btn co-btn--sm ' + (state.tailorMonthlySpend === p.monthly ? 'co-btn--gold' : '') + '" data-tailor-preset="' + p.monthly + '" style="flex-direction:column;gap:2px;padding:8px 6px;">' +
                    '<span>' + esc(p.label) + '</span>' +
                    '<small style="font-size:10px;opacity:.78;">' + esc(p.yearly) + '</small>' +
                  '</button>'
                ).join('') +
              '</div>' +
            '</div>' +

            '<div class="co-panel" style="display:grid;gap:14px;">' +
              '<strong style="font-family:var(--co-mono);font-size:13px;color:var(--co-gold-hi);text-transform:uppercase;">2. Your Lifestyle &amp; Category Preferences</strong>' +
              '<div class="co-lifestyle-grid">' +
                lifestyleOptions.map(opt => {
                  const active = state.tailorLifestyles.includes(opt.id);
                  return '<button type="button" class="co-life-btn ' + (active ? 'is-active' : '') + '" data-tailor-life="' + opt.id + '"><span>' + esc(opt.label) + '</span>' + (active ? '<span>&#x2713;</span>' : '') + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +

            '<div class="co-panel" style="display:grid;gap:16px;">' +
              '<strong style="font-family:var(--co-mono);font-size:13px;color:var(--co-gold-hi);text-transform:uppercase;">3. Eligibility &amp; Income Baseline</strong>' +
              '<div>' +
                '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;"><span>Monthly In-Hand Salary</span><strong style="color:var(--co-gold-hi);font-family:var(--co-mono);">' + fmtInr(state.tailorSalary) + '/mo</strong></div>' +
                '<input type="range" id="co-tailor-salary" class="co-range" min="20000" max="400000" step="10000" value="' + state.tailorSalary + '">' +
              '</div>' +
              '<div>' +
                '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;"><span>Estimated CIBIL Score</span><strong style="color:var(--co-gold-hi);font-family:var(--co-mono);">' + state.tailorCibil + '</strong></div>' +
                '<input type="range" id="co-tailor-cibil" class="co-range" min="650" max="850" step="5" value="' + state.tailorCibil + '">' +
              '</div>' +
              '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid rgba(255,255,255,.08);">' +
                '<div><strong style="font-size:13px;display:block;">Strictly 100% Lifetime Free (LTF)</strong><small style="color:var(--co-mute);">Zero joining &amp; zero annual renewal fee</small></div>' +
                '<button type="button" class="co-switch ' + (state.tailorPreferLtf ? 'is-on' : '') + '" id="co-tailor-ltf"><i></i></button>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Right Column: #1 Referred Card + Runners-up
          '<div style="display:grid;gap:20px;">' +
            '<div class="co-panel co-panel--gold" style="display:grid;gap:18px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">' +
                '<span class="co-chip co-chip--gold">&#x1F3C6; #1 REFERRED CARD FOR YOUR ₹' + (yearlySpend / 100000).toFixed(1) + 'L SPEND</span>' +
                '<div style="text-align:right;font-family:var(--co-mono);"><small style="color:var(--co-mute);font-size:10px;display:block;">Approval Chance</small><strong style="color:#6ee7b7;font-size:12.5px;">' + esc(best.approvalChance) + '</strong></div>' +
              '</div>' +

              '<div style="display:flex;gap:16px;align-items:center;">' +
                '<img src="' + esc(best.card.frontImage) + '" alt="' + esc(best.card.name) + '" style="width:118px;max-height:80px;object-fit:contain;border-radius:10px;flex-shrink:0;">' +
                '<div>' +
                  '<span style="font-family:var(--co-mono);font-size:11px;color:var(--co-gold-hi);text-transform:uppercase;">' + esc(best.card.bank) + '</span>' +
                  '<h2 style="font-family:var(--display);font-size:21px;color:#fff;margin-top:2px;">' + esc(best.card.name) + '</h2>' +
                  '<p style="font-size:12px;color:var(--co-mute);margin-top:4px;line-height:1.45;">' + esc(best.card.headlineBenefit) + '</p>' +
                '</div>' +
              '</div>' +

              '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:16px;border-radius:16px;background:rgba(246,223,140,.08);border:1px solid rgba(246,223,140,.28);">' +
                '<div>' +
                  '<span style="font-size:11px;color:var(--co-mute);display:block;">Net Annual Profit</span>' +
                  '<div style="font-family:var(--display);font-size:24px;color:var(--co-gold-hi);font-weight:700;">' + fmtInr(best.judgment.netAnnualBenefit) + '</div>' +
                  '<small style="font-family:var(--co-mono);color:#6ee7b7;font-weight:700;">' + best.judgment.netReturnRate + '% net return on spend</small>' +
                '</div>' +
                '<div>' +
                  '<span style="font-size:11px;color:var(--co-mute);display:block;">Annual Fee Status</span>' +
                  '<div style="font-family:var(--co-mono);font-size:15px;font-weight:800;color:' + (best.judgment.isFeeWaived ? '#6ee7b7' : '#fcd34d') + ';margin-top:4px;">' + (best.judgment.isFeeWaived ? 'Fee 100% Waived' : fmtInr(best.card.annualFee) + ' Payable') + '</div>' +
                  '<small style="color:var(--co-mute);font-size:11px;">' + (best.judgment.isFeeWaived ? 'Saved ' + fmtInr(best.card.annualFee) + ' on spend' : 'Waiver at ₹' + (best.judgment.feeWaiverThreshold / 100000).toFixed(1) + 'L/yr') + '</small>' +
                '</div>' +
              '</div>' +

              '<div class="co-spec-box">' +
                '<div class="co-spec-row"><span>Annual Fee Waiver</span><strong style="color:' + (best.judgment.isFeeWaived ? '#6ee7b7' : '#fcd34d') + ';">' + (best.judgment.isFeeWaived ? '✓ Target Met (Waived)' : 'Need ₹' + ((best.judgment.feeWaiverThreshold - yearlySpend) / 100000).toFixed(1) + 'L more') + '</strong></div>' +
                '<div class="co-spec-row"><span>Quarterly Lounge Gate</span><strong style="color:' + (best.judgment.isLoungeUnlocked ? '#6ee7b7' : '#fcd34d') + ';">' + (best.judgment.isLoungeUnlocked ? '✓ Unlocked (' + best.card.domesticLoungesPerQuarter + '/qtr)' : 'Below spend threshold') + '</strong></div>' +
                '<div class="co-spec-row"><span>Gross Rewards &amp; Cashback</span><strong>' + fmtInr(best.judgment.grossAnnualRewards) + ' / yr</strong></div>' +
              '</div>' +

              '<ul style="list-style:none;display:grid;gap:8px;font-size:12.5px;color:var(--co-bone);">' +
                best.reasons.map(r => '<li style="display:flex;gap:8px;align-items:flex-start;"><span style="color:var(--co-gold-hi);">&#x2713;</span><span>' + esc(r) + '</span></li>').join('') +
              '</ul>' +

              '<button type="button" class="co-btn co-btn--gold" data-open-card="' + esc(best.card.id) + '">Review Complete Card Specs &amp; Toll-Free &rarr;</button>' +
            '</div>' +

            '<div class="co-panel" style="display:grid;gap:12px;">' +
              '<strong style="font-family:var(--co-mono);font-size:12px;color:var(--co-gold-hi);text-transform:uppercase;">Alternative Cards Judged for ₹' + (yearlySpend / 100000).toFixed(1) + 'L/yr Spend</strong>' +
              runners.map((item, i) =>
                '<div class="co-spec-row" style="padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);cursor:pointer;" data-open-card="' + esc(item.card.id) + '">' +
                  '<div><span class="co-chip" style="margin-right:8px;">#' + (i + 2) + '</span><strong style="color:#fff;">' + esc(item.card.name) + '</strong><small style="display:block;color:var(--co-mute);margin-top:3px;">' + esc(item.judgment.spendVerdict) + ' · ' + item.judgment.netReturnRate + '% Return</small></div>' +
                  '<div style="text-align:right;font-family:var(--co-mono);"><strong style="color:var(--co-gold-hi);display:block;">+' + fmtInr(item.judgment.netAnnualBenefit) + '/yr</strong><small style="color:var(--co-mute);">' + (item.judgment.isFeeWaived ? 'Fee Waived' : fmtInr(item.card.annualFee) + ' fee') + '</small></div>' +
                '</div>'
              ).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Listeners
    subviewRoot.querySelectorAll('[data-tailor-mode]').forEach(btn => {
      btn.addEventListener('click', () => { state.tailorSpendMode = btn.getAttribute('data-tailor-mode'); renderTailorView(); });
    });
    document.getElementById('co-tailor-spend-range').addEventListener('input', e => {
      const val = Number(e.target.value);
      state.tailorMonthlySpend = state.tailorSpendMode === 'monthly' ? val : Math.round(val / 12);
      renderTailorView();
    });
    subviewRoot.querySelectorAll('[data-tailor-preset]').forEach(btn => {
      btn.addEventListener('click', () => { state.tailorMonthlySpend = Number(btn.getAttribute('data-tailor-preset')); renderTailorView(); });
    });
    subviewRoot.querySelectorAll('[data-tailor-life]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-tailor-life');
        if (state.tailorLifestyles.includes(id)) state.tailorLifestyles = state.tailorLifestyles.filter(x => x !== id);
        else state.tailorLifestyles.push(id);
        renderTailorView();
      });
    });
    document.getElementById('co-tailor-salary').addEventListener('input', e => { state.tailorSalary = Number(e.target.value); renderTailorView(); });
    document.getElementById('co-tailor-cibil').addEventListener('input', e => { state.tailorCibil = Number(e.target.value); renderTailorView(); });
    document.getElementById('co-tailor-ltf').addEventListener('click', () => { state.tailorPreferLtf = !state.tailorPreferLtf; renderTailorView(); });
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
  }

  // =========================================================================
  // 5. MY WALLET & PAYMENT RADAR (WalletScreen 1:1)
  // =========================================================================
  function openWalletAddModal() {
    const available = CARDS.filter(c => !state.walletIds.includes(c.id));
    modalRoot.innerHTML =
      '<div class="co-modal-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<h3 style="font-family:var(--display);font-size:18px;color:#fff;">Add Card to My Wallet</h3>' +
          '<button type="button" class="co-btn co-btn--sm" id="co-modal-close">&#x2715;</button>' +
        '</div>' +
        '<p style="font-size:13px;color:var(--co-mute);">Select any verified card to track credit limits, statement due warnings, and personalized devaluations.</p>' +
        '<select id="co-wallet-add-select" class="co-select">' +
          available.map(c => '<option value="' + esc(c.id) + '">' + esc(c.name) + ' (' + esc(c.bank) + ')</option>').join('') +
        '</select>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
          '<button type="button" class="co-btn" id="co-modal-cancel">Cancel</button>' +
          '<button type="button" class="co-btn co-btn--gold" id="co-wallet-add-confirm">Save Card</button>' +
        '</div>' +
      '</div>';
    modalRoot.classList.add('is-open');
    const close = () => modalRoot.classList.remove('is-open');
    document.getElementById('co-modal-close').addEventListener('click', close);
    document.getElementById('co-modal-cancel').addEventListener('click', close);
    document.getElementById('co-wallet-add-confirm').addEventListener('click', () => {
      const sel = document.getElementById('co-wallet-add-select').value;
      close();
      if (sel) {
        toggleWalletCard(sel);
        renderWalletView();
      }
    });
  }

  function openWalletEditModal(cardId) {
    const b = state.billingMap[cardId] || getInitialBillingForCard(cardId);
    const card = getCardById(cardId);
    modalRoot.innerHTML =
      '<div class="co-modal-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<h3 style="font-family:var(--display);font-size:17px;color:#fff;">Edit Billing — ' + esc(card.name) + '</h3>' +
          '<button type="button" class="co-btn co-btn--sm" id="co-modal-close">&#x2715;</button>' +
        '</div>' +
        '<div style="display:grid;gap:12px;font-size:12px;">' +
          '<label>Total Credit Limit (₹)<input type="number" id="co-ed-limit" class="co-input" value="' + b.creditLimit + '"></label>' +
          '<label>Current Used Spends (₹)<input type="number" id="co-ed-used" class="co-input" value="' + b.usedAmount + '"></label>' +
          '<label>Statement Bill Yet to Pay (₹)<input type="number" id="co-ed-bill" class="co-input" value="' + b.billAmount + '"></label>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
            '<label>Due Date Label<input type="text" id="co-ed-date" class="co-input" value="' + esc(b.dueDate) + '"></label>' +
            '<label>Days Left<input type="number" id="co-ed-days" class="co-input" min="0" max="30" value="' + b.daysRemaining + '"></label>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;">' +
          '<button type="button" class="co-btn" id="co-modal-cancel">Cancel</button>' +
          '<button type="button" class="co-btn co-btn--gold" id="co-ed-save">Save Changes</button>' +
        '</div>' +
      '</div>';
    modalRoot.classList.add('is-open');
    const close = () => modalRoot.classList.remove('is-open');
    document.getElementById('co-modal-close').addEventListener('click', close);
    document.getElementById('co-modal-cancel').addEventListener('click', close);
    document.getElementById('co-ed-save').addEventListener('click', () => {
      const bill = Number(document.getElementById('co-ed-bill').value) || 0;
      state.billingMap[cardId] = {
        cardId,
        creditLimit: Number(document.getElementById('co-ed-limit').value) || 0,
        usedAmount: Number(document.getElementById('co-ed-used').value) || 0,
        billAmount: bill,
        minimumDue: Math.round(bill * 0.05),
        dueDate: document.getElementById('co-ed-date').value || '18 Nov 2026',
        daysRemaining: Number(document.getElementById('co-ed-days').value) || 0,
        isPaid: Boolean(b.isPaid),
      };
      saveJson(STORE_BILLING, state.billingMap);
      close();
      showToast('Updated limit & statement schedule');
      renderWalletView();
    });
  }

  function renderWalletView() {
    const ownedCards = state.walletIds.map(id => CARDS.find(c => c.id === id)).filter(Boolean);
    let totalLimit = 0, totalUsed = 0, totalBillDue = 0, urgentCount = 0, urgentTotal = 0;

    ownedCards.forEach(c => {
      const b = state.billingMap[c.id] || getInitialBillingForCard(c.id);
      totalLimit += b.creditLimit;
      totalUsed += b.usedAmount;
      if (!b.isPaid) {
        totalBillDue += b.billAmount;
        if (b.daysRemaining <= 3) {
          urgentCount += 1;
          urgentTotal += b.billAmount;
        }
      }
    });

    const totalAvail = Math.max(0, totalLimit - totalUsed);
    const utilPct = totalLimit > 0 ? ((totalUsed / totalLimit) * 100).toFixed(1) : '0';
    const availPct = totalLimit > 0 ? Math.round((totalAvail / totalLimit) * 100) : 100;
    const personalAlerts = ownedCards.filter(c => c.recentChangeAlert);

    const urgentCards = ownedCards.filter(c => {
      const b = state.billingMap[c.id] || getInitialBillingForCard(c.id);
      return !b.isPaid && b.daysRemaining <= 3;
    });

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker"><span class="co-live-dot"></span><span>CREDIT CARD WALLET &amp; PAYMENT RADAR</span></div>' +
            '<h1 class="co-h1">My <span class="co-gold-txt">Credit Card</span> Wallet</h1>' +
            '<p class="co-sub">Monitor real-time card balances, utilization ratios, statement bills due within 3 days, and personalized bank circulars.</p>' +
          '</div>' +
          '<button type="button" class="co-btn co-btn--gold" id="co-wallet-add-btn">+ Add Card I Own</button>' +
        '</div>' +

        // Urgent Payment Banner
        (urgentCount > 0
          ? '<div class="co-panel co-panel--ruby" style="display:grid;gap:16px;">' +
              '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;">' +
                '<div>' +
                  '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">' +
                    '<span class="co-chip co-chip--ruby">&#x26A0; URGENT PAYMENT WARNING</span>' +
                    '<span style="font-size:12px;color:#fda4af;font-weight:700;">Avoid 42% APR Finance Charges &amp; ₹1,200 Late Fees</span>' +
                  '</div>' +
                  '<h3 style="font-family:var(--display);font-size:20px;color:#fff;">' + fmtInr(urgentTotal) + ' Unpaid Bill Due within 3 Days</h3>' +
                  '<p style="font-size:12.5px;color:rgba(255,255,255,.78);margin-top:4px;">Pay immediately to preserve your 780+ CIBIL score and interest-free grace period.</p>' +
                '</div>' +
                '<button type="button" class="co-btn co-btn--ruby" id="co-wallet-settle-all">&#x2713; Settle All Due Bills (' + fmtInr(urgentTotal) + ')</button>' +
              '</div>' +
              '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">' +
                urgentCards.map(c => {
                  const b = state.billingMap[c.id] || getInitialBillingForCard(c.id);
                  return (
                    '<div style="padding:14px;border-radius:16px;background:rgba(7,8,10,.78);border:1px solid rgba(244,63,94,.42);display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
                      '<div>' +
                        '<span class="co-chip co-chip--ruby" style="font-size:9.5px;">' + (b.daysRemaining <= 1 ? 'DUE TOMORROW' : 'DUE IN ' + b.daysRemaining + ' DAYS') + ' · ' + esc(b.dueDate) + '</span>' +
                        '<strong style="display:block;font-size:13px;color:#fff;margin-top:6px;">' + esc(c.name) + '</strong>' +
                        '<span style="font-family:var(--co-mono);color:#fda4af;font-weight:800;">' + fmtInr(b.billAmount) + '</span>' +
                      '</div>' +
                      '<button type="button" class="co-btn co-btn--gold co-btn--sm" data-repay-id="' + esc(c.id) + '">Repay</button>' +
                    '</div>'
                  );
                }).join('') +
              '</div>' +
            '</div>'
          : '<div class="co-panel co-panel--gold" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
              '<div><strong style="color:#6ee7b7;font-size:14px;">&#x2713; All Credit Card Bills Up-to-Date &amp; Safe</strong><p style="font-size:12px;color:var(--co-mute);margin-top:2px;">No immediate overdue statements in the next 3 days. Your interest-free period is active.</p></div>' +
              '<span class="co-chip co-chip--emerald">0% Interest Incurred</span>' +
            '</div>') +

        // 4 Portfolio KPIs
        '<div class="co-kpi-grid">' +
          '<div class="co-kpi-card"><span class="co-kpi-label">TOTAL CREDIT LIMIT</span><div class="co-kpi-val">' + fmtInr(totalLimit) + '</div><div class="co-kpi-meta">Across ' + ownedCards.length + ' active card' + (ownedCards.length !== 1 ? 's' : '') + '</div></div>' +
          '<div class="co-kpi-card co-kpi-card--gold"><span class="co-kpi-label">AVAILABLE BALANCE</span><div class="co-kpi-val co-kpi-val--gold">' + fmtInr(totalAvail) + '</div><div class="co-kpi-meta">' + availPct + '% remaining spend power</div></div>' +
          '<div class="co-kpi-card"><span class="co-kpi-label">USED CREDIT</span><div class="co-kpi-val">' + fmtInr(totalUsed) + '</div><div class="co-kpi-meta">' + utilPct + '% utilization · Optimal &lt;30% for CIBIL</div></div>' +
          '<div class="co-kpi-card ' + (totalBillDue > 0 ? 'co-kpi-card--ruby' : 'co-kpi-card--gold') + '"><span class="co-kpi-label">BILL YET TO REPAY</span><div class="co-kpi-val ' + (totalBillDue > 0 ? 'co-kpi-val--ruby' : 'co-kpi-val--gold') + '">' + fmtInr(totalBillDue) + '</div><div class="co-kpi-meta">' + (totalBillDue > 0 ? 'Outstanding statement dues' : '✓ All statements cleared') + '</div></div>' +
        '</div>' +

        // Personal Circular Alerts
        (personalAlerts.length > 0
          ? '<div class="co-panel co-panel--ruby" style="display:grid;gap:14px;">' +
              '<strong style="font-family:var(--co-mono);font-size:12.5px;color:#fcd34d;text-transform:uppercase;">' + personalAlerts.length + ' Actionable Devaluation Alert(s) on Your Cards</strong>' +
              '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;">' +
                personalAlerts.map(c =>
                  '<div style="padding:14px;border-radius:16px;background:rgba(7,8,10,.7);border:1px solid rgba(246,223,140,.22);display:grid;gap:8px;">' +
                    '<div style="display:flex;justify-content:space-between;align-items:flex-start;">' +
                      '<div><span style="font-family:var(--co-mono);font-size:10px;color:var(--co-gold-hi);">' + esc(c.bank) + '</span><strong style="display:block;color:#fff;font-size:13.5px;">' + esc(c.name) + '</strong></div>' +
                      '<span class="co-chip co-chip--amber">' + esc(c.recentChangeAlert.effectiveDate) + '</span>' +
                    '</div>' +
                    '<p style="font-size:12px;color:var(--co-mute);line-height:1.45;">' + esc(c.recentChangeAlert.description) + '</p>' +
                    '<button type="button" class="co-btn co-btn--sm" data-open-card="' + esc(c.id) + '" style="width:fit-content;">Read Full Circular &amp; Helpline &rarr;</button>' +
                  '</div>'
                ).join('') +
              '</div>' +
            '</div>'
          : '') +

        // Owned Cards Grid
        '<div class="co-cards-grid">' +
          ownedCards.map(card => {
            const hl = card.helpline || getHelpline(card.bank);
            const b = state.billingMap[card.id] || getInitialBillingForCard(card.id);
            const avail = Math.max(0, b.creditLimit - b.usedAmount);
            const pct = b.creditLimit > 0 ? Math.min(100, Math.round((b.usedAmount / b.creditLimit) * 100)) : 0;
            return (
              '<article class="co-card-item">' +
                '<div style="display:grid;gap:14px;">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;">' +
                    '<span class="co-chip co-chip--gold">' + esc(card.bank) + '</span>' +
                    '<div style="display:flex;gap:6px;">' +
                      '<button type="button" class="co-btn co-btn--sm" data-edit-bill="' + esc(card.id) + '" title="Edit Limit & Billing">Edit</button>' +
                      '<button type="button" class="co-btn co-btn--sm" data-remove-wallet="' + esc(card.id) + '" title="Remove from Wallet">&#x2715;</button>' +
                    '</div>' +
                  '</div>' +

                  '<div style="display:flex;gap:12px;align-items:center;cursor:pointer;" data-open-card="' + esc(card.id) + '">' +
                    '<img src="' + esc(card.frontImage) + '" alt="' + esc(card.name) + '" style="width:78px;height:50px;object-fit:contain;border-radius:8px;">' +
                    '<h3 style="font-family:var(--display);font-size:15px;color:#fff;line-height:1.25;">' + esc(card.name) + '</h3>' +
                  '</div>' +

                  '<div style="padding:12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);display:grid;gap:8px;">' +
                    '<div style="display:flex;justify-content:space-between;font-size:12px;">' +
                      '<div><small style="color:var(--co-mute);display:block;font-size:10px;">Available Balance</small><strong style="color:var(--co-gold-hi);font-family:var(--co-mono);">' + fmtInr(avail) + '</strong></div>' +
                      '<div style="text-align:right;"><small style="color:var(--co-mute);display:block;font-size:10px;">Used / Limit</small><strong style="font-family:var(--co-mono);color:#fff;">' + fmtInr(b.usedAmount) + ' / ' + fmtInr(b.creditLimit) + '</strong></div>' +
                    '</div>' +
                    '<div class="co-progress-track"><div class="co-progress-fill ' + (pct > 50 ? 'co-progress-fill--ruby' : '') + '" style="width:' + pct + '%;"></div></div>' +
                    '<div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--co-mute);"><span>' + pct + '% used</span><span>' + (pct <= 30 ? '✓ Healthy (<30%)' : 'Keep below 30% for CIBIL') + '</span></div>' +
                  '</div>' +

                  '<div style="padding:12px;border-radius:14px;background:' + (b.isPaid ? 'rgba(16,185,129,.08)' : 'rgba(244,63,94,.08)') + ';border:1px solid ' + (b.isPaid ? 'rgba(52,211,153,.32)' : 'rgba(244,63,94,.32)') + ';display:grid;gap:10px;">' +
                    '<div style="display:flex;justify-content:space-between;font-size:12px;">' +
                      '<div><small style="color:var(--co-mute);display:block;font-size:10px;">Bill Due</small><strong style="font-family:var(--co-mono);font-size:16px;color:' + (b.isPaid ? '#6ee7b7' : '#fda4af') + ';">' + (b.isPaid ? '₹0 (Paid)' : fmtInr(b.billAmount)) + '</strong></div>' +
                      '<div style="text-align:right;"><small style="color:var(--co-mute);display:block;font-size:10px;">Due Date</small><strong style="font-family:var(--co-mono);color:#fff;">' + esc(b.dueDate) + '</strong></div>' +
                    '</div>' +
                    (!b.isPaid
                      ? '<button type="button" class="co-btn co-btn--gold co-btn--sm" data-repay-id="' + esc(card.id) + '">Repay Bill (' + fmtInr(b.billAmount) + ')</button>'
                      : '<button type="button" class="co-btn co-btn--sm" data-reset-bill="' + esc(card.id) + '">Mark Unpaid (Test Warning)</button>') +
                  '</div>' +

                  '<div class="co-helpline-mini">' +
                    '<div><span style="display:block;font-size:9.5px;color:var(--co-gold-hi);font-family:var(--co-mono);">TOLL-FREE</span><strong style="font-family:var(--co-mono);color:#fff;">' + esc(hl.conciergeNumber) + '</strong></div>' +
                    '<a class="co-btn co-btn--sm" href="tel:' + esc(hl.conciergeNumber.replace(/\D/g, '')) + '">Call</a>' +
                  '</div>' +
                '</div>' +

                '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:1px solid rgba(255,255,255,.08);font-size:12px;">' +
                  '<span style="color:#6ee7b7;font-weight:700;">&#x2713; Protected</span>' +
                  '<button type="button" class="co-btn co-btn--sm" data-open-card="' + esc(card.id) + '">View Terms &rarr;</button>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +

        // Notification Preferences
        '<div class="co-panel" style="display:grid;gap:14px;">' +
          '<strong style="font-family:var(--display);font-size:16px;color:#fff;">Notification &amp; Devaluation Alert Centre</strong>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;">' +
            [
              { k: 'devaluations', l: 'Benefit Cuts & Devaluation Radar', d: 'Instant alerts when circulars slash reward ratios or cashback.' },
              { k: 'loungeThresholds', l: 'Lounge Spend Milestone Warnings', d: 'Reminders 15 days before quarter end if spend is below gate.' },
              { k: 'feeRevisions', l: 'Annual Fee & Surcharge Revisions', d: 'Alerts when new fees launch on rent, utilities, or education.' },
              { k: 'expiringOffers', l: 'Temporary Offers & Points Expiry', d: 'Warnings when points or vouchers are 30 days from expiry.' },
            ].map(p =>
              '<div style="padding:14px;border-radius:16px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.09);display:flex;justify-content:space-between;align-items:center;gap:12px;cursor:pointer;" data-pref-key="' + p.k + '">' +
                '<div><strong style="font-size:12.5px;color:#fff;display:block;">' + esc(p.l) + '</strong><small style="color:var(--co-mute);line-height:1.4;">' + esc(p.d) + '</small></div>' +
                '<button type="button" class="co-switch ' + (state.notifPrefs[p.k] ? 'is-on' : '') + '"><i></i></button>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    // Listeners
    document.getElementById('co-wallet-add-btn').addEventListener('click', openWalletAddModal);
    const settleAllBtn = document.getElementById('co-wallet-settle-all');
    if (settleAllBtn) {
      settleAllBtn.addEventListener('click', () => {
        ownedCards.forEach(c => {
          const b = state.billingMap[c.id] || getInitialBillingForCard(c.id);
          if (!b.isPaid && b.daysRemaining <= 3) {
            b.usedAmount = Math.max(0, b.usedAmount - b.billAmount);
            b.isPaid = true;
            state.billingMap[c.id] = b;
          }
        });
        saveJson(STORE_BILLING, state.billingMap);
        showToast('All urgent bills settled! Credit health protected.');
        renderWalletView();
      });
    }
    subviewRoot.querySelectorAll('[data-repay-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-repay-id');
        const b = state.billingMap[id] || getInitialBillingForCard(id);
        b.usedAmount = Math.max(0, b.usedAmount - b.billAmount);
        b.isPaid = true;
        state.billingMap[id] = b;
        saveJson(STORE_BILLING, state.billingMap);
        showToast('Statement settled for ' + getCardById(id).name);
        renderWalletView();
      });
    });
    subviewRoot.querySelectorAll('[data-reset-bill]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-reset-bill');
        const b = state.billingMap[id] || getInitialBillingForCard(id);
        b.isPaid = false;
        b.usedAmount += b.billAmount;
        state.billingMap[id] = b;
        saveJson(STORE_BILLING, state.billingMap);
        renderWalletView();
      });
    });
    subviewRoot.querySelectorAll('[data-edit-bill]').forEach(btn => {
      btn.addEventListener('click', () => openWalletEditModal(btn.getAttribute('data-edit-bill')));
    });
    subviewRoot.querySelectorAll('[data-remove-wallet]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleWalletCard(btn.getAttribute('data-remove-wallet'));
        renderWalletView();
      });
    });
    subviewRoot.querySelectorAll('[data-pref-key]').forEach(el => {
      el.addEventListener('click', () => {
        const k = el.getAttribute('data-pref-key');
        state.notifPrefs[k] = !state.notifPrefs[k];
        saveJson(STORE_PREFS, state.notifPrefs);
        renderWalletView();
      });
    });
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
  }

  // =========================================================================
  // 6. AIRPLANE MODE VIEW (TravelIntentScreen 1:1)
  // =========================================================================
  function renderTravelView() {
    const flightSavings = Math.round(state.travelFlightSpend * 0.333);
    const loungeValue = state.travelLoungeVisits * 1500;
    const totalUnlocked = flightSavings + loungeValue;

    const visibleCards = FLIGHT_PROFILES.filter(c => state.travelTab === 'all' || (c.tags || []).includes(state.travelTab));
    const dest = TRAVEL_DESTS[state.travelDestIndex] || TRAVEL_DESTS[0];

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker"><span class="co-live-dot"></span><span>AIRPLANE MODE · FLIGHT DISCOUNTS &amp; LUXURY LOUNGE RADAR</span></div>' +
            '<h1 class="co-h1">Best Cards for <span class="co-gold-txt">Flights &amp; Lounges</span></h1>' +
            '<p class="co-sub">Stop paying sticker price on airfares and avoid lounge rejection at terminal gates. Compare up to 33.3% flight returns and 0% forex cards.</p>' +
          '</div>' +
          '<span class="co-chip co-chip--gold" style="padding:10px 16px;font-size:12px;">&#x2728; Up to ' + fmtInr(totalUnlocked) + '/yr Value Unlocked</span>' +
        '</div>' +

        // Flight & Lounge Savings Simulator
        '<div class="co-panel co-panel--gold" style="display:grid;gap:18px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
            '<div><span class="co-chip co-chip--gold">SIMULATOR</span> <strong style="font-family:var(--display);font-size:17px;color:#fff;margin-left:8px;">Annual Flight &amp; Lounge Savings Potential</strong></div>' +
            '<div style="font-family:var(--display);font-size:24px;color:var(--co-gold-hi);font-weight:700;">' + fmtInr(totalUnlocked) + ' <small style="font-size:12px;color:var(--co-mute);">/ yr</small></div>' +
          '</div>' +

          '<div class="co-two-col">' +
            '<div>' +
              '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;"><span>Annual Flight Ticket Spends</span><strong style="color:var(--co-gold-hi);font-family:var(--co-mono);">' + fmtInr(state.travelFlightSpend) + '/yr</strong></div>' +
              '<input type="range" id="co-tr-flight" class="co-range" min="25000" max="500000" step="25000" value="' + state.travelFlightSpend + '">' +
            '</div>' +
            '<div>' +
              '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:6px;"><span>Airport Lounge Visits (Self + Family)</span><strong style="color:var(--co-gold-hi);font-family:var(--co-mono);">' + state.travelLoungeVisits + ' Visits/yr</strong></div>' +
              '<input type="range" id="co-tr-lounge" class="co-range" min="2" max="24" step="2" value="' + state.travelLoungeVisits + '">' +
            '</div>' +
          '</div>' +

          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;">' +
            '<div class="co-kpi-card co-kpi-card--gold"><span class="co-kpi-label">FLIGHT DISCOUNTS</span><div class="co-kpi-val co-kpi-val--gold">' + fmtInr(flightSavings) + '</div><div class="co-kpi-meta">Up to 33.3% SmartBuy return on flights</div></div>' +
            '<div class="co-kpi-card"><span class="co-kpi-label">LOUNGE BUFFET &amp; COMFORT</span><div class="co-kpi-val">' + fmtInr(loungeValue) + '</div><div class="co-kpi-meta">Valued at ₹1,500 per terminal buffet entry</div></div>' +
            '<div class="co-kpi-card co-kpi-card--gold"><span class="co-kpi-label">0% FOREX SAVINGS</span><div class="co-kpi-val co-kpi-val--gold">₹4,130 <small style="font-size:12px;color:var(--co-mute);">/ ₹1L</small></div><div class="co-kpi-meta">Avoiding 3.5% + 18% GST international markup</div></div>' +
          '</div>' +
        '</div>' +

        // Filter Tabs
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">' +
          '<h2 style="font-family:var(--display);font-size:19px;color:#fff;">Top Flight &amp; Airport Lounge Champions</h2>' +
          '<div class="co-filter-pills">' +
            [
              { id: 'all', l: 'All Champions (' + FLIGHT_PROFILES.length + ')' },
              { id: 'discount', l: '33% Flight Discounts' },
              { id: 'lounge', l: 'Unlimited Lounges' },
              { id: 'guest', l: 'Free Companion Guests' },
              { id: 'forex', l: '0% Forex' },
            ].map(t => '<button type="button" class="co-pill-tab ' + (state.travelTab === t.id ? 'is-active' : '') + '" data-tr-tab="' + t.id + '">' + esc(t.l) + '</button>').join('') +
          '</div>' +
        '</div>' +

        // Flight Cards Grid
        '<div class="co-cards-grid">' +
          visibleCards.map(c => {
            const cardObj = getCardById(c.id);
            return (
              '<article class="co-card-item">' +
                '<div style="display:grid;gap:12px;">' +
                  '<span class="co-chip co-chip--gold" style="width:fit-content;">' + esc(c.badge) + '</span>' +
                  '<div class="co-card-visual-stage" data-open-card="' + esc(c.id) + '">' +
                    '<img src="' + esc(cardObj.frontImage) + '" alt="' + esc(c.name) + '" loading="lazy">' +
                  '</div>' +
                  '<div>' +
                    '<span style="font-family:var(--co-mono);font-size:10.5px;color:var(--co-gold-hi);text-transform:uppercase;">' + esc(c.bank) + '</span>' +
                    '<h3 style="font-family:var(--display);font-size:15.5px;color:#fff;margin-top:2px;cursor:pointer;" data-open-card="' + esc(c.id) + '">' + esc(c.name) + '</h3>' +
                  '</div>' +
                  '<div style="padding:12px;border-radius:14px;background:rgba(246,223,140,.06);border:1px solid rgba(246,223,140,.22);font-size:12px;">' +
                    '<strong style="color:var(--co-gold-hi);display:block;font-family:var(--co-mono);">' + esc(c.flightDiscount) + '</strong>' +
                    '<p style="color:var(--co-mute);margin-top:4px;line-height:1.45;">' + esc(c.flightDiscountHighlight) + '</p>' +
                  '</div>' +
                  '<div class="co-spec-box">' +
                    '<div style="display:flex;justify-content:space-between;align-items:center;"><strong style="color:#fff;">Lounge Privilege</strong><span class="co-chip ' + (c.isUnconditionalLounge ? 'co-chip--emerald' : 'co-chip--amber') + '">' + (c.isUnconditionalLounge ? '0 SPEND BARRIER' : 'SPEND THRESHOLD') + '</span></div>' +
                    '<p style="color:#fff;font-weight:600;">' + esc(c.loungePrivilege) + '</p>' +
                    '<small style="color:var(--co-mute);">Condition: ' + esc(c.loungeCondition) + '</small>' +
                    '<small style="color:var(--co-mute);">Guests: ' + esc(c.guestAccess) + '</small>' +
                  '</div>' +
                '</div>' +
                '<button type="button" class="co-btn co-btn--gold" data-open-card="' + esc(c.id) + '">Select Card Specs &amp; Toll-Free &rarr;</button>' +
              '</article>'
            );
          }).join('') +
        '</div>' +

        // 4 Critical Industry Rules
        '<div class="co-panel" style="display:grid;gap:14px;">' +
          '<h3 style="font-family:var(--display);font-size:17px;color:#fff;">4 Critical Flight Booking &amp; Lounge Secrets</h3>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;font-size:12.5px;line-height:1.5;">' +
            '<div style="padding:14px;border-radius:16px;background:rgba(246,223,140,.06);border:1px solid rgba(246,223,140,.22);"><strong style="color:var(--co-gold-hi);display:block;margin-bottom:4px;">1. Always Book via SmartBuy for 33.3% Return</strong><span style="color:var(--co-mute);">Booking direct on Indigo earns 1–2%; booking via SmartBuy on Infinia or Diners Black unlocks 5X–10X rewards.</span></div>' +
            '<div style="padding:14px;border-radius:16px;background:rgba(244,63,94,.08);border:1px solid rgba(244,63,94,.3);"><strong style="color:#fda4af;display:block;margin-bottom:4px;">2. Never Swipe Priority Pass in Domestic Terminals</strong><span style="color:var(--co-mute);">Indian banks charge $32 + GST (~₹3,200) if Priority Pass is swiped at domestic terminals inside India! Always use the credit card or QR.</span></div>' +
            '<div style="padding:14px;border-radius:16px;background:rgba(246,223,140,.06);border:1px solid rgba(246,223,140,.22);"><strong style="color:var(--co-gold-hi);display:block;margin-bottom:4px;">3. Free Companion Access: Amex Plat &amp; Diners Black</strong><span style="color:var(--co-mute);">Most cards charge ₹1,500+ for companions; Amex Platinum includes 2 free guests and Diners Black covers add-on cardholders.</span></div>' +
            '<div style="padding:14px;border-radius:16px;background:rgba(246,223,140,.06);border:1px solid rgba(246,223,140,.22);"><strong style="color:var(--co-gold-hi);display:block;margin-bottom:4px;">4. Foreign Airline Currency Conversion Trap</strong><span style="color:var(--co-mute);">Foreign carrier websites often bill outside India, triggering 4.13% forex markup unless paid on a 0% forex card like Scapia or slice.</span></div>' +
          '</div>' +
        '</div>' +

        // Destination Guidelines
        '<div class="co-panel" style="display:grid;gap:14px;">' +
          '<h3 style="font-family:var(--display);font-size:17px;color:#fff;">Destination-Specific Flight &amp; Currency Guidelines</h3>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">' +
            TRAVEL_DESTS.map((d, idx) =>
              '<button type="button" class="co-btn ' + (state.travelDestIndex === idx ? 'co-btn--gold' : '') + '" data-dest-idx="' + idx + '" style="flex-direction:column;align-items:flex-start;gap:4px;">' +
                '<span style="font-family:var(--co-mono);font-size:10px;">' + esc(d.currency) + '</span>' +
                '<span>' + esc(d.destination.split('(')[0]) + '</span>' +
              '</button>'
            ).join('') +
          '</div>' +
          '<div style="display:grid;gap:8px;padding-top:4px;">' +
            dest.keyTips.map(tip =>
              '<div style="padding:12px 14px;border-radius:13px;background:rgba(255,255,255,.04);border:1px solid rgba(246,223,140,.2);font-size:12.5px;color:var(--co-bone);display:flex;gap:8px;">' +
                '<span style="color:var(--co-gold-hi);">&#x2713;</span><span>' + esc(tip) + '</span>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('co-tr-flight').addEventListener('input', e => { state.travelFlightSpend = Number(e.target.value); renderTravelView(); });
    document.getElementById('co-tr-lounge').addEventListener('input', e => { state.travelLoungeVisits = Number(e.target.value); renderTravelView(); });
    subviewRoot.querySelectorAll('[data-tr-tab]').forEach(btn => {
      btn.addEventListener('click', () => { state.travelTab = btn.getAttribute('data-tr-tab'); renderTravelView(); });
    });
    subviewRoot.querySelectorAll('[data-dest-idx]').forEach(btn => {
      btn.addEventListener('click', () => { state.travelDestIndex = Number(btn.getAttribute('data-dest-idx')); renderTravelView(); });
    });
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
  }

  // =========================================================================
  // 7. REWARD POINTS CALCULATOR (CalculatorScreen 1:1)
  // =========================================================================
  function calcYieldForCard(card, spends) {
    const totalMo = Object.values(spends).reduce((a, b) => a + b, 0);
    const totalAnn = totalMo * 12;
    const qtrSpend = Math.round(totalAnn / 4);
    let mp = 0, mr = 0;

    if (card.id === 'hdfc-regalia-gold') {
      mp = (spends.flightsHotels / 150) * 20 + (Math.max(0, totalMo - spends.flightsHotels - spends.fuel) / 150) * 4;
      mr = mp * 0.65;
    } else if (card.id === 'hdfc-infinia-metal') {
      mp = Math.min(10000, (spends.flightsHotels / 150) * 50) + (Math.max(0, totalMo - spends.flightsHotels - spends.fuel) / 150) * 5;
      mr = mp * 1.0;
    } else if (card.id === 'hdfc-diners-black') {
      mp = Math.min(7500, (spends.flightsHotels / 150) * 20) + (Math.max(0, totalMo - spends.flightsHotels - spends.fuel) / 150) * 5 + (totalMo >= 133333 ? 3333 : 0);
      mr = mp * 1.0;
    } else if (card.id === 'sbi-cashback') {
      mr = Math.min(2000, spends.onlineShopping * 0.05) + Math.min(2000, Math.max(0, totalMo - spends.onlineShopping - spends.fuel - spends.utilities) * 0.01);
      mp = mr;
    } else if (card.id === 'scapia-federal') {
      mp = spends.flightsHotels * 1.0 + Math.max(0, totalMo - spends.flightsHotels - spends.fuel) * 0.10;
      mr = mp * 0.20;
    } else if (card.id === 'slice-upi') {
      mr = (spends.onlineShopping + spends.dining + spends.grocery + spends.offline) * 0.025;
      mp = mr;
    } else if (card.id === 'axis-atlas') {
      const tMiles = (Math.min(200000, spends.flightsHotels) / 100) * 5;
      const gMiles = (Math.max(0, totalMo - Math.min(200000, spends.flightsHotels) - spends.fuel - spends.utilities) / 100) * 2;
      mp = tMiles + gMiles;
      mr = mp * 1.50;
    } else if (card.id === 'tata-neu-infinity') {
      mr = spends.onlineShopping * 0.05 + spends.grocery * 0.05 + spends.offline * 0.015;
      mp = mr;
    } else if (card.id === 'icici-amazon-pay') {
      mr = spends.onlineShopping * 0.05 + spends.flightsHotels * 0.05 + spends.utilities * 0.02 + spends.offline * 0.01;
      mp = mr;
    } else if (card.id === 'hsbc-live-plus') {
      const acc = spends.dining + spends.grocery + spends.utilities;
      mr = Math.min(1200, acc * 0.10) + Math.max(0, totalMo - acc - spends.fuel) * 0.015;
      mp = mr;
    } else if (card.id === 'swiggy-hdfc') {
      const sw = spends.dining + spends.grocery;
      mr = Math.min(1500, sw * 0.10) + Math.min(1500, spends.onlineShopping * 0.05) + Math.min(500, Math.max(0, totalMo - sw - spends.onlineShopping - spends.fuel - spends.utilities) * 0.01);
      mp = mr;
    } else if (card.id === 'idfc-first-wealth') {
      const elig = Math.max(0, totalMo - spends.fuel);
      mp = (Math.min(20000, elig) / 150) * 3 + (Math.max(0, elig - 20000) / 150) * 10;
      mr = mp * 0.25;
    } else {
      mr = Math.max(0, totalMo - spends.fuel) * 0.018;
      mp = mr;
    }

    const annualRupees = Math.round(mr * 12);
    const j = calculateSpendJudgment(card, totalAnn);
    const netAnnualProfit = annualRupees + j.feeSaved - j.netAnnualFee;
    const netReturnRate = totalAnn > 0 ? ((netAnnualProfit / totalAnn) * 100).toFixed(1) : '0.0';

    return {
      monthlyPoints: Math.round(mp),
      monthlyRupees: Math.round(mr),
      annualRupees,
      isWaived: j.isFeeWaived,
      waiverLimit: j.feeWaiverThreshold,
      isLoungeUnlocked: j.isLoungeUnlocked,
      netAnnualProfit,
      netReturnRate,
    };
  }

  function renderCalculatorView() {
    const card = getCardById(state.calcCardId);
    const totalMo = Object.values(state.calcSpends).reduce((a, b) => a + b, 0);
    const totalAnn = totalMo * 12;
    const qtrSpend = Math.round(totalAnn / 4);
    const curYield = calcYieldForCard(card, state.calcSpends);

    const ranked = CARDS.filter(c => c.status !== 'discontinued').map(c => ({
      card: c,
      yieldInfo: calcYieldForCard(c, state.calcSpends),
    })).sort((a, b) => b.yieldInfo.netAnnualProfit - a.yieldInfo.netAnnualProfit);

    const sliders = [
      { k: 'onlineShopping', l: 'Online Shopping (Amazon / Flipkart / Myntra)', min: 0, max: 100000, step: 2000 },
      { k: 'flightsHotels', l: 'Flights & Hotel Bookings', min: 0, max: 150000, step: 5000 },
      { k: 'dining', l: 'Dining & Food Delivery (Swiggy / Zomato)', min: 0, max: 50000, step: 1000 },
      { k: 'grocery', l: 'Grocery & Supermarkets (Blinkit / Zepto)', min: 0, max: 50000, step: 1000 },
      { k: 'fuel', l: 'Fuel & Petrol Pumps', min: 0, max: 25000, step: 1000 },
      { k: 'utilities', l: 'Utilities & Mobile Recharges', min: 0, max: 30000, step: 1000 },
      { k: 'offline', l: 'General Offline Store Swipes', min: 0, max: 100000, step: 2000 },
    ];

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div class="co-screen-head">' +
          '<div>' +
            '<div class="co-kicker"><span class="co-live-dot"></span><span>CREDIT CARD YIELD &amp; SPEND SIMULATOR</span></div>' +
            '<h1 class="co-h1">Reward Points &amp; <span class="co-gold-txt">Spend Judgment</span> Engine</h1>' +
            '<p class="co-sub">Adjust your estimated monthly category spends. Cardopt calculates exact points/cashback, tests fee waivers &amp; lounge gates, and ranks the best card.</p>' +
          '</div>' +
        '</div>' +

        '<div class="co-calc-col">' +
          '<div style="display:grid;gap:20px;">' +
            '<div class="co-panel" style="display:grid;gap:10px;">' +
              '<label style="font-family:var(--co-mono);font-size:11.5px;color:var(--co-gold-hi);text-transform:uppercase;">Choose Card to Inspect</label>' +
              '<select id="co-calc-select" class="co-select">' +
                CARDS.map(c => '<option value="' + esc(c.id) + '" ' + (c.id === card.id ? 'selected' : '') + '>' + esc(c.name) + ' (' + esc(c.bank) + ') — ' + (c.isLifetimeFree ? 'LTF' : fmtInr(c.annualFee) + '/yr') + '</option>').join('') +
              '</select>' +
            '</div>' +

            '<div class="co-panel" style="display:grid;gap:16px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,.08);padding-bottom:12px;">' +
                '<strong style="font-family:var(--co-mono);font-size:13px;color:var(--co-gold-hi);text-transform:uppercase;">Monthly Category Spends</strong>' +
                '<div style="text-align:right;font-family:var(--co-mono);"><strong style="font-size:16px;color:#fff;">' + fmtInr(totalMo) + '/mo</strong><small style="display:block;color:var(--co-mute);">' + fmtInr(totalAnn) + '/yr</small></div>' +
              '</div>' +
              sliders.map(s =>
                '<div style="display:grid;gap:6px;">' +
                  '<div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>' + esc(s.l) + '</span><strong style="font-family:var(--co-mono);color:var(--co-gold-hi);">' + fmtInr(state.calcSpends[s.k]) + '</strong></div>' +
                  '<input type="range" class="co-range" data-calc-cat="' + s.k + '" min="' + s.min + '" max="' + s.max + '" step="' + s.step + '" value="' + state.calcSpends[s.k] + '">' +
                '</div>'
              ).join('') +
            '</div>' +
          '</div>' +

          // Right Result Card
          '<div class="co-panel co-panel--gold" style="display:grid;gap:18px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">' +
              '<div><span style="font-family:var(--co-mono);font-size:11px;color:var(--co-gold-hi);text-transform:uppercase;">' + esc(card.bank) + '</span><h2 style="font-family:var(--display);font-size:20px;color:#fff;margin-top:2px;">' + esc(card.name) + '</h2></div>' +
              '<span class="co-chip co-chip--gold" style="font-size:12px;">' + curYield.netReturnRate + '% Net Return</span>' +
            '</div>' +

            '<div style="padding:18px;border-radius:16px;background:rgba(246,223,140,.08);border:1px solid rgba(246,223,140,.28);">' +
              '<span style="font-size:11.5px;color:var(--co-mute);display:block;">Net Annual Profit</span>' +
              '<div style="font-family:var(--display);font-size:32px;color:var(--co-gold-hi);font-weight:700;margin-top:4px;">' + fmtInr(curYield.netAnnualProfit) + '</div>' +
              '<small style="color:var(--co-mute);">' + fmtInr(curYield.monthlyRupees) + '/mo statement value</small>' +
              '<div style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(246,223,140,.2);display:flex;justify-content:space-between;font-size:12.5px;">' +
                '<span>Monthly Points Yield</span><strong style="font-family:var(--co-mono);color:#fff;">' + curYield.monthlyPoints.toLocaleString('en-IN') + ' Points</strong>' +
              '</div>' +
            '</div>' +

            '<div class="co-spec-box">' +
              '<div class="co-spec-row"><span>Fee Waiver Judgment</span><strong style="color:' + (curYield.isWaived ? '#6ee7b7' : '#fcd34d') + ';">' + (card.isLifetimeFree ? 'Unconditional LTF' : (curYield.isWaived ? 'Fee 100% Waived' : 'Need ₹' + ((curYield.waiverLimit - totalAnn) / 100000).toFixed(1) + 'L more')) + '</strong></div>' +
              '<div class="co-spec-row"><span>Quarterly Lounge Spend</span><strong style="color:' + (curYield.isLoungeUnlocked ? '#6ee7b7' : '#fcd34d') + ';">' + (curYield.isLoungeUnlocked ? '✓ Qualifies (' + Math.round(qtrSpend / 1000) + 'k/qtr)' : 'Below Threshold') + '</strong></div>' +
            '</div>' +

            '<button type="button" class="co-btn co-btn--gold" data-open-card="' + esc(card.id) + '">Explore Complete Specs &amp; Helplines &rarr;</button>' +
          '</div>' +
        '</div>' +

        // Top 6 Leaderboard
        '<div class="co-panel co-sc-reveal" style="display:grid;gap:16px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
            '<div><h3 style="font-family:var(--display);font-size:18px;color:#fff;">Which Card Wins At Your Spend? (Leaderboard)</h3><p style="font-size:12.5px;color:var(--co-mute);margin-top:2px;">Mathematical ranking evaluated at ' + fmtInr(totalMo) + '/mo (' + fmtInr(totalAnn) + '/yr)</p></div>' +
            '<span class="co-chip co-chip--gold">Top 6 Evaluated Matches</span>' +
          '</div>' +
          '<div class="co-cards-grid">' +
            ranked.slice(0, 6).map((item, idx) =>
              '<article class="co-card-item" style="' + (idx === 0 ? 'border-color:rgba(246,223,140,.58);' : '') + 'cursor:pointer;" data-open-card="' + esc(item.card.id) + '">' +
                '<div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">' +
                    '<span class="co-chip ' + (idx === 0 ? 'co-chip--gold' : '') + '">' + (idx === 0 ? '#1 TOP SPEND MATCH' : '#' + (idx + 1) + ' ALTERNATIVE') + '</span>' +
                    '<strong style="font-family:var(--co-mono);color:#6ee7b7;font-size:12px;">' + item.yieldInfo.netReturnRate + '% Return</strong>' +
                  '</div>' +
                  '<span style="font-family:var(--co-mono);font-size:10px;color:var(--co-gold-hi);">' + esc(item.card.bank) + '</span>' +
                  '<h4 style="font-family:var(--display);font-size:15px;color:#fff;margin-top:3px;">' + esc(item.card.name) + '</h4>' +
                '</div>' +
                '<div class="co-spec-box">' +
                  '<div class="co-spec-row"><span>Net Annual Profit</span><strong style="color:var(--co-gold-hi);">+' + fmtInr(item.yieldInfo.netAnnualProfit) + '/yr</strong></div>' +
                  '<div class="co-spec-row"><span>Fee Status</span><strong>' + (item.yieldInfo.isWaived ? '✓ Fee Waived' : fmtInr(item.card.annualFee) + ' fee') + '</strong></div>' +
                '</div>' +
              '</article>'
            ).join('') +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('co-calc-select').addEventListener('change', e => { state.calcCardId = e.target.value; renderCalculatorView(); });
    subviewRoot.querySelectorAll('[data-calc-cat]').forEach(inp => {
      inp.addEventListener('input', e => { state.calcSpends[inp.getAttribute('data-calc-cat')] = Number(e.target.value); renderCalculatorView(); });
    });
    subviewRoot.querySelectorAll('[data-open-card]').forEach(el => {
      el.addEventListener('click', () => navigateTo('card-details', { cardId: el.getAttribute('data-open-card') }));
    });
    setupScrollReveal();
  }

  // =========================================================================
  // 8. DEDICATED CARD DETAILS SCREEN (CardDetailsScreen 1:1)
  // =========================================================================
  function renderCardDetailsView() {
    const card = getCardById(state.selectedCardId);
    const hl = card.helpline || getHelpline(card.bank);
    const inCompare = state.compareIds.includes(card.id);
    const inWallet = state.walletIds.includes(card.id);

    const tabs = [
      { id: 'overview', label: 'Perks & Fees' },
      { id: 'changes', label: 'Change History (' + (card.changeHistory ? card.changeHistory.length : 0) + ')' },
      { id: 'lounge', label: 'Airport Lounge Rules' },
      { id: 'exclusions', label: 'Merchant Exclusions (0%)' },
      { id: 'eligibility', label: 'Eligibility & Salary' },
    ];

    let tabBody = '';
    if (state.detailTab === 'overview') {
      tabBody =
        '<div class="co-two-col">' +
          '<div class="co-panel" style="display:grid;gap:12px;">' +
            '<h3 style="font-family:var(--display);font-size:16px;color:var(--co-gold-hi);">Joining &amp; Annual Fee Structure</h3>' +
            '<div class="co-spec-box">' +
              '<div class="co-spec-row"><span>Joining Fee</span><strong>' + (card.isLifetimeFree ? '₹0 (Lifetime Free)' : fmtInr(card.joiningFee) + ' + 18% GST') + '</strong></div>' +
              '<div class="co-spec-row"><span>Annual Fee</span><strong>' + (card.isLifetimeFree ? '₹0 (Lifetime Free)' : fmtInr(card.annualFee) + ' + 18% GST') + '</strong></div>' +
              (card.gstApplicability ? '<div class="co-spec-row"><span>GST Breakdown</span><strong>' + esc(card.gstApplicability) + '</strong></div>' : '') +
            '</div>' +
            '<div style="font-size:12.5px;display:grid;gap:10px;">' +
              '<div><small style="color:var(--co-mute);display:block;">Annual Fee Waiver Target</small><strong style="color:var(--co-gold-hi);">' + esc(card.annualFeeWaiverCondition) + '</strong></div>' +
              (card.welcomeBenefit ? '<div><small style="color:var(--co-mute);display:block;">Welcome Benefit</small><span style="color:var(--co-bone);">' + esc(card.welcomeBenefit) + '</span></div>' : '') +
              (card.renewalBenefit ? '<div><small style="color:var(--co-mute);display:block;">Renewal Benefit</small><span style="color:var(--co-bone);">' + esc(card.renewalBenefit) + '</span></div>' : '') +
              '<div><small style="color:var(--co-mute);display:block;">Fuel Surcharge Waiver</small><span style="color:var(--co-bone);">' + esc(card.fuelSurchargeWaiver) + '</span></div>' +
            '</div>' +
          '</div>' +

          '<div class="co-panel" style="display:grid;gap:12px;">' +
            '<h3 style="font-family:var(--display);font-size:16px;color:var(--co-gold-hi);">Reward Points &amp; Cashback Yield</h3>' +
            '<div style="font-size:12.5px;display:grid;gap:10px;">' +
              '<div style="padding:12px;border-radius:13px;background:rgba(246,223,140,.06);border:1px solid rgba(246,223,140,.22);"><small style="color:var(--co-mute);display:block;margin-bottom:4px;">Cashback &amp; Earn Rate</small><strong>' + esc(card.cashbackRate) + '</strong></div>' +
              '<div style="padding:12px;border-radius:13px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);"><small style="color:var(--co-mute);display:block;margin-bottom:4px;">Valuation &amp; Conversion</small><strong style="font-family:var(--co-mono);">' + esc(card.rewardPointValue) + '</strong></div>' +
              (card.rewardConversionDetails ? '<div><small style="color:var(--co-mute);display:block;">Airmiles &amp; Partner Ratios</small><span style="color:var(--co-bone);">' + esc(card.rewardConversionDetails) + '</span></div>' : '') +
              (card.milestoneBenefits ? '<div><small style="color:var(--co-mute);display:block;">Milestones &amp; Bonuses</small><span style="color:var(--co-bone);">' + esc(card.milestoneBenefits) + '</span></div>' : '') +
              '<div><small style="color:var(--co-mute);display:block;">Monthly Caps &amp; Limits</small><span style="color:var(--co-bone);">' + esc(card.cappingDetails) + '</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="co-panel" style="display:grid;gap:12px;">' +
          '<strong style="font-family:var(--co-mono);font-size:12px;color:var(--co-gold-hi);text-transform:uppercase;">Who Should Apply For This Card?</strong>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
            (card.suitableFor || []).map(p => '<span class="co-chip">&#x2713; ' + esc(p) + '</span>').join('') +
          '</div>' +
        '</div>';
    } else if (state.detailTab === 'changes') {
      tabBody = (card.changeHistory && card.changeHistory.length)
        ? '<div class="co-circular-list">' + card.changeHistory.map(ch =>
            '<div class="co-circular-card">' +
              '<div class="co-circular-head">' +
                '<div><span class="co-chip co-chip--gold" style="margin-bottom:6px;">' + esc((ch.type || 'update').replace('_', ' ').toUpperCase()) + '</span><h4 style="font-family:var(--display);font-size:16px;color:#fff;">' + esc(ch.title) + '</h4></div>' +
                '<div class="co-circular-dates"><span>Effective: <strong style="color:var(--co-gold-hi);">' + esc(ch.date) + '</strong></span></div>' +
              '</div>' +
              '<p style="font-size:13px;color:var(--co-mute);line-height:1.5;">' + esc(ch.summary) + '</p>' +
              '<div class="co-diff-grid">' +
                '<div class="co-diff-box co-diff-box--old"><span class="co-diff-lbl">Previous Term</span><div class="co-diff-val">' + esc(ch.oldValue) + '</div></div>' +
                '<div class="co-diff-box co-diff-box--new"><span class="co-diff-lbl">New Enforced Term</span><div class="co-diff-val">' + esc(ch.newValue) + '</div></div>' +
              '</div>' +
              '<div class="co-circular-foot"><span>Source: ' + esc(ch.officialRef) + '</span><span class="co-chip co-chip--emerald">Enforced</span></div>' +
            '</div>'
          ).join('') + '</div>'
        : '<div class="co-panel" style="text-align:center;">No devaluations recorded for this card. Terms are stable.</div>';
    } else if (state.detailTab === 'lounge') {
      tabBody =
        '<div class="co-panel" style="display:grid;gap:16px;">' +
          '<div class="co-kpi-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));">' +
            '<div class="co-kpi-card"><span class="co-kpi-label">DOMESTIC LOUNGE</span><div class="co-kpi-val co-kpi-val--gold">' + esc(card.domesticLoungesPerQuarter) + ' / qtr</div><div class="co-kpi-meta">Network: ' + esc(card.loungeNetwork) + '</div></div>' +
            '<div class="co-kpi-card"><span class="co-kpi-label">INTERNATIONAL LOUNGE</span><div class="co-kpi-val">' + esc(card.internationalLoungesPerYear) + ' / yr</div><div class="co-kpi-meta">Via Priority Pass / Partner</div></div>' +
            '<div class="co-kpi-card"><span class="co-kpi-label">OVERSEAS FOREX FEE</span><div class="co-kpi-val">' + (card.forexMarkup === 0 ? '0% Markup' : card.forexMarkup + '%') + '</div><div class="co-kpi-meta">+ 18% standard GST</div></div>' +
          '</div>' +
          (card.loungeGuestAccess ? '<div style="padding:14px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);font-size:13px;"><strong style="color:var(--co-gold-hi);">Guest Policy:</strong> ' + esc(card.loungeGuestAccess) + '</div>' : '') +
          '<div class="co-panel co-panel--gold"><strong style="font-family:var(--co-mono);font-size:12px;color:var(--co-gold-hi);display:block;margin-bottom:6px;">MANDATORY SPEND CONDITION</strong><p style="font-size:13.5px;color:#fff;line-height:1.55;">' + esc(card.loungeSpendCondition) + '</p></div>' +
        '</div>';
    } else if (state.detailTab === 'exclusions') {
      tabBody =
        '<div class="co-panel" style="display:grid;gap:12px;">' +
          '<h3 style="font-family:var(--display);font-size:16px;color:#fff;">Merchant Exclusions &amp; Zero-Reward Categories</h3>' +
          (card.merchantExclusions || []).map(ex =>
            '<div style="padding:14px;border-radius:14px;background:rgba(244,63,94,.07);border:1px solid rgba(244,63,94,.28);display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:13px;">' +
              '<span>' + esc(ex) + '</span><span class="co-chip co-chip--ruby">0% Rewards</span>' +
            '</div>'
          ).join('') +
        '</div>';
    } else {
      tabBody =
        '<div class="co-panel" style="display:grid;gap:16px;">' +
          '<div class="co-two-col">' +
            '<div class="co-kpi-card co-kpi-card--gold"><span class="co-kpi-label">MINIMUM MONTHLY SALARY</span><div class="co-kpi-val co-kpi-val--gold">' + fmtInr(card.minSalaryMonthly) + ' / mo</div><div class="co-kpi-meta">Net salaried credit in bank account</div></div>' +
            '<div class="co-kpi-card"><span class="co-kpi-label">RECOMMENDED CIBIL SCORE</span><div class="co-kpi-val" style="color:#6ee7b7;">' + card.minCibilScore + '+</div><div class="co-kpi-meta">Clean repayment history over 24 months</div></div>' +
          '</div>' +
        '</div>';
    }

    subviewRoot.innerHTML =
      '<div class="co-view-container co-fade-in">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;">' +
          '<button type="button" class="co-btn" id="co-det-back">&larr; Back to All Cards</button>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
            '<button type="button" class="co-btn ' + (inCompare ? 'co-btn--active' : '') + '" id="co-det-compare">' + (inCompare ? 'Open in Compare Arena' : '+ Compare Card') + '</button>' +
            '<button type="button" class="co-btn ' + (inWallet ? 'co-btn--gold' : 'co-btn--gold') + '" id="co-det-wallet">' + (inWallet ? '&#x2713; In My Wallet' : 'I Own This Card') + '</button>' +
          '</div>' +
        '</div>' +

        // Direct Bank Helpline & IVR Bypass Panel
        '<div class="co-panel co-panel--gold" style="display:grid;gap:16px;">' +
          '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.08);">' +
            '<div><strong style="font-family:var(--display);font-size:17px;color:#fff;">' + esc(card.bank) + ' Official Customer Helpline &amp; Concierge</strong> <span class="co-chip co-chip--gold" style="margin-left:8px;">VERIFIED DIRECT DESK</span></div>' +
            '<span class="co-chip co-chip--emerald">24x7 Available</span>' +
          '</div>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;">' +
            '<div class="co-helpline-mini" style="padding:14px;">' +
              '<div><span style="display:block;font-size:10px;color:var(--co-gold-hi);font-family:var(--co-mono);">OFFICIAL TOLL-FREE</span><strong style="font-family:var(--co-mono);font-size:16px;color:#fff;">' + esc(hl.conciergeNumber) + '</strong></div>' +
              '<div style="display:flex;gap:6px;"><button type="button" class="co-btn co-btn--sm" data-copy-txt="' + esc(hl.conciergeNumber) + '">Copy</button><a class="co-btn co-btn--gold co-btn--sm" href="tel:' + esc(hl.conciergeNumber.replace(/\D/g, '')) + '">Call</a></div>' +
            '</div>' +
            '<div class="co-helpline-mini" style="padding:14px;">' +
              '<div><span style="display:block;font-size:10px;color:var(--co-gold-hi);font-family:var(--co-mono);">GENERAL SUPPORT</span><strong style="font-family:var(--co-mono);font-size:14px;color:#fff;">' + esc(hl.generalSupport) + '</strong></div>' +
              '<button type="button" class="co-btn co-btn--sm" data-copy-txt="' + esc(hl.generalSupport) + '">Copy</button>' +
            '</div>' +
            '<div class="co-helpline-mini" style="padding:14px;">' +
              '<div><span style="display:block;font-size:10px;color:var(--co-gold-hi);font-family:var(--co-mono);">WHATSAPP / PORTAL</span><strong style="font-family:var(--co-mono);font-size:12px;color:#fff;">' + esc(hl.whatsappSupport || 'Web Care Portal') + '</strong></div>' +
              '<a class="co-btn co-btn--sm" href="' + esc(hl.portalUrl) + '" target="_blank" rel="noreferrer">Portal &#x2197;</a>' +
            '</div>' +
          '</div>' +
          '<div style="padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.04);font-size:12.5px;color:var(--co-bone);">' +
            '<strong style="color:var(--co-gold-hi);">&#x26A1; IVR Bypass Instruction:</strong> Dial <strong style="font-family:var(--co-mono);">' + esc(hl.conciergeNumber) + '</strong> and press <strong>9</strong> immediately after the welcome greeting to reach a human specialist.' +
          '</div>' +
        '</div>' +

        // Spotlight 3D Card Banner
        '<div class="co-spotlight">' +
          render3DCardHtml(card, 'det-' + card.id) +
          '<div style="display:grid;gap:14px;">' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
              '<span class="co-chip co-chip--gold">' + esc(card.bank) + '</span>' +
              '<span class="co-chip">' + esc(card.tier) + ' Tier</span>' +
              (card.isLifetimeFree ? '<span class="co-chip co-chip--emerald">100% LIFETIME FREE</span>' : '<span class="co-chip">Annual Fee: ' + fmtInr(card.annualFee) + '</span>') +
              '<span class="co-chip">&#x2713; Verified: ' + esc(card.lastVerifiedDate) + '</span>' +
            '</div>' +
            '<h1 class="co-h1" style="font-size:clamp(24px,2.8vw,36px);">' + esc(card.name) + '</h1>' +
            '<p style="font-size:14px;color:var(--co-mute);line-height:1.55;">' + esc(card.headlineBenefit) + '</p>' +
            '<div class="co-kpi-grid">' +
              '<div class="co-kpi-card"><span class="co-kpi-label">DOMESTIC LOUNGE</span><div class="co-kpi-val" style="font-size:18px;">' + esc(card.domesticLoungesPerQuarter) + ' / qtr</div></div>' +
              '<div class="co-kpi-card"><span class="co-kpi-label">FOREX MARKUP</span><div class="co-kpi-val" style="font-size:18px;color:' + (card.forexMarkup === 0 ? '#6ee7b7' : '#fff') + ';">' + (card.forexMarkup === 0 ? '0.0% Zero' : card.forexMarkup + '%') + '</div></div>' +
              '<div class="co-kpi-card"><span class="co-kpi-label">POINT VALUE</span><div class="co-kpi-val" style="font-size:16px;">' + esc(card.rewardPointValue.split(' ')[0] + ' ' + (card.rewardPointValue.split(' ')[1] || '')) + '</div></div>' +
              '<div class="co-kpi-card"><span class="co-kpi-label">MIN SALARY</span><div class="co-kpi-val" style="font-size:18px;">₹' + Math.round(card.minSalaryMonthly / 1000) + 'k/mo</div></div>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:14px;font-size:12.5px;padding-top:6px;">' +
              (card.mitcUrl ? '<a href="' + esc(card.mitcUrl) + '" target="_blank" rel="noreferrer" style="color:var(--co-mute);text-decoration:underline;">Bank MITC &#x2197;</a>' : '') +
              '<a href="' + esc(card.officialCircularUrl) + '" target="_blank" rel="noreferrer" style="color:var(--co-gold-hi);font-weight:700;text-decoration:underline;">View Official Bank Circular &#x2197;</a>' +
            '</div>' +
          '</div>' +
        '</div>' +

        // Tabs
        '<div class="co-tabs-row">' +
          tabs.map(t => '<button type="button" class="co-tab-btn ' + (state.detailTab === t.id ? 'is-active' : '') + '" data-det-tab="' + t.id + '">' + esc(t.label) + '</button>').join('') +
        '</div>' +
        '<div>' + tabBody + '</div>' +
      '</div>';

    wire3DCards(subviewRoot);
    document.getElementById('co-det-back').addEventListener('click', () => navigateTo(state.previousListView || 'explorer'));
    document.getElementById('co-det-compare').addEventListener('click', () => addCompareCard(card.id));
    document.getElementById('co-det-wallet').addEventListener('click', () => { toggleWalletCard(card.id); renderCardDetailsView(); });
    subviewRoot.querySelectorAll('[data-det-tab]').forEach(btn => {
      btn.addEventListener('click', () => { state.detailTab = btn.getAttribute('data-det-tab'); renderCardDetailsView(); });
    });
    subviewRoot.querySelectorAll('[data-copy-txt]').forEach(btn => {
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy-txt')));
    });
  }

  // ---- View Dispatcher ----
  function renderCurrentSubview() {
    switch (state.view) {
      case 'devaluations': return renderDevaluationsView();
      case 'explorer': return renderExplorerView();
      case 'compare': return renderCompareView();
      case 'tailor': return renderTailorView();
      case 'wallet': return renderWalletView();
      case 'travel-intent': return renderTravelView();
      case 'calculator': return renderCalculatorView();
      case 'card-details': return renderCardDetailsView();
      default: return renderExplorerView();
    }
  }

  // =========================================================================
  // 9. LOCAL AI ENGINE & FLOATING DOCK (cardwatchAI.ts + FloatingAIDock 1:1)
  // =========================================================================
  function answerLocalAI(rawQuery) {
    const q = (rawQuery || '').trim();
    const low = q.toLowerCase();

    const aliases = {
      'hdfc-infinia-metal': ['infinia'],
      'hdfc-diners-black': ['diners black', 'dcb'],
      'hdfc-regalia-gold': ['regalia'],
      'amex-platinum': ['amex plat', 'platinum charge', 'centurion', 'american express'],
      'amex-plat-travel': ['plat travel', 'platinum travel'],
      'sbi-cashback': ['sbi cashback'],
      'scapia-federal': ['scapia'],
      'axis-atlas': ['atlas'],
      'axis-magnus': ['magnus'],
      'icici-amazon-pay': ['amazon pay', 'apay'],
      'tata-neu-infinity': ['tata neu'],
      'indusind-tiger': ['tiger', 'indusind'],
      'slice-upi': ['slice', 'super slicer', 'monies'],
      'hsbc-live-plus': ['hsbc', 'live+'],
      'swiggy-hdfc': ['swiggy hdfc'],
      'idfc-first-wealth': ['idfc wealth'],
      'flipkart-axis': ['flipkart axis'],
    };

    const matched = [];
    CARDS.forEach(c => {
      const als = aliases[c.id] || [];
      if (low.includes(c.name.toLowerCase()) || als.some(a => low.includes(a))) {
        if (!matched.some(m => m.id === c.id)) matched.push(c);
      }
    });

    const amtMatch = q.match(/(\d+(?:\.\d+)?)\s*k\b/i)
      ? Math.round(parseFloat(q.match(/(\d+(?:\.\d+)?)\s*k\b/i)[1]) * 1000)
      : (q.match(/(\d{1,3}(?:,\d{3})+|\d+)/) ? parseInt(q.match(/(\d{1,3}(?:,\d{3})+|\d+)/)[1].replace(/,/g, ''), 10) : null);

    if (matched.length >= 2 || low.includes(' vs ') || low.includes('compare')) {
      const c1 = matched[0] || getCardById('amex-platinum');
      const c2 = matched[1] || getCardById('hdfc-diners-black');
      const ai = computeCompareAI(c1, c2);
      return '<h3>' + esc(c1.name) + ' vs ' + esc(c2.name) + '</h3>' +
        '<ul>' +
          '<li><strong>' + esc(c1.name) + ':</strong> ' + (c1.isLifetimeFree ? '₹0 LTF' : fmtInr(c1.annualFee) + '/yr') + ' · ' + c1.forexMarkup + '% forex · ' + esc(c1.domesticLoungesPerQuarter) + ' domestic lounges/qtr</li>' +
          '<li><strong>' + esc(c2.name) + ':</strong> ' + (c2.isLifetimeFree ? '₹0 LTF' : fmtInr(c2.annualFee) + '/yr') + ' · ' + c2.forexMarkup + '% forex · ' + esc(c2.domesticLoungesPerQuarter) + ' domestic lounges/qtr</li>' +
        '</ul>' +
        '<p><strong>Verdict:</strong> ' + esc(ai.verdictHeadline) + '</p>';
    }

    if (amtMatch && matched.length >= 1) {
      const c = matched[0];
      if (c.id === 'scapia-federal') {
        const coins = Math.round(amtMatch * 0.10);
        const val = Math.round(coins * 0.20);
        return '<h3>' + esc(c.name) + ' — Spend Return</h3>' +
          '<p>On spending <strong>' + fmtInr(amtMatch) + '</strong> with Scapia Federal, you earn <strong>' + coins.toLocaleString('en-IN') + ' Scapia Coins</strong> (worth ' + fmtInr(val) + ' at 5 Coins = ₹1), or <strong>' + (coins * 2).toLocaleString('en-IN') + ' Coins</strong> (worth ' + fmtInr(val * 2) + ') on travel bookings in the Scapia app.</p>';
      }
      const y = calcYieldForCard(c, { onlineShopping: amtMatch, flightsHotels: 0, dining: 0, grocery: 0, fuel: 0, utilities: 0, offline: 0 });
      return '<h3>' + esc(c.name) + ' — Spend Return</h3>' +
        '<p>On spending <strong>' + fmtInr(amtMatch) + '</strong> with ' + esc(c.name) + ' (' + esc(c.cashbackRate) + '), estimated value back is approx <strong>' + fmtInr(y.monthlyRupees) + '</strong> (' + y.monthlyPoints.toLocaleString('en-IN') + ' pts/units).</p>';
    }

    if (matched.length === 1) {
      const c = matched[0];
      return '<h3>' + esc(c.name) + '</h3>' +
        '<ul>' +
          '<li><strong>Annual Fee:</strong> ' + (c.isLifetimeFree ? '₹0 (Lifetime Free)' : fmtInr(c.annualFee) + ' · ' + esc(c.annualFeeWaiverCondition)) + '</li>' +
          '<li><strong>Rewards:</strong> ' + esc(c.cashbackRate) + '</li>' +
          '<li><strong>Forex Markup:</strong> ' + c.forexMarkup + '%</li>' +
          '<li><strong>Lounge Rules:</strong> ' + esc(c.loungeSpendCondition) + '</li>' +
        '</ul>';
    }

    if (low.includes('forex') || low.includes('dubai') || low.includes('international')) {
      return '<h3>Best 0% Forex Credit Cards in India</h3>' +
        '<ul>' +
          '<li><strong>Scapia Federal:</strong> 0% forex markup, ₹0 LTF, unlimited domestic lounges on ₹20k spend.</li>' +
          '<li><strong>slice UPI Credit Card:</strong> 0% forex markup, ₹0 LTF, up to 3% Monies cashback + 3-month split.</li>' +
          '<li><strong>RBL World Safari:</strong> 0% forex markup across international spends.</li>' +
        '</ul>';
    }

    if (low.includes('lounge') || low.includes('deval') || low.includes('regalia')) {
      return '<h3>Airport Lounge &amp; Devaluation Update</h3>' +
        '<p>Major banks (HDFC, ICICI, Axis) now enforce quarterly spend thresholds (₹50,000–₹75,000/qtr). HDFC Regalia Gold offers 3 domestic lounge visits/qtr unlocked on ₹60,000 preceding-quarter spend.</p>';
    }

    return '<p>Ask about any of the <strong>49 cards</strong> — e.g. <em>"How much cashback on ₹10,000 Scapia?"</em>, <em>"Which card has 0% forex?"</em>, or <em>"Compare Amex Platinum vs HDFC Diners Black"</em>.</p>';
  }

  function renderDock() {
    if (!dockRoot) return;
    const prompts = [
      '₹10,000 on Scapia',
      'Best 0% forex card?',
      'Regalia lounge rule',
      'Amex Plat vs Diners Black',
    ];

    dockRoot.innerHTML =
      '<div class="co-dock-stack">' +
        '<button type="button" class="co-dock-compare" id="co-dock-cmp-btn" title="Open Side-by-Side Compare Arena">' +
          '<span>&#x21C6; Compare</span>' +
          '<span class="co-dock-compare-cnt">' + state.compareIds.length + '</span>' +
        '</button>' +
        '<button type="button" class="co-dock-card-launcher" id="co-dock-ai-btn" title="Open Cardopt AI Advisor">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<span class="co-emv-chip"></span>' +
            '<span style="font-family:var(--co-mono);font-size:9px;color:var(--co-gold-hi);font-weight:800;">&#x2728; AI</span>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--co-mono);font-size:8px;color:var(--co-gold-hi);letter-spacing:.08em;">' +
            '<span>CARDOPT</span><span class="co-live-dot" style="width:6px;height:6px;"></span>' +
          '</div>' +
          '<div style="display:flex;justify-content:space-between;font-family:var(--co-mono);font-size:7px;color:var(--co-mute);">' +
            '<span>•••• 2026</span><span style="color:var(--co-gold-hi);">PRO</span>' +
          '</div>' +
        '</button>' +
      '</div>' +
      (state.aiOpen
        ? '<div class="co-ai-drawer" role="dialog" aria-label="Cardopt AI Advisor">' +
            '<div class="co-ai-head">' +
              '<div style="display:flex;align-items:center;gap:10px;">' +
                '<span class="co-emv-chip" style="width:28px;height:20px;"></span>' +
                '<div><strong style="font-family:var(--display);font-size:12.5px;color:#fff;display:block;">CARDOPT AI <span class="co-chip co-chip--gold" style="font-size:9px;padding:1px 6px;">PRO RADAR</span></strong><small style="font-family:var(--co-mono);font-size:10px;color:var(--co-gold-hi);">•••• 7997 · Unbiased Credit Advisor</small></div>' +
              '</div>' +
              '<button type="button" class="co-btn co-btn--sm" id="co-ai-close">&#x2715;</button>' +
            '</div>' +
            '<div style="padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.08);display:flex;gap:6px;overflow-x:auto;">' +
              prompts.map(p => '<button type="button" class="co-pill-tab" data-ai-prompt="' + esc(p) + '" style="font-size:11px;padding:4px 10px;">' + esc(p) + '</button>').join('') +
            '</div>' +
            '<div class="co-ai-msgs" id="co-ai-msgs">' +
              state.aiMessages.map(m =>
                '<div class="co-ai-bubble ' + (m.sender === 'user' ? 'co-ai-bubble--user' : 'co-ai-bubble--ai') + '">' +
                  (m.sender === 'user' ? esc(m.text) : m.text) +
                '</div>'
              ).join('') +
            '</div>' +
            '<form id="co-ai-form" style="padding:10px;border-top:1px solid rgba(246,223,140,.2);display:flex;gap:8px;background:rgba(7,8,10,.95);">' +
              '<input type="text" id="co-ai-input" class="co-input" placeholder="Ask about any card, forex, points...">' +
              '<button type="submit" class="co-btn co-btn--gold">Send</button>' +
            '</form>' +
          '</div>'
        : '');

    document.getElementById('co-dock-cmp-btn').addEventListener('click', () => navigateTo('compare'));
    document.getElementById('co-dock-ai-btn').addEventListener('click', () => {
      state.aiOpen = !state.aiOpen;
      renderDock();
    });
    if (state.aiOpen) {
      document.getElementById('co-ai-close').addEventListener('click', () => { state.aiOpen = false; renderDock(); });
      dockRoot.querySelectorAll('[data-ai-prompt]').forEach(btn => {
        btn.addEventListener('click', () => submitAIQuery(btn.getAttribute('data-ai-prompt')));
      });
      document.getElementById('co-ai-form').addEventListener('submit', e => {
        e.preventDefault();
        const val = document.getElementById('co-ai-input').value.trim();
        if (val) submitAIQuery(val);
      });
      const msgs = document.getElementById('co-ai-msgs');
      if (msgs) msgs.scrollTop = msgs.scrollHeight;
    }
  }

  function submitAIQuery(q) {
    state.aiMessages.push({ id: String(Date.now()), sender: 'user', text: q });
    const replyHtml = answerLocalAI(q);
    state.aiMessages.push({ id: String(Date.now() + 1), sender: 'ai', text: replyHtml });
    renderDock();
    const inp = document.getElementById('co-ai-input');
    if (inp) inp.focus();
  }

  // ---- Global Search Command Modal ----
  function openGlobalSearchModal(initialQ) {
    const query = initialQ || '';
    function renderModal(qStr) {
      const ql = qStr.trim().toLowerCase();
      const hits = ql
        ? CARDS.filter(c => c.name.toLowerCase().includes(ql) || c.bank.toLowerCase().includes(ql) || c.headlineBenefit.toLowerCase().includes(ql)).slice(0, 8)
        : CARDS.slice(0, 6);

      modalRoot.innerHTML =
        '<div class="co-modal-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<strong style="font-family:var(--display);font-size:16px;color:var(--co-gold-hi);">Quick Card &amp; Circular Search</strong>' +
            '<button type="button" class="co-btn co-btn--sm" id="co-modal-close">&#x2715;</button>' +
          '</div>' +
          '<input type="text" id="co-gs-input" class="co-input" placeholder="Search HDFC Infinia, Scapia, slice, cashback, 0% forex..." value="' + esc(qStr) + '">' +
          '<div style="display:grid;gap:8px;max-height:360px;overflow-y:auto;">' +
            hits.map(c =>
              '<div class="co-dropdown-item" style="border-radius:12px;border:1px solid rgba(255,255,255,.08);" data-gs-card="' + esc(c.id) + '">' +
                '<div style="display:flex;align-items:center;gap:10px;">' +
                  '<img src="' + esc(c.frontImage) + '" alt="' + esc(c.name) + '" style="width:48px;height:32px;object-fit:contain;border-radius:5px;">' +
                  '<div><strong style="color:#fff;display:block;">' + esc(c.name) + '</strong><small style="color:var(--co-mute);">' + esc(c.bank) + ' · ' + (c.isLifetimeFree ? 'LTF' : fmtInr(c.annualFee)) + '</small></div>' +
                '</div>' +
                '<span class="co-chip co-chip--gold">Inspect &rarr;</span>' +
              '</div>'
            ).join('') +
          '</div>' +
        '</div>';

      document.getElementById('co-modal-close').addEventListener('click', () => modalRoot.classList.remove('is-open'));
      const gsInp = document.getElementById('co-gs-input');
      gsInp.focus();
      gsInp.setSelectionRange(gsInp.value.length, gsInp.value.length);
      gsInp.addEventListener('input', e => renderModal(e.target.value));
      modalRoot.querySelectorAll('[data-gs-card]').forEach(el => {
        el.addEventListener('click', () => {
          modalRoot.classList.remove('is-open');
          navigateTo('card-details', { cardId: el.getAttribute('data-gs-card') });
        });
      });
    }

    modalRoot.classList.add('is-open');
    renderModal(query);
  }

  // ---- Wire Global Persistent Navbar & Shortcuts ----
  document.querySelectorAll('[data-co-view]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(el.getAttribute('data-co-view'));
    });
  });

  const searchBtn = document.getElementById('co-global-search-btn');
  if (searchBtn) searchBtn.addEventListener('click', () => openGlobalSearchModal(''));

  modalRoot.addEventListener('click', e => {
    if (e.target === modalRoot) modalRoot.classList.remove('is-open');
  });

  window.addEventListener('scroll', () => {
    if (topbar && state.view === 'overview') {
      topbar.classList.toggle('is-over-hero', window.scrollY < 90);
    }
  }, { passive: true });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modalRoot.classList.contains('is-open')) {
      modalRoot.classList.remove('is-open');
    }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
      e.preventDefault();
      openGlobalSearchModal('');
    }
  });

  // ---- Hash Routing Initialization ----
  function initFromHash() {
    const h = (window.location.hash || '').replace(/^#/, '');
    if (h.startsWith('card/')) {
      const id = h.slice(5);
      if (CARDS.some(c => c.id === id)) {
        navigateTo('card-details', { cardId: id, pushHash: false });
        return;
      }
    }
    const validViews = ['overview', 'devaluations', 'explorer', 'compare', 'tailor', 'wallet', 'travel-intent', 'calculator'];
    if (validViews.includes(h)) {
      navigateTo(h, { pushHash: false });
    } else {
      syncNavUI();
    }
  }

  renderDock();
  initFromHash();
})();
