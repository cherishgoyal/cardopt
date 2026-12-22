(() => {
  const DATA = window.CARDWATCH_DATA;
  const root = document.getElementById('intelligence');
  const modalRoot = document.getElementById('co-card-modal');
  if (!DATA || !root) return;

  const { cards = [], benefitAudits = [], liveDevaluations = [] } = DATA;
  const STORAGE_WALLET_KEY = 'cardopt_saved_cards_v1';

  const loadWallet = () => {
    try {
      const raw = localStorage.getItem(STORAGE_WALLET_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return ['hdfc-regalia-gold', 'icici-amazon-pay'];
  };

  const state = {
    activeTab: 'explorer',
    search: '',
    bank: 'all',
    category: 'all',
    radarView: 'live',
    radarBank: 'all',
    compareIds: ['amex-platinum', 'hdfc-diners-black'],
    walletIds: loadWallet(),
    tailor: {
      annualSpend: 600000,
      monthlySalary: 100000,
      cibil: 760,
      focus: 'all',
      employment: 'Salaried',
      ltfOnly: false,
    },
    travel: {
      intlSpend: 150000,
      filter: 'all',
    },
    calc: {
      cardId: 'hdfc-regalia-gold',
      onlineShopping: 25000,
      flightsHotels: 15000,
      dining: 8000,
      grocery: 12000,
      fuel: 5000,
      utilities: 6000,
      offline: 15000,
    },
    aiMessages: [
      {
        sender: 'ai',
        text: 'Ask me about any of the 49 Indian credit cards — reward math, 0% forex comparisons, lounge rules, or recent devaluations.',
      },
    ],
  };

  const saveWallet = () => {
    try {
      localStorage.setItem(STORAGE_WALLET_KEY, JSON.stringify(state.walletIds));
    } catch {
      // ignore storage errors
    }
  };

  const esc = (val) =>
    String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const inr = (n) => Number(n || 0).toLocaleString('en-IN');

  const formatFee = (card) =>
    card.isLifetimeFree ? '₹0 LTF' : `₹${inr(card.annualFee)}/yr`;

  const formatMdInline = (text) => {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/^###\s+(.+)$/gm, '<strong style="color:var(--gold-hi);display:block;margin-bottom:6px;font-size:15px;">$1</strong>')
      .replace(/\n/g, '<br>');
  };

  const BANKS = ['all', ...Array.from(new Set(cards.map((c) => c.bank))).sort()];

  const CATEGORIES = [
    { id: 'all', label: 'All Cards' },
    { id: 'lifetime-free', label: 'Lifetime Free' },
    { id: 'forex', label: '0% Forex' },
    { id: 'lounge', label: 'Lounge Access' },
    { id: 'travel', label: 'Travel' },
    { id: 'cashback', label: 'Cashback' },
    { id: 'upi', label: 'UPI / RuPay' },
    { id: 'dining', label: 'Dining' },
    { id: 'fuel', label: 'Fuel' },
    { id: 'premium', label: 'Premium' },
  ];

  // Exact CardWatch Spend Judgment Engine (Tailor Card)
  function calculateSpendJudgment(card, yearlySpend) {
    const monthlySpend = Math.round(yearlySpend / 12);
    const quarterlySpend = Math.round(yearlySpend / 4);

    let feeWaiverThreshold = 300000;
    if (card.id === 'hdfc-regalia-gold') feeWaiverThreshold = 400000;
    else if (card.id === 'hdfc-infinia-metal') feeWaiverThreshold = 1000000;
    else if (card.id === 'hdfc-diners-black') feeWaiverThreshold = 800000;
    else if (card.id === 'sbi-cashback') feeWaiverThreshold = 200000;
    else if (card.id === 'axis-magnus') feeWaiverThreshold = 2500000;
    else if (card.id === 'axis-atlas') feeWaiverThreshold = 99999999;
    else if (card.id === 'swiggy-hdfc') feeWaiverThreshold = 200000;
    else if (card.id === 'hsbc-live-plus') feeWaiverThreshold = 200000;
    else if (card.id === 'sbi-simplysave') feeWaiverThreshold = 100000;
    else if (card.id === 'axis-indianoil') feeWaiverThreshold = 350000;
    else if (card.id === 'tata-neu-infinity') feeWaiverThreshold = 300000;
    else if (card.id === 'icici-sapphiro') feeWaiverThreshold = 600000;
    else if (card.id === 'amex-plat-travel') feeWaiverThreshold = 99999999;
    else if (card.id === 'amex-platinum') feeWaiverThreshold = 99999999;
    else if (card.isLifetimeFree) feeWaiverThreshold = 0;
    else if (card.tier === 'Super Premium') feeWaiverThreshold = 1000000;
    else if (card.tier === 'Premium') feeWaiverThreshold = 500000;
    else feeWaiverThreshold = 200000;

    const isFeeWaived = card.isLifetimeFree || yearlySpend >= feeWaiverThreshold;
    const netAnnualFee = isFeeWaived ? 0 : card.annualFee;

    let isLoungeUnlocked = true;
    const cond = (card.loungeSpendCondition || '').toLowerCase();
    if (card.domesticLoungesPerQuarter === 0 || card.loungeNetwork === 'None') {
      isLoungeUnlocked = false;
    } else if (card.id === 'hdfc-regalia-gold') {
      isLoungeUnlocked = quarterlySpend >= 60000;
    } else if (card.id === 'scapia-federal' || card.id === 'idfc-first-wealth') {
      isLoungeUnlocked = monthlySpend >= 20000;
    } else if (
      card.id === 'indusind-tiger' ||
      card.id === 'axis-atlas' ||
      card.id === 'hdfc-infinia-metal' ||
      card.id === 'hdfc-diners-black' ||
      card.id === 'amex-platinum'
    ) {
      isLoungeUnlocked = true;
    } else if (cond.includes('lakh')) {
      isLoungeUnlocked = quarterlySpend >= 100000;
    } else if (cond.includes('50,000') || cond.includes('50k')) {
      isLoungeUnlocked = quarterlySpend >= 50000;
    }

    let grossAnnualRewards = 0;
    if (card.id === 'sbi-cashback') {
      const online = Math.min(24000, yearlySpend * 0.65 * 0.05);
      const other = Math.min(24000, yearlySpend * 0.35 * 0.01);
      grossAnnualRewards = Math.round(online + other);
    } else if (card.id === 'hdfc-infinia-metal') {
      grossAnnualRewards = Math.round(yearlySpend * 0.055);
    } else if (card.id === 'hdfc-diners-black') {
      grossAnnualRewards = Math.round(yearlySpend * 0.045);
    } else if (card.id === 'hdfc-regalia-gold') {
      grossAnnualRewards = Math.round(yearlySpend * 0.03);
    } else if (card.id === 'icici-amazon-pay') {
      grossAnnualRewards = Math.round(yearlySpend * 0.026);
    } else if (card.id === 'scapia-federal') {
      grossAnnualRewards = Math.round(yearlySpend * 0.04);
    } else if (card.id === 'indusind-tiger') {
      grossAnnualRewards = Math.round(yearlySpend * 0.028);
    } else if (card.id === 'tata-neu-infinity') {
      grossAnnualRewards = Math.round(yearlySpend * 0.035);
    } else if (card.id === 'icici-sapphiro') {
      grossAnnualRewards = Math.round(yearlySpend * 0.0075 + 12000);
    } else if (card.id === 'axis-magnus') {
      grossAnnualRewards = Math.round(yearlySpend * 0.042);
    } else if (card.id === 'axis-atlas') {
      const travelMiles = (Math.min(2400000, yearlySpend * 0.4) / 100) * 5;
      const genMiles = ((yearlySpend * 0.6) / 100) * 2;
      const milestone =
        yearlySpend >= 1500000 ? 10000 : yearlySpend >= 750000 ? 5000 : yearlySpend >= 300000 ? 2500 : 0;
      grossAnnualRewards = Math.round((travelMiles + genMiles + milestone) * 1.5);
    } else if (card.id === 'amex-plat-travel') {
      grossAnnualRewards =
        yearlySpend >= 400000
          ? Math.round(yearlySpend * 0.02 + 10000 + 16000)
          : Math.round(yearlySpend * 0.02);
    } else if (card.id === 'amex-platinum') {
      grossAnnualRewards = Math.round(yearlySpend * 0.025 + 44300 + (yearlySpend >= 2000000 ? 35000 : 0));
    } else if (card.id === 'idfc-first-wealth') {
      const pts = (Math.min(240000, yearlySpend) / 150) * 3 + (Math.max(0, yearlySpend - 240000) / 150) * 10;
      grossAnnualRewards = Math.round(pts * 0.25 + 6000);
    } else if (card.id === 'swiggy-hdfc') {
      grossAnnualRewards = Math.round(
        Math.min(18000, yearlySpend * 0.25 * 0.1) +
          Math.min(18000, yearlySpend * 0.45 * 0.05) +
          Math.min(6000, yearlySpend * 0.3 * 0.01)
      );
    } else if (card.id === 'hsbc-live-plus') {
      grossAnnualRewards = Math.round(Math.min(14400, yearlySpend * 0.4 * 0.1) + yearlySpend * 0.6 * 0.015);
    } else if (card.id === 'sbi-simplysave') {
      const pts = Math.min(60000, ((yearlySpend * 0.4) / 150) * 10) + ((yearlySpend * 0.6) / 150) * 1;
      grossAnnualRewards = Math.round(pts * 0.25);
    } else if (card.id === 'slice-upi') {
      grossAnnualRewards = Math.round(yearlySpend * 0.022);
    } else {
      grossAnnualRewards = Math.round(yearlySpend * 0.022);
    }

    const qCount = typeof card.domesticLoungesPerQuarter === 'number' ? card.domesticLoungesPerQuarter : 4;
    const loungePerkValue = isLoungeUnlocked ? Math.min(12, qCount * 4) * 1000 : 0;
    const netAnnualBenefit = grossAnnualRewards + loungePerkValue - netAnnualFee;
    const netReturnRate = yearlySpend > 0 ? +((netAnnualBenefit / yearlySpend) * 100).toFixed(2) : 0;

    return {
      isFeeWaived,
      feeWaiverThreshold,
      netAnnualFee,
      isLoungeUnlocked,
      grossAnnualRewards,
      loungePerkValue,
      netAnnualBenefit,
      netReturnRate,
    };
  }

  // Exact CardWatch Monthly Calculator Engine
  function calculateMonthlyYield(card, spends) {
    const totalMonthlySpend = Object.values(spends).reduce((a, b) => a + b, 0);
    const totalAnnualSpend = totalMonthlySpend * 12;
    const quarterlySpend = Math.round(totalAnnualSpend / 4);
    let monthlyPoints = 0;
    let monthlyCashbackRupees = 0;

    if (card.id === 'hdfc-regalia-gold') {
      const travelPts = (spends.flightsHotels / 150) * 20;
      const regularPts = (Math.max(0, totalMonthlySpend - spends.flightsHotels - spends.fuel) / 150) * 4;
      monthlyPoints = travelPts + regularPts;
      monthlyCashbackRupees = monthlyPoints * 0.65;
    } else if (card.id === 'hdfc-infinia-metal') {
      const travelPts = Math.min(10000, (spends.flightsHotels / 150) * 50);
      const regularPts = (Math.max(0, totalMonthlySpend - spends.flightsHotels - spends.fuel) / 150) * 5;
      monthlyPoints = travelPts + regularPts;
      monthlyCashbackRupees = monthlyPoints;
    } else if (card.id === 'hdfc-diners-black') {
      const travelPts = Math.min(7500, (spends.flightsHotels / 150) * 20);
      const regularPts = (Math.max(0, totalMonthlySpend - spends.flightsHotels - spends.fuel) / 150) * 5;
      const milestone = totalMonthlySpend >= 133333 ? 3333 : 0;
      monthlyPoints = travelPts + regularPts + milestone;
      monthlyCashbackRupees = monthlyPoints;
    } else if (card.id === 'sbi-cashback') {
      const online = Math.min(2000, spends.onlineShopping * 0.05);
      const other = Math.min(2000, Math.max(0, totalMonthlySpend - spends.onlineShopping - spends.fuel - spends.utilities) * 0.01);
      monthlyCashbackRupees = online + other;
      monthlyPoints = monthlyCashbackRupees;
    } else if (card.id === 'scapia-federal') {
      const travelCoins = spends.flightsHotels;
      const otherCoins = Math.max(0, totalMonthlySpend - spends.flightsHotels - spends.fuel) * 0.1;
      monthlyPoints = travelCoins + otherCoins;
      monthlyCashbackRupees = monthlyPoints * 0.2;
    } else if (card.id === 'tata-neu-infinity') {
      monthlyCashbackRupees = spends.onlineShopping * 0.05 + spends.grocery * 0.05 + spends.offline * 0.015;
      monthlyPoints = monthlyCashbackRupees;
    } else if (card.id === 'icici-amazon-pay') {
      monthlyCashbackRupees = spends.onlineShopping * 0.05 + spends.flightsHotels * 0.05 + spends.utilities * 0.02 + spends.offline * 0.01;
      monthlyPoints = monthlyCashbackRupees;
    } else if (card.id === 'swiggy-hdfc') {
      const swiggy = Math.min(1500, (spends.dining + spends.grocery) * 0.1);
      const online = Math.min(1500, spends.onlineShopping * 0.05);
      const other = Math.min(500, Math.max(0, totalMonthlySpend - spends.dining - spends.grocery - spends.onlineShopping - spends.fuel - spends.utilities) * 0.01);
      monthlyCashbackRupees = swiggy + online + other;
      monthlyPoints = monthlyCashbackRupees;
    } else if (card.id === 'hsbc-live-plus') {
      const accel = Math.min(1200, (spends.dining + spends.grocery + spends.utilities) * 0.1);
      const other = Math.max(0, totalMonthlySpend - spends.dining - spends.grocery - spends.utilities - spends.fuel) * 0.015;
      monthlyCashbackRupees = accel + other;
      monthlyPoints = monthlyCashbackRupees;
    } else if (card.id === 'slice-upi') {
      monthlyCashbackRupees = Math.max(0, totalMonthlySpend - spends.fuel - spends.utilities) * 0.02;
      monthlyPoints = monthlyCashbackRupees;
    } else {
      monthlyCashbackRupees = Math.max(0, totalMonthlySpend - spends.fuel) * 0.018;
      monthlyPoints = monthlyCashbackRupees;
    }

    const judgment = calculateSpendJudgment(card, totalAnnualSpend);
    const annualGrossCash = Math.round(monthlyCashbackRupees * 12);
    const feePlusGst = judgment.isFeeWaived ? 0 : Math.round(card.annualFee * 1.18);
    const netAnnualValue = annualGrossCash - feePlusGst;
    const effectiveRate = totalAnnualSpend > 0 ? ((netAnnualValue / totalAnnualSpend) * 100).toFixed(2) : '0.00';

    return {
      totalMonthlySpend,
      totalAnnualSpend,
      quarterlySpend,
      monthlyPoints: Math.round(monthlyPoints),
      monthlyCashbackRupees: Math.round(monthlyCashbackRupees),
      annualGrossCash,
      feePlusGst,
      netAnnualValue,
      effectiveRate,
      isFeeWaived: judgment.isFeeWaived,
      isLoungeUnlocked: judgment.isLoungeUnlocked,
    };
  }

  // Deterministic CardWatch AI Engine (Ported from cardwatchAI.ts)
  const ALIAS_MAP = {
    'hdfc-infinia-metal': ['infinia', 'infinia metal', 'hdfc infinia'],
    'hdfc-diners-black': ['diners black', 'dcb', 'diners metal', 'hdfc diners', 'diners'],
    'hdfc-regalia-gold': ['regalia', 'regalia gold', 'hdfc regalia'],
    'amex-platinum': ['amex plat', 'amex platinum', 'centurion', 'platinum charge', 'charge card'],
    'amex-plat-travel': ['plat travel', 'platinum travel', 'amex travel'],
    'sbi-cashback': ['sbi cashback', 'cashback sbi', 'sbi cb'],
    'sbi-simplysave': ['simplysave', 'simply save'],
    'scapia-federal': ['scapia', 'federal scapia', 'scapia federal'],
    'axis-magnus': ['magnus', 'axis magnus'],
    'axis-atlas': ['atlas', 'axis atlas', 'edge miles'],
    'axis-indianoil': ['indianoil', 'iocl'],
    'flipkart-axis': ['flipkart axis', 'flipkart'],
    'kiwi-axis-rupay': ['kiwi', 'axis kwik', 'kwik'],
    'icici-amazon-pay': ['amazon pay', 'amazon icici', 'apay'],
    'icici-sapphiro': ['sapphiro', 'sapphire'],
    'tata-neu-infinity': ['tata neu', 'neu infinity', 'neucoins'],
    'indusind-tiger': ['tiger', 'indusind tiger', 'indusind'],
    'idfc-first-wealth': ['idfc wealth', 'first wealth'],
    'idfc-first-millennia': ['idfc millennia', 'first millennia'],
    'idfc-first-select': ['idfc select', 'first select'],
    'swiggy-hdfc': ['swiggy hdfc', 'swiggy'],
    'hsbc-live-plus': ['hsbc live', 'live+', 'live plus', 'hsbc'],
    'hdfc-millennia': ['hdfc millennia', 'millennia'],
    'sbi-simplyclick': ['simplyclick', 'simply click'],
    'sbi-prime': ['sbi prime'],
    'sbi-bpcl-octane': ['bpcl octane', 'octane'],
    'sbi-irctc': ['irctc'],
    'hdfc-marriott-bonvoy': ['marriott', 'bonvoy'],
    'axis-myzone': ['myzone', 'my zone'],
    'axis-neo': ['axis neo'],
    'icici-coral': ['icici coral', 'coral'],
    'icici-rubyx': ['icici rubyx', 'rubyx'],
    'icici-emeralde-private': ['emeralde'],
    'icici-makemytrip': ['makemytrip', 'mmt'],
    'axis-airtel': ['airtel axis', 'airtel'],
    'axis-ace': ['axis ace'],
    'sbi-air-india': ['air india sbi'],
    'icici-hpcl-super-saver': ['hpcl'],
    'kotak-league-platinum': ['kotak league'],
    'kotak-myntra': ['kotak myntra'],
    'kotak-pvr-inox': ['pvr inox', 'kotak pvr'],
    'rbl-world-safari': ['world safari', 'rbl'],
    'onecard-metal': ['onecard', 'one card'],
    'au-zenith-plus': ['zenith', 'au zenith'],
    'au-ixigo': ['ixigo'],
    'slice-upi': ['slice', 'super slicer', 'monies', 'slice in 3'],
  };

  function identifyCardsInQuery(query) {
    const lower = query.toLowerCase();
    const matched = [];
    for (const card of cards) {
      const aliases = ALIAS_MAP[card.id] || [];
      if (lower.includes(card.name.toLowerCase()) || aliases.some((a) => lower.includes(a))) {
        if (!matched.some((m) => m.id === card.id)) matched.push(card);
      }
    }
    return matched;
  }

  function extractAmount(text) {
    const k = text.match(/(\d+(?:\.\d+)?)\s*k\b/i);
    if (k) return Math.round(parseFloat(k[1]) * 1000);
    const l = text.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b/i);
    if (l) return Math.round(parseFloat(l[1]) * 100000);
    const r = text.match(/(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})+|\d+)/i);
    if (r) {
      const n = parseInt(r[1].replace(/,/g, ''), 10);
      if (!Number.isNaN(n) && n > 0) return n;
    }
    return null;
  }

  function getAIResponse(raw) {
    const lower = raw.toLowerCase().trim();
    const matched = identifyCardsInQuery(raw);
    const amount = extractAmount(raw);

    if (lower.includes('infinia') && (lower.includes('dcc') || lower.includes('1.75'))) {
      return '### HDFC Infinia Metal — DCC Markup Status\n• **Status:** Unverified\n• **Official Fact:** HDFC Bank charges standard **2.0% forex markup** on foreign currency spends; claims of a separate 1.75% DCC markup remain unconfirmed.';
    }
    if (lower.includes('atlas') && (lower.includes('accor') || lower.includes('2:1'))) {
      return '### Axis ATLAS — Accor Transfer Ratio\n• **Official Fact:** Transfer ratio between Axis EDGE Miles and Accor ALL remains **1:2** (1 EDGE Mile = 2 Accor points).';
    }
    if (matched.length >= 2 && (lower.includes('vs') || lower.includes('compare') || lower.includes('better'))) {
      const [c1, c2] = matched;
      return (
        `### ${c1.name} vs ${c2.name}\n` +
        `• **${c1.name}:** ${formatFee(c1)} · ${c1.forexMarkup}% Forex · ${c1.domesticLoungesPerQuarter} Domestic Lounges/Qtr · ${c1.headlineBenefit}\n` +
        `• **${c2.name}:** ${formatFee(c2)} · ${c2.forexMarkup}% Forex · ${c2.domesticLoungesPerQuarter} Domestic Lounges/Qtr · ${c2.headlineBenefit}\n` +
        `• **Quick Verdict:** Compare both side-by-side in the **Compare** tab above to see all 15 audited rows.`
      );
    }
    if (lower.includes('0% forex') || lower.includes('zero forex') || lower.includes('dubai') || lower.includes('international')) {
      const zero = cards.filter((c) => c.forexMarkup === 0);
      return (
        `### Top 0% Forex Cards (${zero.length} Found)\n` +
        zero
          .slice(0, 6)
          .map((c) => `• **${c.name}** (${c.bank}) — ${formatFee(c)} · ${c.headlineBenefit}`)
          .join('\n')
      );
    }
    if (lower.includes('devaluation') || lower.includes('circular') || lower.includes('news') || lower.includes('cut')) {
      if (matched[0]?.changeHistory?.length) {
        return (
          `### Recent Updates for ${matched[0].name}\n` +
          matched[0].changeHistory.map((h) => `• **${h.title}** (${h.date}): ${h.summary}`).join('\n')
        );
      }
      return (
        `### Latest Devaluation Radar Highlights\n` +
        liveDevaluations
          .slice(0, 4)
          .map((d) => `• **${d.cardName}** (${d.deadline || d.date}): ${d.title}`)
          .join('\n')
      );
    }
    if (matched.length === 1 && amount) {
      const c = matched[0];
      if (lower.includes('rent') || lower.includes('wallet')) {
        return `**${c.name}** excludes rent & wallet reloads from earning rewards, and banks typically add a 1% surcharge + GST.`;
      }
      if (c.id === 'scapia-federal') {
        const coins = Math.round(amount * (lower.includes('travel') || lower.includes('flight') ? 0.2 : 0.1));
        return `On spending **₹${inr(amount)}** with **Scapia Federal**, you earn **${inr(coins)} Scapia Coins** (worth **₹${inr(Math.round(coins * 0.2))}** at 5 Coins = ₹1).`;
      }
      if (c.id === 'sbi-cashback') {
        const cb = Math.min(2000, Math.round(amount * (lower.includes('online') ? 0.05 : 0.01)));
        return `On **₹${inr(amount)}** with **Cashback SBI**, you earn **₹${inr(cb)}** cashback (${lower.includes('online') ? '5% online, capped ₹2,000/cycle' : '1% offline'}).`;
      }
      if (c.id === 'slice-upi') {
        const monies = Math.round(amount * 0.03);
        return `On **₹${inr(amount)}** with **slice UPI Credit Card**, you earn up to **₹${inr(monies)}** in Monies (up to 3%), plus **0% forex** on international spends and 3-month no-cost split via **slice in 3**.`;
      }
      const est = Math.round(amount * 0.025);
      return `**${c.name}** (${c.cashbackRate}) yields roughly **₹${inr(est)}** value on **₹${inr(amount)}** (Reward Valuation: ${c.rewardPointValue}).`;
    }
    if (matched.length >= 1) {
      const c = matched[0];
      return (
        `### ${c.name} (${c.bank})\n` +
        `• **Fee:** ${formatFee(c)} (${c.annualFeeWaiverCondition})\n` +
        `• **Headline Benefit:** ${c.headlineBenefit}\n` +
        `• **Rewards:** ${c.cashbackRate} | ${c.rewardPointValue}\n` +
        `• **Lounges & Forex:** ${c.domesticLoungesPerQuarter} Domestic/Qtr (${c.loungeSpendCondition}) · ${c.forexMarkup}% Forex`
      );
    }
    return `I cover **49 Indian credit cards**, **52 verified audits**, and **10 live devaluations**. Try asking: *"Compare Amex Platinum vs HDFC Diners Black"*, *"Which cards have 0% forex?"*, or *"₹10,000 spend on Scapia"*.`;
  }

  // Modal Inspector (3D Tilt + Flip + Full Dossier)
  function openCardModal(cardId) {
    const card = cards.find((c) => c.id === cardId);
    if (!card || !modalRoot) return;
    const isCompared = state.compareIds.includes(card.id);
    const isSaved = state.walletIds.includes(card.id);
    const audits = benefitAudits.filter((b) => b.cardId === card.id);

    modalRoot.innerHTML = `
      <div class="co-modal__dialog" role="dialog" aria-modal="true" aria-label="${esc(card.name)}">
        <div class="co-modal__top">
          <div>
            <span class="cw-card__bank">${esc(card.bank)} · ${esc(card.tier)} · ${esc(card.network)}</span>
            <h3 class="h2" style="margin-top:6px;">${esc(card.name)}</h3>
          </div>
          <button type="button" class="cw-btn" id="co-modal-close">✕ Close</button>
        </div>
        <div class="co-modal__body">
          <div class="co-3d-wrap">
            <div class="co-3d-card ${card.isVertical ? 'co-3d-card--vertical' : ''}" id="co-3d-card">
              <div class="co-3d-face">
                <img src="${esc(card.frontImage)}" alt="${esc(card.name)} front">
              </div>
              <div class="co-3d-face co-3d-face--back">
                <img src="${esc(card.backImage)}" alt="${esc(card.name)} back">
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
              <button type="button" class="cw-btn cw-btn--gold" id="co-flip-btn">↻ Flip Card</button>
              <button type="button" class="cw-btn ${isCompared ? 'is-active' : ''}" id="co-modal-cmp">${isCompared ? '✓ Comparing' : '+ Compare'}</button>
              <button type="button" class="cw-btn ${isSaved ? 'is-active' : ''}" id="co-modal-save">${isSaved ? '★ In Wallet' : '☆ Save'}</button>
            </div>
            ${card.mitcUrl ? `<a class="cw-chip" href="${esc(card.mitcUrl)}" target="_blank" rel="noopener noreferrer">Official MITC / Terms ↗</a>` : ''}
          </div>
          <div style="display:grid;gap:16px;">
            <div class="co-info-grid">
              <div class="co-info-box"><small>Fees & GST</small><p>Joining: ₹${inr(card.joiningFee)} · Annual: ${formatFee(card)}<br>${esc(card.annualFeeWaiverCondition)}</p></div>
              <div class="co-info-box"><small>Reward Rate & Value</small><p>${esc(card.cashbackRate)}<br>${esc(card.rewardPointValue)}</p></div>
              <div class="co-info-box"><small>Airport & Rail Lounges</small><p>${esc(card.domesticLoungesPerQuarter)} Domestic/Qtr · ${esc(card.internationalLoungesPerYear)} Intl/Yr (${esc(card.loungeNetwork)})<br>${esc(card.loungeSpendCondition)}</p></div>
              <div class="co-info-box"><small>Forex & Eligibility</small><p>${esc(card.forexMarkup)}% Forex Markup<br>Min Income: ₹${inr(card.minSalaryMonthly)}/mo · CIBIL ${esc(card.minCibilScore)}+</p></div>
            </div>
            <div class="co-info-box"><small>Headline & Milestones</small><p>${esc(card.headlineBenefit)}${card.welcomeBenefit ? `<br><strong>Welcome:</strong> ${esc(card.welcomeBenefit)}` : ''}${card.milestoneBenefits ? `<br><strong>Milestones:</strong> ${esc(card.milestoneBenefits)}` : ''}</p></div>
            <div class="co-info-box"><small>Capping & Exclusions</small><p>${esc(card.cappingDetails)}<br><strong>Excluded:</strong> ${(card.merchantExclusions || []).map(esc).join(', ')}</p></div>
            ${
              audits.length
                ? `<div class="co-info-box"><small>Verified 2026 Audits (${audits.length})</small>${audits
                    .map(
                      (a) =>
                        `<p style="margin-top:6px;"><strong>${esc(a.benefitName)}</strong> (${esc(a.verificationStatus)}): ${esc(a.currentValue)}</p>`
                    )
                    .join('')}</div>`
                : ''
            }
            ${
              card.changeHistory?.length
                ? `<div class="co-info-box"><small>Circular & Devaluation History (${card.changeHistory.length})</small>${card.changeHistory
                    .map(
                      (h) =>
                        `<p style="margin-top:6px;"><strong>${esc(h.title)}</strong> (${esc(h.date)}) — ${esc(h.summary)}</p>`
                    )
                    .join('')}</div>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
    modalRoot.classList.add('is-open');

    const closeBtn = document.getElementById('co-modal-close');
    const flipBtn = document.getElementById('co-flip-btn');
    const cardEl = document.getElementById('co-3d-card');
    const cmpBtn = document.getElementById('co-modal-cmp');
    const saveBtn = document.getElementById('co-modal-save');

    closeBtn?.addEventListener('click', closeModal);
    flipBtn?.addEventListener('click', () => {
      cardEl?.classList.toggle('is-flipped');
      if (cardEl) cardEl.style.transform = cardEl.classList.contains('is-flipped') ? 'rotateY(180deg)' : '';
    });
    cardEl?.addEventListener('click', () => {
      cardEl.classList.toggle('is-flipped');
      cardEl.style.transform = cardEl.classList.contains('is-flipped') ? 'rotateY(180deg)' : '';
    });
    cardEl?.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = cardEl.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      const baseFlip = cardEl.classList.contains('is-flipped') ? 180 : 0;
      cardEl.style.transform = `rotateY(${(baseFlip + nx * 18).toFixed(1)}deg) rotateX(${(-ny * 14).toFixed(1)}deg)`;
    });
    cardEl?.addEventListener('pointerleave', () => {
      cardEl.style.transform = cardEl.classList.contains('is-flipped') ? 'rotateY(180deg)' : '';
    });
    cmpBtn?.addEventListener('click', () => {
      toggleCompare(card.id);
      openCardModal(card.id);
    });
    saveBtn?.addEventListener('click', () => {
      toggleWallet(card.id);
      openCardModal(card.id);
    });
  }

  function closeModal() {
    modalRoot?.classList.remove('is-open');
  }

  modalRoot?.addEventListener('click', (e) => {
    if (e.target === modalRoot) closeModal();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalRoot?.classList.contains('is-open')) closeModal();
  });

  function toggleCompare(cardId) {
    if (state.compareIds.includes(cardId)) {
      if (state.compareIds.length > 1) {
        state.compareIds = state.compareIds.filter((id) => id !== cardId);
      }
    } else if (state.compareIds.length >= 2) {
      state.compareIds = [state.compareIds[1], cardId];
    } else {
      state.compareIds = [...state.compareIds, cardId];
    }
    render();
  }

  function toggleWallet(cardId) {
    if (state.walletIds.includes(cardId)) {
      state.walletIds = state.walletIds.filter((id) => id !== cardId);
    } else {
      state.walletIds = [...state.walletIds, cardId];
    }
    saveWallet();
    render();
  }

  function renderCardTile(card) {
    const isCmp = state.compareIds.includes(card.id);
    const isSaved = state.walletIds.includes(card.id);
    return `
      <article class="cw-card">
        <div class="cw-card__art ${card.isVertical ? 'cw-card__art--vertical' : ''}" data-open-card="${esc(card.id)}">
          <img src="${esc(card.frontImage)}" alt="${esc(card.name)}" decoding="async">
        </div>
        <div class="cw-card__badges">
          <span class="cw-card__bank">${esc(card.bank)}</span>
          ${
            card.isLifetimeFree
              ? '<span class="cw-pill cw-pill--ltf">Lifetime Free</span>'
              : card.forexMarkup === 0
              ? '<span class="cw-pill cw-pill--ltf">0% Forex</span>'
              : `<span class="cw-pill">${esc(card.tier)}</span>`
          }
        </div>
        <h3 class="cw-card__title">${esc(card.name)}</h3>
        <p class="cw-card__headline">${esc(card.headlineBenefit)}</p>
        ${
          card.recentChangeAlert
            ? `<span class="cw-pill ${card.recentChangeAlert.isDevaluation ? 'cw-pill--warn' : ''}">${esc(card.recentChangeAlert.badge)} · ${esc(card.recentChangeAlert.effectiveDate)}</span>`
            : ''
        }
        <div class="cw-card__stats">
          <div><span>Annual Fee</span><strong>${formatFee(card)}</strong></div>
          <div><span>Forex</span><strong>${esc(card.forexMarkup)}%</strong></div>
          <div><span>Lounges/Qtr</span><strong>${esc(card.domesticLoungesPerQuarter)}</strong></div>
        </div>
        <div class="cw-card__actions">
          <button type="button" class="cw-btn cw-btn--gold" data-open-card="${esc(card.id)}">Inspect Card</button>
          <button type="button" class="cw-btn ${isCmp ? 'is-active' : ''}" data-cmp-card="${esc(card.id)}">${isCmp ? '✓ Compare' : 'Compare'}</button>
          <button type="button" class="cw-btn ${isSaved ? 'is-active' : ''}" data-save-card="${esc(card.id)}" title="Save to Wallet">${isSaved ? '★' : '☆'}</button>
        </div>
      </article>
    `;
  }

  function renderExplorer() {
    const q = state.search.trim().toLowerCase();
    const filtered = cards.filter((c) => {
      if (state.bank !== 'all' && c.bank !== state.bank) return false;
      if (state.category !== 'all') {
        if (state.category === 'lifetime-free' && !c.isLifetimeFree) return false;
        else if (state.category === 'forex' && c.forexMarkup !== 0 && !(c.tags || []).includes('forex')) return false;
        else if (state.category !== 'lifetime-free' && state.category !== 'forex' && !(c.tags || []).includes(state.category)) return false;
      }
      if (q) {
        const hay = `${c.name} ${c.bank} ${c.headlineBenefit} ${c.cashbackRate} ${(c.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return `
      <div class="cw-toolbar">
        <input class="cw-input" id="cw-search" type="search" value="${esc(state.search)}" placeholder="Search 49 cards (e.g. Infinia, Scapia, 0% forex, slice, Swiggy)...">
        <select class="cw-select" id="cw-bank-select" aria-label="Filter by Bank">
          ${BANKS.map((b) => `<option value="${esc(b)}" ${state.bank === b ? 'selected' : ''}>${b === 'all' ? 'All Issuers / Banks' : esc(b)}</option>`).join('')}
        </select>
        <span class="cw-count">${filtered.length} / ${cards.length} Cards</span>
      </div>
      <div class="cw-chips">
        ${CATEGORIES.map(
          (cat) =>
            `<button type="button" class="cw-chip ${state.category === cat.id ? 'is-active' : ''}" data-cat="${esc(cat.id)}">${esc(cat.label)}</button>`
        ).join('')}
      </div>
      <div class="cw-grid">
        ${
          filtered.length
            ? filtered.map(renderCardTile).join('')
            : '<p class="body">No matching cards found. Clear search or switch bank filter.</p>'
        }
      </div>
    `;
  }

  function renderDevaluations() {
    const allCardEvents = [];
    cards.forEach((c) => {
      (c.changeHistory || []).forEach((h) => {
        allCardEvents.push({ ...h, cardId: c.id, cardName: c.name, bank: c.bank });
      });
    });

    const sourceList = state.radarView === 'live' ? liveDevaluations : allCardEvents;
    const items = sourceList.filter((item) => state.radarBank === 'all' || item.bank === state.radarBank);

    return `
      <div class="cw-toolbar">
        <div class="cw-subtabs" style="margin:0;">
          <button type="button" class="cw-chip ${state.radarView === 'live' ? 'is-active' : ''}" data-radar-view="live">Live Circular Radar (${liveDevaluations.length})</button>
          <button type="button" class="cw-chip ${state.radarView === 'all' ? 'is-active' : ''}" data-radar-view="all">Per-Card Policy Log (${allCardEvents.length})</button>
        </div>
        <select class="cw-select" id="cw-radar-bank" aria-label="Filter Circulars by Bank">
          ${BANKS.map((b) => `<option value="${esc(b)}" ${state.radarBank === b ? 'selected' : ''}>${b === 'all' ? 'All Banks' : esc(b)}</option>`).join('')}
        </select>
        <span class="cw-count">${items.length} Updates</span>
      </div>
      <div class="cw-radar-list">
        ${items
          .map((d) => {
            const sevClass = d.severity === 'critical' ? 'cw-pill--crit' : d.severity === 'high' ? 'cw-pill--warn' : '';
            const cardMatch = cards.find((c) => c.id === d.cardId);
            return `
              <article class="cw-radar-item">
                <div class="cw-radar-item__top">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span class="cw-pill ${sevClass}">${esc(d.severity || d.type || 'Update')}</span>
                    <strong>${esc(d.cardName)}</strong>
                    <span style="color:var(--mute);font-size:13px;">(${esc(d.bank)})</span>
                  </div>
                  <div class="cw-radar-dates">
                    ${d.announcedDate ? `<span>Notice: ${esc(d.announcedDate)}</span>` : ''}
                    ${d.deadline ? `<span>Deadline: ${esc(d.deadline)}</span>` : `<span>Effective: ${esc(d.date)}</span>`}
                  </div>
                </div>
                <h4 style="font-family:var(--display);font-size:15px;">${esc(d.title)}</h4>
                <p style="color:var(--mute);font-size:14px;">${esc(d.summary)}</p>
                <div class="cw-diff">
                  <div class="cw-diff__box"><small>Previous Rule</small>${esc(d.oldValue || '—')}</div>
                  <div class="cw-diff__box"><small>New Enforced Rule</small>${esc(d.newValue || '—')}</div>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
                  <span style="font-size:12px;color:var(--mute);">Source: ${esc(d.officialRef || d.source || 'Issuer Circular')}</span>
                  ${cardMatch ? `<button type="button" class="cw-btn" data-open-card="${esc(cardMatch.id)}">Open Card Dossier →</button>` : ''}
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function renderCompare() {
    const c1 = cards.find((c) => c.id === state.compareIds[0]) || cards[0];
    const c2 = cards.find((c) => c.id === state.compareIds[1]) || cards[1];
    const rows = [
      ['Issuer & Tier', `${c1.bank} · ${c1.tier}`, `${c2.bank} · ${c2.tier}`],
      ['Joining Fee', `₹${inr(c1.joiningFee)}`, `₹${inr(c2.joiningFee)}`],
      ['Annual Fee', formatFee(c1), formatFee(c2)],
      ['Fee Waiver Rule', c1.annualFeeWaiverCondition, c2.annualFeeWaiverCondition],
      ['Reward / Cashback', c1.cashbackRate, c2.cashbackRate],
      ['Point Valuation', c1.rewardPointValue, c2.rewardPointValue],
      ['Forex Markup', `${c1.forexMarkup}%`, `${c2.forexMarkup}%`],
      ['Domestic Lounges/Qtr', String(c1.domesticLoungesPerQuarter), String(c2.domesticLoungesPerQuarter)],
      ['Intl Lounges/Yr', String(c1.internationalLoungesPerYear), String(c2.internationalLoungesPerYear)],
      ['Lounge Spend Gate', c1.loungeSpendCondition, c2.loungeSpendCondition],
      ['Lounge Network', c1.loungeNetwork, c2.loungeNetwork],
      ['Min Monthly Income', `₹${inr(c1.minSalaryMonthly)}`, `₹${inr(c2.minSalaryMonthly)}`],
      ['Min CIBIL Score', `${c1.minCibilScore}+`, `${c2.minCibilScore}+`],
      ['Exclusions', (c1.merchantExclusions || []).join(', '), (c2.merchantExclusions || []).join(', ')],
    ];

    return `
      <div class="cw-compare-selectors">
        <select class="cw-select" id="cw-cmp-a" aria-label="First card to compare">
          ${cards.map((c) => `<option value="${esc(c.id)}" ${c.id === c1.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.bank)})</option>`).join('')}
        </select>
        <button type="button" class="cw-btn cw-btn--gold" id="cw-cmp-swap">⇄ Swap</button>
        <select class="cw-select" id="cw-cmp-b" aria-label="Second card to compare">
          ${cards.map((c) => `<option value="${esc(c.id)}" ${c.id === c2.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.bank)})</option>`).join('')}
        </select>
      </div>
      <div class="cw-compare-previews">
        <div class="cw-compare-preview">
          <img src="${esc(c1.frontImage)}" alt="${esc(c1.name)}">
          <div>
            <span class="cw-card__bank">${esc(c1.bank)}</span>
            <h4 class="cw-card__title">${esc(c1.name)}</h4>
            <button type="button" class="cw-btn" style="margin-top:8px;" data-open-card="${esc(c1.id)}">Inspect Card</button>
          </div>
        </div>
        <div class="cw-compare-preview">
          <img src="${esc(c2.frontImage)}" alt="${esc(c2.name)}">
          <div>
            <span class="cw-card__bank">${esc(c2.bank)}</span>
            <h4 class="cw-card__title">${esc(c2.name)}</h4>
            <button type="button" class="cw-btn" style="margin-top:8px;" data-open-card="${esc(c2.id)}">Inspect Card</button>
          </div>
        </div>
      </div>
      <div class="cw-table-wrap">
        <table class="cw-table">
          <thead>
            <tr><th>Metric</th><th>${esc(c1.name)}</th><th>${esc(c2.name)}</th></tr>
          </thead>
          <tbody>
            ${rows.map(([k, v1, v2]) => `<tr><td>${esc(k)}</td><td>${esc(v1)}</td><td>${esc(v2)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTailor() {
    const t = state.tailor;
    const eligible = cards
      .filter((c) => {
        if (c.status === 'discontinued') return false;
        if (t.ltfOnly && !c.isLifetimeFree) return false;
        if (c.minSalaryMonthly > t.monthlySalary) return false;
        if (c.minCibilScore > t.cibil) return false;
        if (t.focus === 'forex' && c.forexMarkup !== 0 && !(c.tags || []).includes('forex')) return false;
        if (t.focus !== 'all' && t.focus !== 'forex' && !(c.tags || []).includes(t.focus)) return false;
        return true;
      })
      .map((c) => ({ card: c, j: calculateSpendJudgment(c, t.annualSpend) }))
      .sort((a, b) => b.j.netAnnualBenefit - a.j.netAnnualBenefit)
      .slice(0, 8);

    return `
      <div class="cw-split">
        <div class="cw-form-card">
          <h3 class="cw-card__title">Tailor Your Card Profile</h3>
          <div class="cw-field">
            <label>Annual Card Spend <strong>₹${inr(t.annualSpend)}/yr</strong></label>
            <input class="cw-range" id="cw-t-spend" type="range" min="120000" max="3000000" step="60000" value="${t.annualSpend}">
          </div>
          <div class="cw-field">
            <label>Monthly Income <strong>₹${inr(t.monthlySalary)}/mo</strong></label>
            <input class="cw-range" id="cw-t-salary" type="range" min="15000" max="500000" step="10000" value="${t.monthlySalary}">
          </div>
          <div class="cw-field">
            <label>CIBIL Score <strong>${t.cibil}</strong></label>
            <input class="cw-range" id="cw-t-cibil" type="range" min="650" max="850" step="10" value="${t.cibil}">
          </div>
          <div class="cw-field">
            <label>Primary Spending Goal</label>
            <select class="cw-select" id="cw-t-focus">
              <option value="all" ${t.focus === 'all' ? 'selected' : ''}>Maximum Net Value (All-Rounder)</option>
              <option value="travel" ${t.focus === 'travel' ? 'selected' : ''}>Flights, Hotels & Airport Lounges</option>
              <option value="cashback" ${t.focus === 'cashback' ? 'selected' : ''}>Online Shopping Cashback</option>
              <option value="forex" ${t.focus === 'forex' ? 'selected' : ''}>Zero-Forex International Spend</option>
              <option value="upi" ${t.focus === 'upi' ? 'selected' : ''}>UPI Scan & Everyday Pay</option>
              <option value="dining" ${t.focus === 'dining' ? 'selected' : ''}>Dining & Food Delivery</option>
              <option value="fuel" ${t.focus === 'fuel' ? 'selected' : ''}>Fuel & Highway Rewards</option>
            </select>
          </div>
          <label style="display:flex;align-items:center;gap:10px;font-size:13.5px;cursor:pointer;">
            <input type="checkbox" id="cw-t-ltf" ${t.ltfOnly ? 'checked' : ''}> Show Lifetime-Free Cards Only (₹0 Fee)
          </label>
        </div>
        <div class="cw-results-list">
          ${
            eligible.length
              ? eligible
                  .map(
                    ({ card, j }, idx) => `
                <article class="cw-rank-card">
                  <img src="${esc(card.frontImage)}" alt="${esc(card.name)}">
                  <div>
                    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:4px;">
                      <span class="cw-pill">#${idx + 1} Match</span>
                      ${j.isFeeWaived ? '<span class="cw-pill cw-pill--ltf">Fee Waived / ₹0</span>' : ''}
                      ${j.isLoungeUnlocked ? '<span class="cw-pill">Lounge Unlocked</span>' : ''}
                    </div>
                    <h4 class="cw-card__title">${esc(card.name)}</h4>
                    <div class="cw-metric-row">
                      <span>Est. Net Benefit: <strong style="color:var(--gold-hi);">₹${inr(j.netAnnualBenefit)}/yr</strong> (${j.netReturnRate}%)</span>
                      <span>Rewards: <strong>₹${inr(j.grossAnnualRewards)}</strong></span>
                      <span>Net Fee: <strong>₹${inr(j.netAnnualFee)}</strong></span>
                    </div>
                  </div>
                  <div style="display:grid;gap:8px;">
                    <button type="button" class="cw-btn cw-btn--gold" data-open-card="${esc(card.id)}">Inspect</button>
                    <button type="button" class="cw-btn" data-cmp-card="${esc(card.id)}">Compare</button>
                  </div>
                </article>
              `
                  )
                  .join('')
              : '<div class="cw-panel"><p class="body">No active cards match your current salary/CIBIL filter. Try adjusting sliders.</p></div>'
          }
        </div>
      </div>
    `;
  }

  function renderTravel() {
    const intl = state.travel.intlSpend;
    const stdBankFee = Math.round(intl * 0.0413); // 3.5% markup + 18% GST
    const zeroForexCards = cards.filter((c) => c.forexMarkup === 0);
    const topTravelIds = ['hdfc-infinia-metal', 'amex-platinum', 'hdfc-diners-black', 'axis-atlas', 'scapia-federal', 'slice-upi', 'hdfc-regalia-gold'];
    const travelCards = topTravelIds.map((id) => cards.find((c) => c.id === id)).filter(Boolean);

    return `
      <div class="cw-split">
        <div class="cw-form-card">
          <h3 class="cw-card__title">International & Zero-Forex Estimator</h3>
          <div class="cw-field">
            <label>Planned Overseas Spend <strong>₹${inr(intl)}</strong></label>
            <input class="cw-range" id="cw-tr-spend" type="range" min="25000" max="1000000" step="25000" value="${intl}">
          </div>
          <div class="co-info-box">
            <small>Standard 3.5% + 18% GST Card Fee</small>
            <p style="color:#fca5a5;font-weight:700;font-size:18px;">₹${inr(stdBankFee)} lost in markup</p>
          </div>
          <div class="co-info-box">
            <small>With a 0% Forex Cardopt Pick</small>
            <p style="color:#86efac;font-weight:700;font-size:18px;">₹${inr(stdBankFee)} saved immediately</p>
          </div>
          <div>
            <small style="display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--gold-hi);margin-bottom:8px;">All 0% Forex Markup Cards (${zeroForexCards.length})</small>
            <div style="display:grid;gap:8px;">
              ${zeroForexCards
                .map(
                  (c) => `
                  <button type="button" class="cw-btn" style="justify-content:space-between;width:100%;" data-open-card="${esc(c.id)}">
                    <span>${esc(c.name)}</span>
                    <span style="color:var(--gold-hi);">${formatFee(c)}</span>
                  </button>`
                )
                .join('')}
            </div>
          </div>
        </div>
        <div class="cw-results-list">
          ${travelCards
            .map(
              (c) => `
            <article class="cw-rank-card">
              <img src="${esc(c.frontImage)}" alt="${esc(c.name)}">
              <div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                  <span class="cw-pill ${c.forexMarkup === 0 ? 'cw-pill--ltf' : ''}">${esc(c.forexMarkup)}% Forex</span>
                  <span class="cw-pill">${esc(c.domesticLoungesPerQuarter)} Dom / ${esc(c.internationalLoungesPerYear)} Intl</span>
                </div>
                <h4 class="cw-card__title">${esc(c.name)}</h4>
                <p style="color:var(--mute);font-size:13px;margin-top:4px;">${esc(c.headlineBenefit)}</p>
                <p style="color:var(--gold-hi);font-size:12px;margin-top:4px;">Lounge Gate: ${esc(c.loungeSpendCondition)}</p>
              </div>
              <button type="button" class="cw-btn cw-btn--gold" data-open-card="${esc(c.id)}">Details</button>
            </article>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  }

  function renderCalculator() {
    const c = cards.find((x) => x.id === state.calc.cardId) || cards[0];
    const spends = {
      onlineShopping: state.calc.onlineShopping,
      flightsHotels: state.calc.flightsHotels,
      dining: state.calc.dining,
      grocery: state.calc.grocery,
      fuel: state.calc.fuel,
      utilities: state.calc.utilities,
      offline: state.calc.offline,
    };
    const res = calculateMonthlyYield(c, spends);

    const fields = [
      ['onlineShopping', 'Online Shopping (Amazon / Flipkart)'],
      ['flightsHotels', 'Flights & Hotels'],
      ['dining', 'Dining & Food Delivery'],
      ['grocery', 'Grocery & Supermarkets'],
      ['fuel', 'Fuel'],
      ['utilities', 'Utilities & Bills'],
      ['offline', 'Offline / UPI QR'],
    ];

    return `
      <div class="cw-split">
        <div class="cw-form-card">
          <div class="cw-field">
            <label>Select Card to Simulate</label>
            <select class="cw-select" id="cw-calc-card">
              ${cards.map((card) => `<option value="${esc(card.id)}" ${card.id === c.id ? 'selected' : ''}>${esc(card.name)} (${esc(card.bank)})</option>`).join('')}
            </select>
          </div>
          ${fields
            .map(
              ([k, label]) => `
            <div class="cw-field">
              <label>${label} <strong>₹${inr(spends[k])}/mo</strong></label>
              <input class="cw-range" data-calc-field="${k}" type="range" min="0" max="100000" step="1000" value="${spends[k]}">
            </div>
          `
            )
            .join('')}
        </div>
        <div style="display:grid;gap:16px;">
          <div class="cw-compare-preview">
            <img src="${esc(c.frontImage)}" alt="${esc(c.name)}">
            <div>
              <span class="cw-card__bank">${esc(c.bank)}</span>
              <h3 class="cw-card__title">${esc(c.name)}</h3>
              <p style="color:var(--mute);font-size:13px;margin-top:4px;">Total Annual Spend: ₹${inr(res.totalAnnualSpend)} (₹${inr(res.quarterlySpend)}/qtr)</p>
            </div>
          </div>
          <div class="co-info-grid">
            <div class="co-info-box"><small>Monthly Cash Value</small><p style="font-family:var(--display);font-size:24px;color:var(--gold-hi);">₹${inr(res.monthlyCashbackRupees)}</p></div>
            <div class="co-info-box"><small>Net Annual Profit (After Fee+GST)</small><p style="font-family:var(--display);font-size:24px;color:#86efac;">₹${inr(res.netAnnualValue)}</p></div>
            <div class="co-info-box"><small>Effective Return Rate</small><p style="font-size:18px;font-weight:700;">${res.effectiveRate}% net yield</p></div>
            <div class="co-info-box"><small>Fee & Lounge Thresholds</small><p>Fee: ${res.isFeeWaived ? 'Waived / ₹0' : `₹${inr(res.feePlusGst)} incl. GST`}<br>Lounge Gate: ${res.isLoungeUnlocked ? 'Unlocked ✓' : 'Spend Gate Not Met / N/A'}</p></div>
          </div>
          <div class="co-info-box">
            <small>Card Rules Applied</small>
            <p>${esc(c.cashbackRate)} · ${esc(c.rewardPointValue)}<br><strong>Capping:</strong> ${esc(c.cappingDetails)}</p>
          </div>
        </div>
      </div>
    `;
  }

  function renderWallet() {
    const saved = cards.filter((c) => state.walletIds.includes(c.id));
    const totalFees = saved.reduce((s, c) => s + (c.isLifetimeFree ? 0 : c.annualFee), 0);
    const totalDom = saved.reduce((s, c) => s + (typeof c.domesticLoungesPerQuarter === 'number' ? c.domesticLoungesPerQuarter : 0), 0);
    const zeroForex = saved.filter((c) => c.forexMarkup === 0).length;
    const alerts = saved.filter((c) => c.recentChangeAlert);

    return `
      <div class="cw-kpis" style="margin-bottom:24px;max-width:100%;">
        <div class="cw-kpi"><span>Saved Cards</span><strong>${saved.length}</strong></div>
        <div class="cw-kpi"><span>Total Annual Fees</span><strong>₹${inr(totalFees)}</strong></div>
        <div class="cw-kpi"><span>Dom. Lounges/Qtr</span><strong>${totalDom}</strong></div>
        <div class="cw-kpi"><span>0% Forex Ready</span><strong>${zeroForex}</strong></div>
      </div>
      ${
        alerts.length
          ? `<div class="cw-radar-item" style="margin-bottom:20px;"><strong>Active Alerts on Your Saved Cards (${alerts.length}):</strong> ${alerts
              .map((c) => `<span class="cw-pill cw-pill--warn">${esc(c.name)}: ${esc(c.recentChangeAlert.badge)}</span>`)
              .join(' ')}</div>`
          : ''
      }
      <div class="cw-grid">
        ${
          saved.length
            ? saved.map(renderCardTile).join('')
            : '<p class="body">Your Wallet is empty. Click ☆ on any card in Explorer to save it locally.</p>'
        }
      </div>
    `;
  }

  function renderAI() {
    const prompts = [
      'How many points on ₹10,000 Scapia spend?',
      'Which cards have 0% forex?',
      'Compare Amex Platinum vs HDFC Diners Black',
      'Latest credit card devaluations',
      'slice UPI Credit Card benefits',
    ];
    return `
      <div class="cw-ai-box">
        <div class="cw-chips" style="margin-bottom:0;">
          ${prompts.map((p) => `<button type="button" class="cw-chip" data-ai-prompt="${esc(p)}">${esc(p)}</button>`).join('')}
        </div>
        <div class="cw-ai-messages" id="cw-ai-log">
          ${state.aiMessages
            .map(
              (m) =>
                `<div class="cw-msg cw-msg--${m.sender}">${m.sender === 'ai' ? formatMdInline(m.text) : esc(m.text)}</div>`
            )
            .join('')}
        </div>
        <form class="cw-ai-form" id="cw-ai-form">
          <input class="cw-input" id="cw-ai-input" type="text" placeholder="Ask about fees, points math, forex, or card comparisons..." required>
          <button type="submit" class="cw-btn cw-btn--gold">Ask Cardopt AI →</button>
        </form>
      </div>
    `;
  }

  function render() {
    const tabs = [
      { id: 'explorer', label: 'Explore Cards', badge: cards.length },
      { id: 'devaluations', label: 'Devaluations', badge: liveDevaluations.length },
      { id: 'compare', label: 'Compare' },
      { id: 'tailor', label: 'Tailor Card' },
      { id: 'travel', label: '0% Forex & Travel' },
      { id: 'calculator', label: 'Calculator' },
      { id: 'wallet', label: 'My Wallet', badge: state.walletIds.length },
      { id: 'ai', label: 'AI Advisor' },
    ];

    let bodyHtml = '';
    if (state.activeTab === 'explorer') bodyHtml = renderExplorer();
    else if (state.activeTab === 'devaluations') bodyHtml = renderDevaluations();
    else if (state.activeTab === 'compare') bodyHtml = renderCompare();
    else if (state.activeTab === 'tailor') bodyHtml = renderTailor();
    else if (state.activeTab === 'travel') bodyHtml = renderTravel();
    else if (state.activeTab === 'calculator') bodyHtml = renderCalculator();
    else if (state.activeTab === 'wallet') bodyHtml = renderWallet();
    else if (state.activeTab === 'ai') bodyHtml = renderAI();

    root.innerHTML = `
      <div class="wrap">
        <div class="cw-head">
          <div>
            <p class="eyebrow"><b>07</b> Card Intelligence</p>
            <h2 class="statement">Compare, <em class="hl-word">tailor</em> &amp; audit every <span>card.</span></h2>
          </div>
          <div class="cw-kpis">
            <div class="cw-kpi"><span>Cards</span><strong>${cards.length}</strong></div>
            <div class="cw-kpi"><span>Audits</span><strong>${benefitAudits.length}</strong></div>
            <div class="cw-kpi"><span>Live Alerts</span><strong>${liveDevaluations.length}</strong></div>
            <div class="cw-kpi"><span>0% Forex</span><strong>${cards.filter((c) => c.forexMarkup === 0).length}</strong></div>
          </div>
        </div>

        <div class="cw-tabs" role="tablist" aria-label="Card Intelligence Modules">
          ${tabs
            .map(
              (t) =>
                `<button type="button" role="tab" aria-selected="${state.activeTab === t.id}" class="cw-tab ${state.activeTab === t.id ? 'is-active' : ''}" data-tab="${t.id}">
                  <span>${esc(t.label)}</span>
                  ${t.badge !== undefined ? `<span class="cw-tab__badge">${t.badge}</span>` : ''}
                </button>`
            )
            .join('')}
        </div>

        <div class="cw-panel">${bodyHtml}</div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    root.querySelectorAll('[data-tab]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        render();
      })
    );
    root.querySelectorAll('[data-open-card]').forEach((el) =>
      el.addEventListener('click', () => openCardModal(el.dataset.openCard))
    );
    root.querySelectorAll('[data-cmp-card]').forEach((el) =>
      el.addEventListener('click', () => toggleCompare(el.dataset.cmpCard))
    );
    root.querySelectorAll('[data-save-card]').forEach((el) =>
      el.addEventListener('click', () => toggleWallet(el.dataset.saveCard))
    );

    // Explorer controls
    const searchEl = document.getElementById('cw-search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        state.search = e.target.value;
        render();
        const next = document.getElementById('cw-search');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }
    document.getElementById('cw-bank-select')?.addEventListener('change', (e) => {
      state.bank = e.target.value;
      render();
    });
    root.querySelectorAll('[data-cat]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.category = btn.dataset.cat;
        render();
      })
    );

    // Devaluations controls
    root.querySelectorAll('[data-radar-view]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.radarView = btn.dataset.radarView;
        render();
      })
    );
    document.getElementById('cw-radar-bank')?.addEventListener('change', (e) => {
      state.radarBank = e.target.value;
      render();
    });

    // Compare controls
    document.getElementById('cw-cmp-a')?.addEventListener('change', (e) => {
      state.compareIds = [e.target.value, state.compareIds[1]];
      render();
    });
    document.getElementById('cw-cmp-b')?.addEventListener('change', (e) => {
      state.compareIds = [state.compareIds[0], e.target.value];
      render();
    });
    document.getElementById('cw-cmp-swap')?.addEventListener('click', () => {
      state.compareIds = [state.compareIds[1], state.compareIds[0]];
      render();
    });

    // Tailor controls (update label live on drag, re-render ranked cards on change or preserve active slider)
    const bindRange = (selector, getSetter, renderTarget) => {
      const el = document.querySelector(selector);
      if (!el) return;
      el.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        getSetter(val);
        const strong = e.target.closest('.cw-field')?.querySelector('label strong');
        if (strong) {
          strong.textContent = selector.includes('cibil')
            ? String(val)
            : selector.includes('tr-spend')
            ? `₹${inr(val)}`
            : selector.includes('salary')
            ? `₹${inr(val)}/mo`
            : `₹${inr(val)}/yr`;
        }
      });
      el.addEventListener('change', renderTarget);
    };

    bindRange('#cw-t-spend', (v) => { state.tailor.annualSpend = v; }, render);
    bindRange('#cw-t-salary', (v) => { state.tailor.monthlySalary = v; }, render);
    bindRange('#cw-t-cibil', (v) => { state.tailor.cibil = v; }, render);
    document.getElementById('cw-t-focus')?.addEventListener('change', (e) => {
      state.tailor.focus = e.target.value;
      render();
    });
    document.getElementById('cw-t-ltf')?.addEventListener('change', (e) => {
      state.tailor.ltfOnly = e.target.checked;
      render();
    });

    // Travel control
    bindRange('#cw-tr-spend', (v) => { state.travel.intlSpend = v; }, render);

    // Calculator controls
    document.getElementById('cw-calc-card')?.addEventListener('change', (e) => {
      state.calc.cardId = e.target.value;
      render();
    });
    root.querySelectorAll('[data-calc-field]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        state.calc[e.target.dataset.calcField] = val;
        const strong = e.target.closest('.cw-field')?.querySelector('label strong');
        if (strong) strong.textContent = `₹${inr(val)}/mo`;
      });
      inp.addEventListener('change', render);
    });

    // AI Advisor controls
    const sendAi = (q) => {
      const trimmed = q.trim();
      if (!trimmed) return;
      state.aiMessages.push({ sender: 'user', text: trimmed });
      state.aiMessages.push({ sender: 'ai', text: getAIResponse(trimmed) });
      render();
      const log = document.getElementById('cw-ai-log');
      if (log) log.scrollTop = log.scrollHeight;
    };
    document.getElementById('cw-ai-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('cw-ai-input');
      if (inp) sendAi(inp.value);
    });
    root.querySelectorAll('[data-ai-prompt]').forEach((btn) =>
      btn.addEventListener('click', () => sendAi(btn.dataset.aiPrompt))
    );
  }

  render();
})();
