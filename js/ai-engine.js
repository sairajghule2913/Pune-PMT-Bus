import { ROUTES, NEARBY_STOPS, PASS_OPTIONS, METRO_LINES, ALL_STOPS, findConnectingRoutes } from '../data/routes.js';

const STOP_ALIASES = [
  ['wagholi', 'Wagholi'],
  ['satav', 'Satav High School'],
  ['bsiotr', 'BSIOTR'],
  ['ubale', 'Ubale Nagar'],
  ['kesnand', 'Kesnand'],
  ['decathlon', 'Decathlon'],
  ['kharadi', 'Kharadi'],
  ['viman nagar', 'Viman Nagar'],
  ['chandan nagar', 'Chandan Nagar'],
  ['kalyani nagar', 'Kalyani Nagar'],
  ['magarpatta', 'Magarpatta'],
  ['hadapsar', 'Hadapsar'],
  ['yerwada', 'Yerwada'],
  ['pune station', 'Pune Station'],
  ['railway', 'Pune Station'],
  ['camp', 'Camp'],
  ['mg road', 'MG Road'],
  ['swargate', 'Swargate'],
  ['shivajinagar', 'Shivajinagar'],
  ['shivaji nagar', 'Shivajinagar'],
  ['deccan', 'Deccan'],
  ['jm road', 'JM Road'],
  ['kothrud', 'Kothrud'],
  ['karve', 'Karve'],
  ['katraj', 'Katraj'],
  ['bibwewadi', 'Bibwewadi'],
  ['fatimanagar', 'Fatimanagar'],
  ['university', 'Pune University'],
  ['aundh', 'Aundh'],
  ['baner', 'Baner'],
  ['balewadi', 'Balewadi'],
  ['wakad', 'Wakad'],
  ['hinjewadi', 'Hinjewadi'],
  ['pimpri', 'Pimpri'],
  ['chinchwad', 'Chinchwad'],
  ['nigdi', 'Bhakti Shakti'],
  ['bhakti shakti', 'Bhakti Shakti'],
  ['dapodi', 'Dapodi'],
  ['wakdewadi', 'Wakdewadi'],
  ['ruby hall', 'Ruby Hall'],
];

function extractStops(text) {
  const lower = text.toLowerCase();
  const hits = [];
  for (const [alias, canonical] of STOP_ALIASES) {
    const idx = lower.indexOf(alias);
    if (idx !== -1 && !hits.some((h) => h.canonical === canonical)) {
      hits.push({ idx, canonical });
    }
  }
  hits.sort((a, b) => a.idx - b.idx);
  return hits.map((h) => h.canonical);
}

function extractRouteNumber(text) {
  const m = text.match(/\b(328|336|159|167|98|753f|753|135|115p|115|103|24)\b/i);
  if (!m) return null;
  const key = m[1].toUpperCase();
  return ROUTES.find((r) => r.number.toUpperCase() === key || r.number.toUpperCase().startsWith(key)) || null;
}

function buildSystemContext() {
  const routeSummary = ROUTES.map(
    (r) => `${r.number} (${r.badgeLabel}): ${r.from} -> ${r.to}, First ${r.firstBus}, Last ${r.lastBus}, Every ${r.frequencyMin}m, Fare ₹${r.fareSlab[0]}-₹${r.fareSlab[r.fareSlab.length - 1]}, Stops: ${r.stops.join(' -> ')}`
  ).join('\n');
  return `You are PuneBus AI, a helpful transit assistant for Pune bus commuters (demo dataset, not official live GPS). Answer concisely using this data. Include bus numbers, stops, timings, and ₹ fares when relevant.\n\nRoutes:\n${routeSummary}\n\nDaily Passes: PMC & PCMC ₹70/day, All Route ₹150/day.\nMetro: Aqua Line (Vanaz-Ramwadi) & Purple Line (PCMC-Swargate), ₹10-₹35.`;
}

function localizeHeading(lang, en, mr, hi) {
  if (lang === 'mr') return mr;
  if (lang === 'hi') return hi;
  return en;
}

