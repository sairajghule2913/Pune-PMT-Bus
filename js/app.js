import {
  NEARBY_STOPS,
  ROUTES,
  PASS_OPTIONS,
  FARE_QUICK_PICKS,
  METRO_LINES,
  calculateFareByStops,
} from '../data/routes.js';
import { askTransitAI } from './ai-engine.js';
import { LiveTransitMap } from './map.js';

const STORAGE_TICKETS = 'punebus_ai_tickets_v1';
const STORAGE_PASSES = 'punebus_ai_passes_v1';
const STORAGE_APIKEY = 'punebus_ai_gemini_key';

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
    // ignore storage quota errors
  }
}

const mapEngine = new LiveTransitMap();

const state = {
  screen: 'home', // home | buses | help | ticket | pass | view_ticket | view_pass | timetable | metro
  nearFetching: true,
  nearExpanded: false,
  lang: 'en',
  apiKey: localStorage.getItem(STORAGE_APIKEY) || '',
  showApiModal: false,
  toast: '',
  countdownSec: 296, // 04:56
  // Ticket form state
  ticketRoute: ROUTES[0].number,
  ticketStart: ROUTES[0].stops[0],
  ticketEnd: ROUTES[0].stops[ROUTES[0].stops.length - 1],
  ticketMode: 'fare', // fare | stop
  ticketUnitFare: 15,
  ticketFull: 1,
  ticketHalf: 0,
  // Daily pass state
  passId: 'pmc_pcmc',
  passIdDigits: '',
  // Persisted digital tickets/passes
  tickets: loadJson(STORAGE_TICKETS, []),
  passes: loadJson(STORAGE_PASSES, []),
  // Timetable search
  timetableQuery: '',
  // Map filter
  mapFilter: '',
  // AI Chat
  chatBusy: false,
  chatDraft: '',
  chatMessages: [
    {
      role: 'bot',
      text: 'Namaste! I am **PuneBus AI**.\nAsk me about bus numbers, timings, stops, ticket fares, AC E-Buses, or whether a Daily Pass saves you money.',
      source: 'Smart Local AI',
      actions: [
        { label: 'Wagholi → Swargate', type: 'ask', query: 'Wagholi to Swargate' },
        { label: 'Bus 159 (E-Bus)', type: 'ask', query: 'Bus 159 timing' },
        { label: 'Is ₹70 pass worth it?', type: 'ask', query: 'Is the daily pass worth it?' },
      ],
    },
  ],
};

function formatDateHeader() {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const timePart = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return `${datePart} | ${timePart}`;
}

function formatCountdown(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatChatMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function fakeQrSvg(seedText) {
  let seed = 0;
  for (let i = 0; i < seedText.length; i++) seed = (seed * 31 + seedText.charCodeAt(i)) >>> 0;
  const cells = [];
  const size = 15;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const corner = (r < 4 && c < 4) || (r < 4 && c > size - 5) || (r > size - 5 && c < 4);
      const val = ((seed + r * 17 + c * 31 + r * c) % 3) === 0;
      if (corner || val) {
        cells.push(`<rect x="${c * 6}" y="${r * 6}" width="5.2" height="5.2" rx="0.6" fill="#111827"/>`);
      }
    }
  }
  return `<svg viewBox="0 0 ${size * 6} ${size * 6}" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">${cells.join('')}</svg>`;
}

function showToast(msg) {
  state.toast = msg;
  document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
  setTimeout(() => {
    if (state.toast === msg) {
      state.toast = '';
      document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
    }
  }, 2400);
}

function getSelectedRoute() {
  return ROUTES.find((r) => r.number === state.ticketRoute) || ROUTES[0];
}

function getTicketPricing() {
  const route = getSelectedRoute();
  const unitFull = state.ticketMode === 'fare' ? state.ticketUnitFare : calculateFareByStops(route, state.ticketStart, state.ticketEnd);
  const unitHalf = Math.ceil(unitFull / 2);
  const total = state.ticketFull * unitFull + state.ticketHalf * unitHalf;
  return { unitFull, unitHalf, total };
}

function navigate(screen, opts = {}) {
  state.screen = screen;
  if (opts.route) {
    const r = ROUTES.find((rt) => rt.number === opts.route);
    if (r) {
      state.ticketRoute = r.number;
      state.ticketStart = r.stops[0];
      state.ticketEnd = r.stops[r.stops.length - 1];
      state.ticketUnitFare = r.fareSlab[Math.min(1, r.fareSlab.length - 1)] || 15;
    }
  }
  if (screen === 'ticket' || screen === 'pass') {
    state.countdownSec = 296;
  }
  if (opts.mapFilter !== undefined) {
    state.mapFilter = opts.mapFilter;
    mapEngine.setFilter(opts.mapFilter);
  }
  document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
}

function renderBrandSvg() {
  return `
    <svg width="34" height="34" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
      <circle cx="20" cy="20" r="18" fill="none" stroke="#b91c1c" stroke-width="1.6" stroke-dasharray="3 2"/>
      <circle cx="20" cy="20" r="13.5" fill="#fef2f2" stroke="#1d8f3f" stroke-width="1.5"/>
      <text x="20" y="18.5" text-anchor="middle" font-size="6.4" font-weight="800" fill="#b91c1c">PUNE</text>
      <text x="20" y="25.5" text-anchor="middle" font-size="6.0" font-weight="800" fill="#1d8f3f">BUS AI</text>
    </svg>
  `;
}

