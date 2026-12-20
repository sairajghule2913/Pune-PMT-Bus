import { MAP_BUSES } from '../data/routes.js';

export class LiveTransitMap {
  constructor() {
    this.buses = MAP_BUSES.map((b) => ({ ...b }));
    this.filterRoute = '';
    this.selectedBusId = null;
    this.onBusSelect = null;
    this.intervalId = null;
  }

  start(onTick) {
    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = setInterval(() => {
      for (const b of this.buses) {
        b.x += b.dx;
        b.y += b.dy;
        if (b.x > 84 || b.x < 16) b.dx *= -1;
        if (b.y > 72 || b.y < 30) b.dy *= -1;
      }
      if (onTick) onTick();
    }, 1200);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  setFilter(routeStr) {
    this.filterRoute = (routeStr || '').trim().toLowerCase();
  }

  renderSvg({ compact = false, idPrefix = 'm' } = {}) {
    const visibleBuses = this.buses.filter(
      (b) => !this.filterRoute || b.route.toLowerCase().includes(this.filterRoute) || b.dest.toLowerCase().includes(this.filterRoute)
    );

    const busMarkers = visibleBuses
      .map((b) => {
        const isEv = b.type === 'ev';
        const isSelected = this.selectedBusId === b.id;
        const bg = isEv ? '#1c8c3d' : '#ffffff';
        const fg = isEv ? '#ffffff' : '#111827';
        const stroke = isSelected ? '#0284c7' : isEv ? '#157031' : '#374151';
        const strokeW = isSelected ? 2 : 1.1;
        const w = b.route.length >= 4 ? 14 : 11;
        return `
          <g class="map-bus-pin" data-bus-id="${b.id}" data-route="${b.route}" transform="translate(${b.x.toFixed(1)}, ${b.y.toFixed(1)})" style="cursor:pointer;">
            <rect x="${-w / 2}" y="-3.6" width="${w}" height="6.8" rx="1.2" fill="${bg}" stroke="${stroke}" stroke-width="${strokeW * 0.45}" />
            <text x="0" y="1.05" text-anchor="middle" font-size="3.1" font-weight="700" fill="${fg}" font-family="Inter, system-ui, sans-serif">${b.route}</text>
            ${isSelected ? `<circle cx="0" cy="0" r="6.5" fill="none" stroke="#0284c7" stroke-width="0.6" stroke-dasharray="1.5 1" />` : ''}
          </g>
        `;
      })
      .join('');

    const stopPins = [
      { x: 20, y: 31, label: '' },
      { x: 35, y: 36, label: '' },
      { x: 56, y: 40, label: '' },
      { x: 66, y: 48, label: '' },
      { x: 40, y: 50, label: '' },
      { x: 78, y: 48, label: '' },
    ]
      .map(
        (s) => `
      <g transform="translate(${s.x}, ${s.y})">
        <circle cx="0" cy="0" r="1.8" fill="#c0266e" stroke="#fff" stroke-width="0.45" />
        <text x="0" y="0.9" text-anchor="middle" font-size="2.2" font-weight="700" fill="#fff">B</text>
      </g>`
      )
      .join('');

    return `
      <svg class="transit-map-svg ${compact ? 'compact' : 'full'}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <rect width="100" height="100" fill="#dfe6ec" />

        <!-- Subtle park / lake shapes -->
        <path d="M53,27 C58,24 64,26 65,31 C61,35 54,34 53,27 Z" fill="#b7dff7" />
        <path d="M0,70 C18,68 25,75 20,100 L0,100 Z" fill="#d4e2d8" />
        <path d="M74,10 C86,8 96,15 100,28 L100,5 L74,5 Z" fill="#d8e3db" />

        <!-- Minor street grid -->
        <g stroke="#eef2f5" stroke-width="0.7" fill="none">
          <path d="M0,22 L100,18" />
          <path d="M12,0 L28,100" />
          <path d="M48,0 L42,100" />
          <path d="M62,0 L56,100" />
          <path d="M84,0 L76,100" />
          <path d="M0,62 L100,66" />
          <path d="M0,80 L100,76" />
          <path d="M22,28 L55,34 L62,48 L48,70" />
          <path d="M64,34 L88,36 L94,58 L62,56" />
        </g>

        <!-- Main arterial roads (Nagar Road / Highway) -->
        <path d="M-4,56 Q28,53 52,49 T104,48" stroke="#ffffff" stroke-width="3.2" fill="none" />
        <path d="M-4,56 Q28,53 52,49 T104,48" stroke="#cfd8e0" stroke-width="0.35" fill="none" />
        <path d="M18,28 Q42,38 59,49" stroke="#f7f9fb" stroke-width="1.8" fill="none" />
        <path d="M61,48 L52,82" stroke="#f7f9fb" stroke-width="1.6" fill="none" />
        <path d="M56,22 L66,48" stroke="#f7f9fb" stroke-width="1.4" fill="none" />

        <!-- Highway shield -->
        <g transform="translate(23, 55.5)">
          <rect x="-3.8" y="-2.1" width="7.6" height="4.2" rx="0.8" fill="#fef08a" stroke="#eab308" stroke-width="0.35" />
          <text x="0" y="0.9" text-anchor="middle" font-size="2.3" font-weight="700" fill="#713f12">753F</text>
        </g>

        <!-- Place labels -->
        <g font-family="Inter, system-ui, sans-serif" fill="#4b6b84">
          <text x="56" y="45.5" font-size="3.4" font-weight="700" text-anchor="middle" letter-spacing="0.4" opacity="0.85">WAGHOLI</text>
          <text x="56" y="49" font-size="2.7" text-anchor="middle" opacity="0.8">वाघोली</text>
          <text x="69" y="34" font-size="2.35" font-weight="600" text-anchor="middle">BSIOTR College</text>
          <text x="27" y="42.5" font-size="2.2" font-weight="600">Wagheshwar Temple</text>
          ${compact ? '' : `
          <text x="24" y="29" font-size="2.15">Kannu Ki Chai</text>
          <text x="23" y="61" font-size="2.2" font-weight="600">Decathlon Sports</text>
          <text x="23" y="64" font-size="2.0">- Wagholi</text>
          <text x="59" y="71" font-size="2.2" font-weight="600" text-anchor="middle">GH Raisoni College</text>
          <text x="29" y="74" font-size="2.1">Savannah Society</text>
          <text x="74" y="69" font-size="2.1">Wagholi Pune</text>
          <text x="57" y="18" font-size="2.0" transform="rotate(66 57 18)">Bawadi Rd</text>
          <text x="56" y="61" font-size="1.9" transform="rotate(-72 56 61)">Baif Rd</text>
          `}
          <text x="16" y="72" font-size="2.0" font-weight="600">UBALE NAGAR</text>
          <text x="36" y="88" font-size="2.1">Barclays LTS Campus</text>
        </g>

        <!-- Stop pins -->
        ${stopPins}

        <!-- Blue user GPS location dot -->
        <g transform="translate(50, 52)">
          <circle cx="0" cy="0" r="4.2" fill="#2563eb" opacity="0.2">
            <animate attributeName="r" values="2.5;5.5;2.5" dur="2.4s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.35;0.05;0.35" dur="2.4s" repeatCount="indefinite" />
          </circle>
          <circle cx="0" cy="0" r="1.9" fill="#2563eb" stroke="#ffffff" stroke-width="0.65" />
        </g>

        <!-- Live moving bus badges -->
        ${busMarkers}
      </svg>
    `;
  }
}