export async function askTransitAI(message, lang = 'en', apiKey = '') {
  const trimmed = message.trim();
  if (!trimmed) {
    return {
      text: localizeHeading(
        lang,
        'Ask me about any Pune bus number, route, stop timing, or ticket fare!',
        'कोणत्याही पुणे बस नंबर, मार्ग, वेळ किंवा तिकीट भाड्याबद्दल विचारा!',
        'किसी भी पुणे बस नंबर, रूट, समय या टिकट किराए के बारे में पूछें!'
      ),
      actions: [],
    };
  }

  // Optional live Gemini API if user supplied a key in settings
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const langInstruction = lang === 'mr' ? 'Reply in Marathi.' : lang === 'hi' ? 'Reply in Hindi.' : 'Reply in English.';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: `${buildSystemContext()}\n${langInstruction}` }] },
            contents: [{ role: 'user', parts: [{ text: trimmed }] }],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          const matchedRoute = extractRouteNumber(trimmed);
          const actions = [];
          if (matchedRoute) {
            actions.push({ label: `Book Bus ${matchedRoute.number}`, type: 'book_route', route: matchedRoute.number });
            actions.push({ label: 'Show on Map', type: 'show_map', route: matchedRoute.number });
          }
          return { text: reply, actions, source: 'Gemini AI' };
        }
      }
    } catch {
      // Gracefully fall back to local smart engine
    }
  }

  return localTransitReply(trimmed, lang);
}