function renderHome() {
  const stop = NEARBY_STOPS[0];
  const arrivalsToShow = state.nearExpanded ? stop.arrivals : stop.arrivals.slice(0, 3);

  const nearCardContent = state.nearFetching
    ? `
      <div class="near-card-head">
        <div class="stop-title-wrap">
          <span class="bus-circle-ico">${iconBus(14)}</span>
          <span>Fetching...</span>
        </div>
        <span class="dir-diamond"><span>↱</span></span>
      </div>
      <button class="see-more-bar" data-action="expand-near">See More Buses</button>
    `
    : `
      <div class="near-card-head">
        <div class="stop-title-wrap">
          <span class="bus-circle-ico">${iconBus(14)}</span>
          <span>${escapeHtml(stop.name)}</span>
        </div>
        <div class="stop-dist-wrap">
          <span>${stop.distanceM} m</span>
          <span class="dir-diamond"><span>↱</span></span>
        </div>
      </div>
      ${arrivalsToShow
        .map(
          (a) => `
        <div class="arrival-row" data-action="book-route" data-route="${a.route}">
          <div class="arrival-left">
            <div class="route-pill-box ${a.type === 'ev' ? 'ev' : ''}">${a.route}</div>
            <div>
              <div class="arrival-dest">${escapeHtml(a.dest)}</div>
              <div class="arrival-meta">${a.type === 'ev' ? 'AC E-Bus · ' : ''}${a.crowd} crowd</div>
            </div>
          </div>
          <div class="arrival-eta ${a.eta === 'Now' ? '' : 'later'}">
            ${iconBus(14)} <span>${a.eta}</span>
          </div>
        </div>
      `
        )
        .join('')}
      <button class="see-more-bar" data-action="toggle-near">${state.nearExpanded ? 'Show Less Buses' : 'See More Buses'}</button>
    `;

  return `
    <div class="screen-body">
      <header class="home-header">
        <div class="brand-badge">
          <div class="brand-circle">${renderBrandSvg()}</div>
        </div>
        <div class="header-actions">
          <button class="icon-btn" data-action="notify" title="Alerts">
            ${iconBell(21)}
            <span class="notif-dot"></span>
          </button>
          <button class="icon-btn" data-action="open-api-modal" title="AI Settings">
            ${iconUser(24)}
          </button>
        </div>
      </header>

      <div class="home-layout">
        <div class="home-main-col">
          <div class="search-card">
            <form class="pill-search" id="home-search-form">
              ${iconSearch(20)}
              <input id="home-search-input" type="text" placeholder="कुठे जायचे आहे?" />
              <button type="submit" class="ai-mini-pill">✨ AI</button>
            </form>
          </div>

          <div class="primary-tiles">
            <button class="primary-tile" data-action="nav" data-screen="ticket">
              <div class="primary-tile-box">${iconTicketSolid(30)}</div>
              <span>Bus Ticket</span>
            </button>
            <button class="primary-tile" data-action="nav" data-screen="pass">
              <div class="primary-tile-box">${iconPassBadge(30)}</div>
              <span>Daily Pass</span>
            </button>
          </div>

          <div class="quick-tiles">
            <button class="quick-tile" data-action="nav" data-screen="view_ticket">
              <div class="quick-tile-box">${iconYellowTicket(28)}</div>
              <span>View<br/>Ticket</span>
            </button>
            <button class="quick-tile" data-action="nav" data-screen="view_pass">
              <div class="quick-tile-box">${iconYellowTicket(28)}</div>
              <span>View<br/>Pass</span>
            </button>
            <button class="quick-tile" data-action="nav" data-screen="timetable">
              <div class="quick-tile-box">${iconSplitRoute(28)}</div>
              <span>Route Ti<br/>metable</span>
            </button>
            <button class="quick-tile" data-action="nav" data-screen="metro">
              <div class="quick-tile-box">${iconMetro(32)}</div>
              <span>Metro<br/>Ticket</span>
            </button>
          </div>

          <div class="ai-banner" data-action="nav" data-screen="help">
            <div class="ai-banner-text">
              <h4>✨ PuneBus AI Assistant</h4>
              <p>Ask timings, ticket fares, E-Buses &amp; pass savings</p>
            </div>
            <button class="ai-banner-btn" type="button">Ask AI</button>
          </div>

          <div class="section-head">
            <h3>Near Me</h3>
            <button class="section-link" data-action="nav" data-screen="timetable">Show all</button>
          </div>

          <div class="near-card">
            ${nearCardContent}
          </div>
        </div>

        <div class="home-map-col">
          <div class="nearby-map-card">
            <div class="nearby-map-head">
              <h4>Nearby</h4>
              <button class="section-link" data-action="nav" data-screen="buses">Full Map</button>
            </div>
            <div class="map-preview-box" data-action="nav" data-screen="buses">
              ${mapEngine.renderSvg({ compact: true, idPrefix: 'home' })}
              <div class="map-tap-badge">Tap for Live Map →</div>
            </div>
          </div>
        </div>
      </div>
    </div>
    ${renderFabAi()}
    ${renderBottomNav('home')}
  `;
}