function localTransitReply(text, lang) {
  const lower = text.toLowerCase();
  const route = extractRouteNumber(text);
  const stops = extractStops(text);

  // 1. Daily pass / break-even queries
  if (lower.includes('pass') || lower.includes('पास') || lower.includes('unlimited') || lower.includes('worth')) {
    const pmc = PASS_OPTIONS[0];
    const all = PASS_OPTIONS[1];
    return {
      text: localizeHeading(
        lang,
        `**Daily Pass Options:**\n• **${pmc.label}:** ₹${pmc.price.toFixed(1)}/day — ${pmc.desc}\n• **${all.label}:** ₹${all.price.toFixed(1)}/day — ${all.desc}\n\n💡 **AI Tip:** If you take **3+ trips** of ₹25+ today (e.g., Wagholi ↔ Swargate + local hop), the **₹70 PMC & PCMC pass** saves you money immediately! Carry a valid ID matching the last 4 digits of your Aadhaar/PAN.`,
        `**दैनिक पास पर्याय:**\n• **PMC & PCMC पास:** ₹${pmc.price.toFixed(1)}/दिवस — मर्यादांमधील सर्व बस प्रवास\n• **All Route पास:** ₹${all.price.toFixed(1)}/दिवस — सर्व मार्गांवर अमर्याद प्रवास\n\n💡 **टीप:** दिवसात 3 पेक्षा जास्त ₹25+ प्रवास असल्यास **₹70 पास** फायदेशीर ठरतो!`,
        `**डेली पास विकल्प:**\n• **PMC & PCMC पास:** ₹${pmc.price.toFixed(1)}/दिन — शहर सीमा में अनलिमिटेड यात्रा\n• **All Route पास:** ₹${all.price.toFixed(1)}/दिन — सभी रूट पर अनलिमिटेड यात्रा\n\n💡 **टिप:** अगर आप आज ₹25+ की 3 या ज्यादा यात्रा करते हैं, तो **₹70 पास** से पैसे बचते हैं!`
      ),
      actions: [{ label: 'Open Daily Pass', type: 'open_pass' }],
      source: 'Smart Local AI',
    };
  }

  // 2. Metro queries
  if (lower.includes('metro') || lower.includes('मेट्रो') || lower.includes('ramwadi')) {
    const lines = METRO_LINES.map((m) => `• **${m.name}** (${m.fareRange}, ${m.freq})\n  Feeder: ${m.feederBus}`).join('\n');
    return {
      text: localizeHeading(
        lang,
        `**Pune Metro + Bus Connections:**\n${lines}\n\nAsk me *"Wagholi to Pune Station"* to pair a feeder bus with Metro!`,
        `**पुणे मेट्रो + बस कनेक्शन:**\n${lines}`,
        `**पुणे मेट्रो + बस कनेक्शन:**\n${lines}`
      ),
      actions: [{ label: 'Open Metro Ticket', type: 'open_metro' }],
      source: 'Smart Local AI',
    };
  }

  // 3. Electric / AC bus queries
  if (lower.includes('ev') || lower.includes('e-bus') || lower.includes('electric') || lower.includes('ac bus')) {
    const evs = ROUTES.filter((r) => r.type === 'ev');
    const list = evs.map((r) => `• **Bus ${r.number}** (${r.from} → ${r.to}) — Every ${r.frequencyMin} min | ₹${r.fareSlab[0]}–₹${r.fareSlab[r.fareSlab.length - 1]}`).join('\n');
    return {
      text: `**AC Electric Buses (Green Pins on Map):**\n${list}\n\nThese buses usually have lower noise, smoother rides, and live AC comfort.`,
      actions: evs.slice(0, 2).map((r) => ({ label: `Track ${r.number}`, type: 'show_map', route: r.number })),
      source: 'Smart Local AI',
    };
  }

  // 4. Two-stop trip planning (Origin -> Destination)
  if (stops.length >= 2) {
    const origin = stops[0];
    const dest = stops[1];
    const { direct, transfers } = findConnectingRoutes(origin, dest);
    if (direct.length > 0) {
      const lines = direct.slice(0, 3).map(
        (d) =>
          `• **Bus ${d.route.number}** (${d.route.badgeLabel})\n  ${d.from} → ${d.to} (${d.stopsCount} stops)\n  Fare: **₹${d.fare}** | Every ${d.route.frequencyMin} min | Crowd: ${d.route.crowd}`
      ).join('\n\n');
      const best = direct[0];
      return {
        text: localizeHeading(
          lang,
          `**Best Routes from ${origin} to ${dest}:**\n\n${lines}\n\n*First bus around ${best.route.firstBus}, last bus ${best.route.lastBus}.*`,
          `**${origin} ते ${dest} साठी सर्वोत्तम मार्ग:**\n\n${lines}`,
          `**${origin} से ${dest} के लिए बेस्ट रूट:**\n\n${lines}`
        ),
        actions: [
          { label: `Book Bus ${best.route.number} (₹${best.fare})`, type: 'book_route', route: best.route.number },
          { label: 'Track on Map', type: 'show_map', route: best.route.number },
        ],
        source: 'Smart Local AI',
      };
    }
    if (transfers.length > 0) {
      const t = transfers[0];
      return {
        text: `**Suggested 1-Transfer Route (${origin} → ${dest}):**\n1. Take **Bus ${t.first.number}** from **${t.from}** to **${t.hub}**\n2. Change to **Bus ${t.second.number}** to **${t.to}**\n\nEstimated Total Fare: **₹${t.totalFare}** (consider the **₹70 Daily Pass** if returning today!)`,
        actions: [
          { label: `Book Bus ${t.first.number}`, type: 'book_route', route: t.first.number },
          { label: 'View ₹70 Pass', type: 'open_pass' },
        ],
        source: 'Smart Local AI',
      };
    }
    return {
      text: `I couldn't find a direct demo route between **${origin}** and **${dest}**. Try connecting through **Pune Station**, **Swargate**, or **Shivajinagar** — or ask about a specific bus number like **159**, **336**, **98**, or **167**.`,
      actions: [{ label: 'Open Timetable', type: 'open_timetable' }],
      source: 'Smart Local AI',
    };
  }

  // 5. Single specific route number
  if (route) {
    return {
      text: `**Bus ${route.number} — ${route.name}** (${route.badgeLabel})\n• **Route:** ${route.from} → ${route.to}\n• **Timings:** ${route.firstBus} to ${route.lastBus} (every **${route.frequencyMin} min**)\n• **Fare Range:** **₹${route.fareSlab[0]} – ₹${route.fareSlab[route.fareSlab.length - 1]}** (Half: 50%)\n• **Travel Time:** ~${route.durationMin} min (${route.distanceKm} km) | Crowd: **${route.crowd}**\n• **Stops:** ${route.stops.join(' → ')}`,
      actions: [
        { label: `Book Ticket (${route.number})`, type: 'book_route', route: route.number },
        { label: 'Show on Live Map', type: 'show_map', route: route.number },
      ],
      source: 'Smart Local AI',
    };
  }

  // 6. Near me / next bus queries
  if (lower.includes('near') || lower.includes('next') || lower.includes('now') || lower.includes('timing') || lower.includes('time') || lower.includes('वेळ') || lower.includes('समय')) {
    const satav = NEARBY_STOPS[0];
    const nextList = satav.arrivals
      .slice(0, 4)
      .map((a) => `• **${a.route}** → ${a.dest} — **${a.eta}** (${a.crowd} crowd)`)
      .join('\n');
    return {
      text: `**Next Buses at ${satav.name} (${satav.distanceM} m):**\n${nextList}\n\n*Tip: Green bus **159** is an AC E-Bus heading toward Swargate.*`,
      actions: [
        { label: 'Open Live Map', type: 'show_map', route: '159' },
        { label: 'View Timetable', type: 'open_timetable' },
      ],
      source: 'Smart Local AI',
    };
  }

  // 7. Fare general query
  if (lower.includes('fare') || lower.includes('cost') || lower.includes('price') || lower.includes('ticket') || lower.includes('भाडे') || lower.includes('किराया')) {
    return {
      text: `**Typical Pune Bus Ticket Fares (Demo Slab):**\n• Short hop (1–2 stops): **₹5 – ₹10**\n• Medium (3–5 stops): **₹15 – ₹25**\n• Cross-city (Wagholi → Swargate/Nigdi): **₹30 – ₹50**\n• **Half Ticket:** ~50% of full fare\n• **Daily Pass:** ₹70 (PMC & PCMC) | ₹150 (All Route)\n\nAsk *"Wagholi to Swargate fare"* for an exact route estimate!`,
      actions: [
        { label: 'Book Bus Ticket', type: 'open_ticket' },
        { label: 'Daily Pass Calculator', type: 'open_pass' },
      ],
      source: 'Smart Local AI',
    };
  }

  // 8. Default / Greeting
  return {
    text: localizeHeading(
      lang,
      `Namaste! I'm **PuneBus AI**.\n\nTry asking:\n• *"Wagholi to Swargate"* — routes, time & fare\n• *"Bus 336 timing"* — full stops & schedule\n• *"Next bus near me"* — live stop ETAs\n• *"Is the ₹70 daily pass worth it?"*\n• *"Show AC electric buses"*`,
      `नमस्कार! मी **PuneBus AI** आहे.\n\nतुम्ही विचारू शकता:\n• *"Wagholi to Swargate"* — मार्ग आणि भाडे\n• *"Bus 336 timing"* — सर्व थांबे व वेळ\n• *"Next bus near me"* — जवळची बस\n• *"Daily pass price"* — पास माहिती`,
      `नमस्ते! मैं **PuneBus AI** हूँ।\n\nआप पूछ सकते हैं:\n• *"Wagholi to Swargate"* — रूट और किराया\n• *"Bus 336 timing"* — सभी स्टॉप और समय\n• *"Next bus near me"* — नजदीकी बस\n• *"Daily pass price"* — पास जानकारी`
    ),
    actions: [
      { label: 'Wagholi → Swargate', type: 'ask', query: 'Wagholi to Swargate' },
      { label: 'Bus 336 Timing', type: 'ask', query: 'Bus 336 timing' },
      { label: 'Next Bus Near Me', type: 'ask', query: 'Next bus near me' },
    ],
    source: 'Smart Local AI',
  };
}