function renderTicketScreen() {
  const route = getSelectedRoute();
  const { unitFull, unitHalf, total } = getTicketPricing();

  return `
    <div class="sub-topbar">
      <div class="sub-topbar-left">
        <button class="icon-btn" data-action="nav" data-screen="home">${iconBack()}</button>
        <span>Ticket Details</span>
      </div>
      <span class="countdown" id="countdown-val">${formatCountdown(state.countdownSec)}</span>
    </div>

    <div class="screen-body" style="padding-bottom: 92px;">
      <div class="ticket-card-wrap">
        <div class="ticket-card">
          <div class="ticket-card-header">${formatDateHeader()}</div>
          <div class="ticket-section">
            <div class="route-input-row">
              <div class="green-bus-circle">${iconBus(20)}</div>
              <select class="route-select" id="ticket-route-select">
                ${ROUTES.map(
                  (r) => `<option value="${r.number}" ${r.number === state.ticketRoute ? 'selected' : ''}>${r.number} — ${escapeHtml(r.name)}</option>`
                ).join('')}
              </select>
            </div>

            <div class="stop-timeline">
              <div class="timeline-dots">
                <span class="t-dot"></span>
                <span class="t-line"></span>
                <span class="t-dot"></span>
              </div>
              <div class="timeline-fields">
                <select class="stop-select" id="ticket-start-select">
                  ${route.stops.map((s) => `<option value="${escapeHtml(s)}" ${s === state.ticketStart ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
                </select>
                <select class="stop-select" id="ticket-end-select">
                  ${route.stops.map((s) => `<option value="${escapeHtml(s)}" ${s === state.ticketEnd ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>

          <div class="ticket-notch-divider"><div class="notch-dash"></div></div>

          <div class="ticket-section bottom">
            <div class="mode-toggle">
              <button class="mode-btn ${state.ticketMode === 'fare' ? 'active' : ''}" data-action="ticket-mode" data-mode="fare">By Fare</button>
              <button class="mode-btn ${state.ticketMode === 'stop' ? 'active' : ''}" data-action="ticket-mode" data-mode="stop">By Ending stop</button>
            </div>

            ${state.ticketMode === 'fare'
              ? `
                <div style="font-size:13px; color:#4b5563;">Select Fare (per Full ticket)</div>
                <div class="fare-picks">
                  ${FARE_QUICK_PICKS.map(
                    (f) => `<button class="fare-chip ${state.ticketUnitFare === f ? 'active' : ''}" data-action="pick-fare" data-fare="${f}">₹${f}</button>`
                  ).join('')}
                </div>
              `
              : `
                <div style="font-size:13px; color:#4b5563; margin-bottom:10px;">
                  Route fare calculated: <strong>₹${unitFull}</strong> (Full) · <strong>₹${unitHalf}</strong> (Half)
                </div>
              `
            }

            <div style="display:flex; justify-content:space-between; font-size:14px; color:#4b5563; margin-bottom:10px;">
              <span>Ticket Price</span>
              <strong style="color:#111827; font-size:16px;">₹${total.toFixed(1)}</strong>
            </div>

            <div style="font-size:13.5px; color:#4b5563; margin-bottom:4px;">Select Tickets</div>
            <div class="stepper-row">
              <span class="stepper-label">Full <span style="color:#6b7280; font-size:12px;">(₹${unitFull})</span></span>
              <div class="stepper-ctrl">
                <button class="step-btn" data-action="step" data-kind="full" data-delta="-1">−</button>
                <span class="step-val">${state.ticketFull}</span>
                <button class="step-btn" data-action="step" data-kind="full" data-delta="1">+</button>
              </div>
            </div>
            <div class="stepper-row">
              <span class="stepper-label">Half <span style="color:#6b7280; font-size:12px;">(₹${unitHalf})</span></span>
              <div class="stepper-ctrl">
                <button class="step-btn" data-action="step" data-kind="half" data-delta="-1">−</button>
                <span class="step-val">${state.ticketHalf}</span>
                <button class="step-btn" data-action="step" data-kind="half" data-delta="1">+</button>
              </div>
            </div>
          </div>
        </div>
        ${total >= 70 ? `<div class="amber-alert" style="margin-top:12px;">💡 <strong>AI Tip:</strong> Your ticket is ₹${total}! Buying a <strong>₹70 Daily Pass</strong> gives unlimited rides all day.</div>` : ''}
      </div>
    </div>

    <div class="sticky-pay-wrap">
      <button class="btn-pay" data-action="pay-ticket">Pay ₹${total.toFixed(1)}</button>
    </div>
  `;
}

function renderPassScreen() {
  const selectedPass = PASS_OPTIONS.find((p) => p.id === state.passId) || PASS_OPTIONS[0];
  return `
    <div class="sub-topbar">
      <div class="sub-topbar-left">
        <button class="icon-btn" data-action="nav" data-screen="home">${iconBack()}</button>
        <span>Daily Pass</span>
      </div>
      <span class="countdown" id="countdown-val">${formatCountdown(state.countdownSec)}</span>
    </div>

    <div class="screen-body" style="padding-bottom: 92px;">
      <div class="ticket-card-wrap">
        <div class="ticket-card">
          <div class="ticket-card-header">${formatDateHeader()}</div>
          <div class="ticket-section">
            <div style="font-size:15px; font-weight:600; color:#374151; margin-bottom:12px;">Select pass type</div>
            <div>
              ${PASS_OPTIONS.map(
                (p) => `<button class="pass-chip ${p.id === state.passId ? 'active' : ''}" data-action="pick-pass" data-pass="${p.id}">${p.label} - ₹${p.price.toFixed(1)}</button>`
              ).join('')}
            </div>
            <p style="font-size:12px; color:#4b5563; margin-top:4px;">${selectedPass.desc}</p>
          </div>

          <div class="ticket-notch-divider"><div class="notch-dash"></div></div>

          <div class="ticket-section bottom">
            <div style="font-size:14.5px; font-weight:600; color:#1f2937; line-height:1.35;">
              Enter last 4 digits of your Aadhar Card or Pan Card
            </div>
            <input class="id-input" id="pass-id-input" type="text" maxlength="4" placeholder="XXXX" value="${escapeHtml(state.passIdDigits)}" />
            <div class="amber-alert">
              You should have a valid ID with above details.
            </div>
          </div>
        </div>

        <div class="final-fare-bar">
          <span>Final Fare <span title="Simulated demo payment" style="color:#6b7280;">ⓘ</span></span>
          <span>₹${selectedPass.price.toFixed(1)}</span>
        </div>
      </div>
    </div>

    <div class="sticky-pay-wrap">
      <button class="btn-pay" data-action="pay-pass">Pay</button>
    </div>
  `;
}

function renderBusesMapScreen() {
  const selectedBus = mapEngine.buses.find((b) => b.id === mapEngine.selectedBusId);
  return `
    <div class="full-map-container">
      <div class="map-floating-search">
        ${iconSearch(20)}
        <input id="map-route-input" type="text" placeholder="Enter Route" value="${escapeHtml(state.mapFilter)}" />
        ${state.mapFilter ? `<button class="icon-btn" data-action="clear-map-filter" style="width:28px;height:28px;">✕</button>` : ''}
      </div>

      <div id="live-map-host" style="width:100%; height:100%;">
        ${mapEngine.renderSvg({ compact: false, idPrefix: 'full' })}
      </div>

      ${selectedBus ? `
        <div class="map-bus-sheet">
          <div>
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="font-size:16px;">Bus ${selectedBus.route}</strong>
              ${selectedBus.type === 'ev' ? `<span class="badge-type ev">AC E-Bus</span>` : `<span class="badge-type">Regular</span>`}
            </div>
            <div style="font-size:12.5px; color:#4b5563; margin-top:2px;">To ${escapeHtml(selectedBus.dest)} · ETA <strong>${selectedBus.eta}</strong></div>
          </div>
          <button class="btn-solid" data-action="book-route" data-route="${selectedBus.route}">Book</button>
        </div>
      ` : ''}

      <button class="recenter-btn" data-action="recenter-map" title="Recenter">
        ${iconTarget(22)}
      </button>
    </div>
    ${renderBottomNav('buses')}
  `;
}

function renderViewTicketScreen() {
  const body = state.tickets.length === 0
    ? `<div style="text-align:center; padding:48px 24px; color:#6b7280;">
         <p style="font-size:15px; margin-bottom:14px;">No tickets booked yet.</p>
         <button class="btn-solid" data-action="nav" data-screen="ticket">Book Bus Ticket</button>
       </div>`
    : state.tickets
        .map(
          (t) => `
      <div class="qr-ticket-card">
        <div class="ticket-card-header" style="display:flex; justify-content:space-between;">
          <span>Bus ${t.route} · Demo Ticket</span>
          <span>₹${t.total.toFixed(1)}</span>
        </div>
        <div class="qr-ticket-body">
          <div style="font-size:13px; color:#4b5563;">${escapeHtml(t.from)} → ${escapeHtml(t.to)}</div>
          <div class="qr-box">${fakeQrSvg(t.id)}</div>
          <div style="font-size:12px; color:#6b7280;">${escapeHtml(t.createdAt)} · ID: ${t.id}</div>
          <div style="font-size:12.5px; font-weight:600; color:#15803d; margin-top:4px;">Full: ${t.full} · Half: ${t.half}</div>
        </div>
      </div>
    `
        )
        .join('');

  return `
    <div class="sub-topbar">
      <div class="sub-topbar-left">
        <button class="icon-btn" data-action="nav" data-screen="home">${iconBack()}</button>
        <span>View Ticket</span>
      </div>
    </div>
    <div class="screen-body"><div class="responsive-grid">${body}</div></div>
    ${renderBottomNav('home')}
  `;
}

function renderViewPassScreen() {
  const body = state.passes.length === 0
    ? `<div style="text-align:center; padding:48px 24px; color:#6b7280;">
         <p style="font-size:15px; margin-bottom:14px;">No active daily passes.</p>
         <button class="btn-solid" data-action="nav" data-screen="pass">Buy Daily Pass</button>
       </div>`
    : state.passes
        .map(
          (p) => `
      <div class="qr-ticket-card">
        <div class="ticket-card-header" style="display:flex; justify-content:space-between;">
          <span>${escapeHtml(p.label)} Pass</span>
          <span>₹${p.price.toFixed(1)}</span>
        </div>
        <div class="qr-ticket-body">
          <div class="qr-box">${fakeQrSvg(p.id)}</div>
          <div style="font-size:13px; font-weight:700; color:#111827;">ID Ending: ****${escapeHtml(p.digits)}</div>
          <div style="font-size:12px; color:#6b7280; margin-top:3px;">Valid: ${escapeHtml(p.validDate)} (Demo Pass)</div>
        </div>
      </div>
    `
        )
        .join('');

  return `
    <div class="sub-topbar">
      <div class="sub-topbar-left">
        <button class="icon-btn" data-action="nav" data-screen="home">${iconBack()}</button>
        <span>View Pass</span>
      </div>
    </div>
    <div class="screen-body"><div class="responsive-grid">${body}</div></div>
    ${renderBottomNav('home')}
  `;
}

function renderTimetableScreen() {
  const q = state.timetableQuery.trim().toLowerCase();
  const filtered = ROUTES.filter(
    (r) =>
      !q ||
      r.number.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.stops.some((s) => s.toLowerCase().includes(q))
  );

  return `
    <div class="sub-topbar">
      <div class="sub-topbar-left">
        <button class="icon-btn" data-action="nav" data-screen="home">${iconBack()}</button>
        <span>Route Timetable</span>
      </div>
    </div>
    <div class="screen-body">
      <div class="search-card">
        <div class="pill-search" style="height:42px;">
          ${iconSearch(18)}
          <input id="timetable-search-input" type="text" placeholder="Search bus no. or stop..." value="${escapeHtml(state.timetableQuery)}" />
        </div>
      </div>

      <div class="responsive-grid">${filtered
        .map(
          (r) => `
        <div class="route-card">
          <div class="route-card-top">
            <div style="display:flex; align-items:center; gap:8px;">
              <strong style="font-size:17px;">${r.number}</strong>
              <span style="font-size:13.5px; color:#374151;">${escapeHtml(r.from)} → ${escapeHtml(r.to)}</span>
            </div>
            <span class="badge-type ${r.type === 'ev' ? 'ev' : ''}">${r.badgeLabel}</span>
          </div>
          <div style="font-size:12px; color:#4b5563; display:flex; flex-wrap:wrap; gap:10px; margin-bottom:6px;">
            <span>🕒 ${r.firstBus} – ${r.lastBus}</span>
            <span>⏱ Every ${r.frequencyMin} min</span>
            <span>💰 ₹${r.fareSlab[0]}–₹${r.fareSlab[r.fareSlab.length - 1]}</span>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <span class="badge-type ${r.crowd === 'Low' ? 'crowd-low' : r.crowd === 'High' ? 'crowd-high' : ''}">Crowd: ${r.crowd}</span>
            <div style="display:flex; gap:6px;">
              <button class="btn-ghost" style="padding:5px 10px; font-size:12px;" data-action="track-route" data-route="${r.number}">Map</button>
              <button class="btn-solid" style="padding:5px 10px; font-size:12px;" data-action="book-route" data-route="${r.number}">Book</button>
            </div>
          </div>
          <div class="stops-pills">
            ${r.stops.map((s) => `<span class="stop-mini">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>
      `
        )
        .join('')}</div>
    </div>
    ${renderBottomNav('home')}
  `;
}

function renderMetroScreen() {
  return `
    <div class="sub-topbar">
      <div class="sub-topbar-left">
        <button class="icon-btn" data-action="nav" data-screen="home">${iconBack()}</button>
        <span>Pune Metro &amp; Feeders</span>
      </div>
    </div>
    <div class="screen-body" style="padding-top:14px;">
      <div class="responsive-grid">${METRO_LINES.map(
        (m) => `
        <div class="route-card" style="border-left: 5px solid ${m.color};">
          <div class="route-card-top">
            <strong style="font-size:15px;">${escapeHtml(m.name)}</strong>
            <span class="badge-type">${m.fareRange}</span>
          </div>
          <div style="font-size:12.5px; color:#374151; margin-bottom:6px;">
            ⏱ ${m.freq} · 🚌 <strong>Bus Feeder:</strong> ${escapeHtml(m.feederBus)}
          </div>
          <div class="stops-pills">
            ${m.stations.map((s) => `<span class="stop-mini">${escapeHtml(s)}</span>`).join('')}
          </div>
        </div>
      `
      ).join('')}
      <div class="route-card" style="background:#f0fdf4; border-color:#bbf7d0;">
        <strong style="font-size:13.5px; color:#166534;">✨ Ask AI for a Bus + Metro Combo</strong>
        <p style="font-size:12.5px; color:#334155; margin:4px 0 8px;">Example: “How do I connect from Wagholi to Pune Metro?”</p>
        <button class="btn-solid" data-action="ask-shortcut" data-query="Metro feeder from Wagholi">Ask PuneBus AI</button>
      </div></div>
    </div>
    ${renderBottomNav('home')}
  `;
}

function renderHelpChatScreen() {
  return `
    <div class="chat-shell">
      <div class="chat-topbar">
        <div>
          <div style="font-size:16px; font-weight:700;">PuneBus AI Help</div>
          <div style="font-size:11px; color:#059669;">● ${state.apiKey ? 'Gemini Live Key Ready' : 'Smart Local AI Active'}</div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <div class="lang-toggle">
            <button class="lang-btn ${state.lang === 'en' ? 'active' : ''}" data-action="lang" data-lang="en">EN</button>
            <button class="lang-btn ${state.lang === 'mr' ? 'active' : ''}" data-action="lang" data-lang="mr">मराठी</button>
            <button class="lang-btn ${state.lang === 'hi' ? 'active' : ''}" data-action="lang" data-lang="hi">हिंदी</button>
          </div>
          <button class="icon-btn" data-action="open-api-modal" title="Optional Gemini API Key">⚙️</button>
        </div>
      </div>

      <div class="chat-messages" id="chat-messages">
        ${state.chatMessages
          .map(
            (m) => `
          <div class="chat-bubble ${m.role}">
            <div>${formatChatMarkdown(m.text)}</div>
            ${m.actions && m.actions.length
              ? `<div class="chat-actions">${m.actions
                  .map(
                    (a) => `<button class="chat-action-chip" data-action="chat-act" data-type="${a.type}" data-route="${a.route || ''}" data-query="${escapeHtml(a.query || '')}">${escapeHtml(a.label)}</button>`
                  )
                  .join('')}</div>`
              : ''}
            ${m.source ? `<div class="chat-meta">${escapeHtml(m.source)}</div>` : ''}
          </div>
        `
          )
          .join('')}
        ${state.chatBusy ? `<div class="chat-bubble bot">Thinking...</div>` : ''}
      </div>

      <div class="chat-quick-bar">
        <button class="quick-prompt-chip" data-action="ask-shortcut" data-query="Wagholi to Swargate">Wagholi → Swargate</button>
        <button class="quick-prompt-chip" data-action="ask-shortcut" data-query="Bus 336 timing">Bus 336 Timing</button>
        <button class="quick-prompt-chip" data-action="ask-shortcut" data-query="Next bus near me">Next Bus Near Me</button>
        <button class="quick-prompt-chip" data-action="ask-shortcut" data-query="Show AC electric buses">AC E-Buses</button>
        <button class="quick-prompt-chip" data-action="ask-shortcut" data-query="Is the daily pass worth it?">Pass Worth It?</button>
      </div>

      <form class="chat-input-bar" id="chat-form">
        <input id="chat-input" type="text" placeholder="${state.lang === 'mr' ? 'बस, वेळ किंवा भाडे विचारा...' : state.lang === 'hi' ? 'बस, समय या किराया पूछें...' : 'Ask about timings, routes, fares...'}" value="${escapeHtml(state.chatDraft)}" />
        <button type="submit" class="chat-send-btn">Send</button>
      </form>
    </div>
    ${renderBottomNav('help')}
  `;
}

function renderFabAi() {
  return `<button class="fab-ai" data-action="nav" data-screen="help">✨ Ask AI</button>`;
}

function renderBottomNav(active) {
  return `
    <nav class="bottom-nav">
      <button class="nav-item ${active === 'home' ? 'active' : ''}" data-action="nav" data-screen="home">
        ${iconHome(22, active === 'home')}
        <span>Home</span>
      </button>
      <button class="nav-item ${active === 'buses' ? 'active' : ''}" data-action="nav" data-screen="buses">
        ${iconPin(22, active === 'buses')}
        <span>Buses</span>
      </button>
      <button class="nav-item ${active === 'help' ? 'active' : ''}" data-action="nav" data-screen="help">
        ${iconHelp(22, active === 'help')}
        <span>Help</span>
      </button>
    </nav>
  `;
}

function renderApiModal() {
  if (!state.showApiModal) return '';
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <div class="modal-box" data-stop-prop="1">
        <h4>AI Settings (Optional Gemini Key)</h4>
        <p>The built-in <strong>Smart Local AI</strong> works completely offline using the Pune bus dataset. Paste your own Gemini API key below if you want live Gemini responses (stored only in your browser).</p>
        <input id="gemini-key-input" type="password" placeholder="AIza..." value="${escapeHtml(state.apiKey)}" />
        <div class="modal-actions">
          <button class="btn-ghost" data-action="close-modal">Cancel</button>
          <button class="btn-solid" data-action="save-api-key">Save</button>
        </div>
      </div>
    </div>
  `;
}

function render() {
  const root = document.getElementById('screen-root');
  if (!root) return;
  let html = '';
  switch (state.screen) {
    case 'ticket': html = renderTicketScreen(); break;
    case 'pass': html = renderPassScreen(); break;
    case 'buses': html = renderBusesMapScreen(); break;
    case 'help': html = renderHelpChatScreen(); break;
    case 'view_ticket': html = renderViewTicketScreen(); break;
    case 'view_pass': html = renderViewPassScreen(); break;
    case 'timetable': html = renderTimetableScreen(); break;
    case 'metro': html = renderMetroScreen(); break;
    default: html = renderHome();
  }
  root.innerHTML = html + renderApiModal() + (state.toast ? `<div class="toast">${escapeHtml(state.toast)}</div>` : '');
  document.querySelectorAll('#desktop-sidebar .sidebar-link').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === state.screen);
  });
  bindEvents();
  if (state.screen === 'help') {
    const msgs = document.getElementById('chat-messages');
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }
}

async function sendChat(text) {
  const clean = text.trim();
  if (!clean) return;
  state.chatDraft = '';
  state.chatMessages.push({ role: 'user', text: clean });
  state.chatBusy = true;
  if (state.screen !== 'help') state.screen = 'help';
  document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
  const res = await askTransitAI(clean, state.lang, state.apiKey);
  state.chatBusy = false;
  state.chatMessages.push({ role: 'bot', text: res.text, actions: res.actions || [], source: res.source });
  document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
}

function bindEvents() {
  // Click delegation
  document.querySelectorAll('[data-action]').forEach((el) => {
    el.onclick = (e) => {
      const action = el.dataset.action;
      if (action === 'close-modal' && e.target !== el && el.classList.contains('modal-backdrop')) return;
      if (action === 'nav') navigate(el.dataset.screen);
      else if (action === 'notify') showToast('Demo Alert: Bus 159 (AC E-Bus) arriving in 4 min');
      else if (action === 'expand-near') { state.nearFetching = false; state.nearExpanded = true; render(); }
      else if (action === 'toggle-near') { state.nearExpanded = !state.nearExpanded; render(); }
      else if (action === 'book-route') navigate('ticket', { route: el.dataset.route });
      else if (action === 'track-route') { mapEngine.selectedBusId = mapEngine.buses.find((b) => b.route === el.dataset.route)?.id || null; navigate('buses', { mapFilter: el.dataset.route }); }
      else if (action === 'ticket-mode') { state.ticketMode = el.dataset.mode; render(); }
      else if (action === 'pick-fare') { state.ticketUnitFare = Number(el.dataset.fare); render(); }
      else if (action === 'step') {
        const delta = Number(el.dataset.delta);
        if (el.dataset.kind === 'full') state.ticketFull = Math.max(0, state.ticketFull + delta);
        else state.ticketHalf = Math.max(0, state.ticketHalf + delta);
        if (state.ticketFull + state.ticketHalf === 0) state.ticketFull = 1;
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'pay-ticket') {
        const { total } = getTicketPricing();
        const ticket = {
          id: 'PMP-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
          route: state.ticketRoute,
          from: state.ticketStart,
          to: state.ticketEnd,
          full: state.ticketFull,
          half: state.ticketHalf,
          total,
          createdAt: formatDateHeader(),
        };
        state.tickets.unshift(ticket);
        saveJson(STORAGE_TICKETS, state.tickets);
        showToast('Demo ticket generated!');
        navigate('view_ticket');
      } else if (action === 'pick-pass') {
        state.passId = el.dataset.pass;
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'pay-pass') {
        if (!/^[A-Za-z0-9]{4}$/.test(state.passIdDigits.trim())) {
          showToast('Enter last 4 digits/chars of ID first');
          return;
        }
        const opt = PASS_OPTIONS.find((p) => p.id === state.passId) || PASS_OPTIONS[0];
        const pass = {
          id: 'PASS-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
          label: opt.label,
          price: opt.price,
          digits: state.passIdDigits.toUpperCase(),
          validDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        };
        state.passes.unshift(pass);
        saveJson(STORAGE_PASSES, state.passes);
        showToast('Demo daily pass activated!');
        navigate('view_pass');
      } else if (action === 'clear-map-filter') {
        state.mapFilter = '';
        mapEngine.setFilter('');
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'recenter-map') {
        mapEngine.selectedBusId = null;
        showToast('Centered near Satav High School Stop');
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'lang') {
        state.lang = el.dataset.lang;
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'ask-shortcut') {
        sendChat(el.dataset.query);
      } else if (action === 'chat-act') {
        const t = el.dataset.type;
        if (t === 'book_route') navigate('ticket', { route: el.dataset.route });
        else if (t === 'show_map') {
          mapEngine.selectedBusId = mapEngine.buses.find((b) => b.route === el.dataset.route)?.id || null;
          navigate('buses', { mapFilter: el.dataset.route });
        } else if (t === 'open_pass') navigate('pass');
        else if (t === 'open_ticket') navigate('ticket');
        else if (t === 'open_timetable') navigate('timetable');
        else if (t === 'open_metro') navigate('metro');
        else if (t === 'ask') sendChat(el.dataset.query);
      } else if (action === 'open-api-modal') {
        state.showApiModal = true;
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'close-modal') {
        state.showApiModal = false;
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      } else if (action === 'save-api-key') {
        const inp = document.getElementById('gemini-key-input');
        state.apiKey = (inp?.value || '').trim();
        localStorage.setItem(STORAGE_APIKEY, state.apiKey);
        state.showApiModal = false;
        showToast(state.apiKey ? 'Gemini key saved locally' : 'Using Smart Local AI');
        document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      }
    };
  });

  // Form / Input bindings
  const homeForm = document.getElementById('home-search-form');
  if (homeForm) {
    homeForm.onsubmit = (e) => {
      e.preventDefault();
      const val = document.getElementById('home-search-input')?.value?.trim();
      sendChat(val || 'Next bus near me');
    };
  }

  const routeSel = document.getElementById('ticket-route-select');
  if (routeSel) {
    routeSel.onchange = () => {
      const r = ROUTES.find((x) => x.number === routeSel.value) || ROUTES[0];
      state.ticketRoute = r.number;
      state.ticketStart = r.stops[0];
      state.ticketEnd = r.stops[r.stops.length - 1];
      document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
    };
  }
  const startSel = document.getElementById('ticket-start-select');
  if (startSel) startSel.onchange = () => { state.ticketStart = startSel.value; render(); };
  const endSel = document.getElementById('ticket-end-select');
  if (endSel) endSel.onchange = () => { state.ticketEnd = endSel.value; render(); };

  const passIdInp = document.getElementById('pass-id-input');
  if (passIdInp) {
    passIdInp.oninput = () => {
      state.passIdDigits = passIdInp.value.slice(0, 4);
    };
  }

  const ttInput = document.getElementById('timetable-search-input');
  if (ttInput) {
    ttInput.oninput = () => {
      state.timetableQuery = ttInput.value;
      const pos = ttInput.selectionStart;
      document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
      const next = document.getElementById('timetable-search-input');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    };
  }

  const mapInput = document.getElementById('map-route-input');
  if (mapInput) {
    mapInput.oninput = () => {
      state.mapFilter = mapInput.value;
      mapEngine.setFilter(state.mapFilter);
      const host = document.getElementById('live-map-host');
      if (host) {
        host.innerHTML = mapEngine.renderSvg({ compact: false, idPrefix: 'full' });
        bindMapPins();
      }
    };
  }

  const chatForm = document.getElementById('chat-form');
  if (chatForm) {
    chatForm.onsubmit = (e) => {
      e.preventDefault();
      const inp = document.getElementById('chat-input');
      sendChat(inp?.value || '');
    };
  }
  const chatInput = document.getElementById('chat-input');
  if (chatInput) chatInput.oninput = () => { state.chatDraft = chatInput.value; };

  bindMapPins();
}

function bindMapPins() {
  document.querySelectorAll('.map-bus-pin').forEach((pin) => {
    pin.onclick = (e) => {
      e.stopPropagation();
      mapEngine.selectedBusId = pin.dataset.busId;
      if (state.screen === 'home') navigate('buses');
      else render();
    };
  });
}

// Live clock + countdown timer + Fetching transition + animated map
function boot() {
  const clockEl = document.getElementById('status-time');
  const updateClock = () => {
    if (clockEl) clockEl.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  };
  updateClock();
  setInterval(updateClock, 30000);

  // Mimic screenshot Page 1 -> Page 4 transition
  setTimeout(() => {
    state.nearFetching = false;
    if (state.screen === 'home') render();
  }, 900);

  // Ticket/Pass countdown ticker
  setInterval(() => {
    if ((state.screen === 'ticket' || state.screen === 'pass') && state.countdownSec > 0) {
      state.countdownSec--;
      const el = document.getElementById('countdown-val');
      if (el) el.textContent = formatCountdown(state.countdownSec);
    }
  }, 1000);

  // Live animated bus positions on Home preview & Buses tab
  mapEngine.start(() => {
    if (state.screen === 'buses') {
      const host = document.getElementById('live-map-host');
      if (host) {
        host.innerHTML = mapEngine.renderSvg({ compact: false, idPrefix: 'full' });
        bindMapPins();
      }
    } else if (state.screen === 'home') {
      const box = document.querySelector('.map-preview-box');
      if (box) {
        box.innerHTML = `${mapEngine.renderSvg({ compact: true, idPrefix: 'home' })}<div class="map-tap-badge">Tap for Live Map →</div>`;
        bindMapPins();
      }
    }
  });

  document.querySelectorAll('#desktop-sidebar [data-nav]').forEach((el) => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  render();
}

function iconSearch(sz = 20) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
}
function iconBell(sz = 22) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6v-5a7 7 0 0 0-5.5-6.83V3a1.5 1.5 0 0 0-3 0v1.17A7 7 0 0 0 5 11v5l-2 2v1h18v-1l-2-2Z"/></svg>`;
}
function iconUser(sz = 24) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 4a3.2 3.2 0 1 1-3.2 3.2A3.2 3.2 0 0 1 12 6Zm0 14a7.7 7.7 0 0 1-6.1-3c.03-2 4.1-3.1 6.1-3.1s6.07 1.1 6.1 3.1A7.7 7.7 0 0 1 12 20Z"/></svg>`;
}
function iconBus(sz = 16) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="currentColor"><path d="M4 16c0 .88.39 1.67 1 2.22V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4S4 2.5 4 6v10Zm3.5 1A1.5 1.5 0 1 1 9 15.5 1.5 1.5 0 0 1 7.5 17Zm9 0a1.5 1.5 0 1 1 1.5-1.5 1.5 1.5 0 0 1-1.5 1.5ZM18 11H6V6h12v5Z"/></svg>`;
}
function iconTicketSolid(sz = 28) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="#111827"><path d="M22 10V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4Zm-9 7h-2v-2h2v2Zm0-4h-2v-2h2v2Zm0-4h-2V7h2v2Z"/></svg>`;
}
function iconPassBadge(sz = 28) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="#111827"><path d="M19 4h-4.18A3 3 0 0 0 9.18 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm-7-1a1 1 0 1 1-1 1 1 1 0 0 1 1-1Zm0 6a2.5 2.5 0 1 1-2.5 2.5A2.5 2.5 0 0 1 12 9Zm5 9H7v-1c0-1.66 3.33-2.5 5-2.5s5 .84 5 2.5v1Z"/></svg>`;
}
function iconYellowTicket(sz = 28) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2" fill="#facc15" transform="rotate(-12 12 12)"/><path d="M6 12h12" stroke="#eab308" stroke-width="1.5" stroke-dasharray="2 2" transform="rotate(-12 12 12)"/></svg>`;
}
function iconSplitRoute(sz = 26) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20v-7"/><path d="M12 13 6 7"/><path d="M12 13 18 7"/><path d="M6 11V7h4"/><path d="M18 11V7h-4"/></svg>`;
}
function iconMetro(sz = 30) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 36 36"><circle cx="18" cy="18" r="13" fill="none" stroke="#0284c7" stroke-width="2.5"/><path d="M18 5a13 13 0 0 1 13 13" fill="none" stroke="#f97316" stroke-width="2.5"/><path d="M5 18a13 13 0 0 0 13 13" fill="none" stroke="#1d8f3f" stroke-width="2.5"/><rect x="12" y="11" width="12" height="13" rx="3" fill="#e0f2fe" stroke="#1e293b" stroke-width="1.4"/><rect x="14" y="13.5" width="8" height="5" rx="1" fill="#0284c7"/><circle cx="15.5" cy="21" r="1" fill="#ef4444"/><circle cx="20.5" cy="21" r="1" fill="#ef4444"/></svg>`;
}
function iconBack() {
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>`;
}
function iconTarget(sz = 22) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="#111827"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;
}
function iconHome(sz, active) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${active ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z"/></svg>`;
}
function iconPin(sz, active) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${active ? '2.3' : '1.8'}"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg>`;
}
function iconHelp(sz, active) {
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${active ? 'currentColor' : '#6b7280'}"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 17a1.25 1.25 0 1 1 1.25-1.25A1.25 1.25 0 0 1 12 19Zm1.9-6.6c-.7.5-.9.9-.9 1.6v.5h-2v-.7a3.2 3.2 0 0 1 1.4-2.8c.8-.6 1.1-1 1.1-1.6a1.5 1.5 0 0 0-3 0h-2a3.5 3.5 0 0 1 7 0c0 1.3-.6 2.2-1.6 3Z"/></svg>`;
}

boot();
