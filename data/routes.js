// Sample Pune PMPML-inspired transit dataset (demo/reference data, not live API)
export const NEARBY_STOPS = [
  {
    id: 'satav',
    name: 'Satav High School Bus Stop',
    distanceM: 231,
    lat: 18.5793,
    lng: 73.9815,
    x: 50,
    y: 52,
    arrivals: [
      { route: '328', dest: 'Wagholi Kesnand Phata', eta: 'Now', etaMin: 0, type: 'regular', crowd: 'Moderate' },
      { route: '336', dest: 'Bhakti Shakti Stand', eta: 'Now', etaMin: 1, type: 'regular', crowd: 'High' },
      { route: '336', dest: 'Bhakti Shakti Stand', eta: 'Now', etaMin: 2, type: 'regular', crowd: 'Low' },
      { route: '159', dest: 'Swargate (E-Bus)', eta: '4 min', etaMin: 4, type: 'ev', crowd: 'Low' },
      { route: '167', dest: 'Hadapsar Gadital', eta: '7 min', etaMin: 7, type: 'regular', crowd: 'Moderate' },
      { route: '98', dest: 'Pune Station', eta: '11 min', etaMin: 11, type: 'regular', crowd: 'Moderate' },
    ],
  },
  {
    id: 'bsiotr',
    name: 'BSIOTR College Stop',
    distanceM: 480,
    x: 68,
    y: 38,
    arrivals: [
      { route: '159', dest: 'Swargate (E-Bus)', eta: '2 min', etaMin: 2, type: 'ev', crowd: 'Low' },
      { route: '98', dest: 'Pune Station', eta: '8 min', etaMin: 8, type: 'regular', crowd: 'Moderate' },
      { route: '328', dest: 'Wagholi Kesnand Phata', eta: '10 min', etaMin: 10, type: 'regular', crowd: 'Low' },
    ],
  },
  {
    id: 'ubale',
    name: 'Ubale Nagar Stop',
    distanceM: 760,
    x: 32,
    y: 66,
    arrivals: [
      { route: '167', dest: 'Hadapsar Gadital', eta: '3 min', etaMin: 3, type: 'regular', crowd: 'Moderate' },
      { route: '753F', dest: 'Katraj', eta: '9 min', etaMin: 9, type: 'regular', crowd: 'High' },
    ],
  },
];

export const ROUTES = [
  {
    number: '328',
    name: 'Wagholi Kesnand Phata',
    from: 'Wagholi Bazar',
    to: 'Kesnand Phata',
    type: 'regular',
    badgeLabel: 'Regular',
    frequencyMin: 15,
    firstBus: '05:30 AM',
    lastBus: '10:30 PM',
    durationMin: 25,
    distanceKm: 7.4,
    crowd: 'Moderate',
    fareSlab: [5, 10, 15],
    stops: [
      'Wagholi Bazar',
      'Wagheshwar Temple',
      'Satav High School Bus Stop',
      'BSIOTR College Stop',
      'Ubale Nagar Stop',
      'Wagholi Kesnand Phata',
    ],
  },
  {
    number: '336',
    name: 'Bhakti Shakti Stand',
    from: 'Wagholi',
    to: 'Bhakti Shakti Stand (Nigdi)',
    type: 'regular',
    badgeLabel: 'Regular',
    frequencyMin: 18,
    firstBus: '05:15 AM',
    lastBus: '10:45 PM',
    durationMin: 95,
    distanceKm: 32.5,
    crowd: 'High',
    fareSlab: [10, 15, 20, 25, 30, 35, 40, 45, 50],
    stops: [
      'Wagholi Kesnand Phata',
      'Satav High School Bus Stop',
      'Kharadi Bypass',
      'Viman Nagar',
      'Yerwada',
      'Pune Station',
      'Shivajinagar',
      'Wakdewadi',
      'Dapodi',
      'Pimpri',
      'Chinchwad',
      'Bhakti Shakti Stand (Nigdi)',
    ],
  },
  {
    number: '159',
    name: 'Swargate (E-Bus)',
    from: 'Wagholi',
    to: 'Swargate',
    type: 'ev',
    badgeLabel: 'AC E-Bus',
    frequencyMin: 12,
    firstBus: '05:45 AM',
    lastBus: '11:00 PM',
    durationMin: 55,
    distanceKm: 18.2,
    crowd: 'Low',
    fareSlab: [10, 15, 20, 25, 30, 35],
    stops: [
      'BSIOTR College Stop',
      'Satav High School Bus Stop',
      'Decathlon Wagholi',
      'Kharadi Bypass',
      'Chandan Nagar',
      'Yerwada',
      'Pune Station',
      'Camp / MG Road',
      'Swargate',
    ],
  },
  {
    number: '167',
    name: 'Hadapsar Gadital',
    from: 'Wagholi',
    to: 'Hadapsar Gadital',
    type: 'regular',
    badgeLabel: 'Regular',
    frequencyMin: 20,
    firstBus: '06:00 AM',
    lastBus: '10:15 PM',
    durationMin: 40,
    distanceKm: 13.8,
    crowd: 'Moderate',
    fareSlab: [10, 15, 20, 25],
    stops: [
      'Satav High School Bus Stop',
      'Decathlon Wagholi',
      'Ubale Nagar Stop',
      'Kharadi IT Park',
      'Magarpatta City',
      'Hadapsar Gadital',
    ],
  },
  {
    number: '98',
    name: 'Pune Station',
    from: 'Wagholi',
    to: 'Pune Station',
    type: 'regular',
    badgeLabel: 'Regular',
    frequencyMin: 14,
    firstBus: '05:30 AM',
    lastBus: '11:10 PM',
    durationMin: 45,
    distanceKm: 14.6,
    crowd: 'Moderate',
    fareSlab: [10, 15, 20, 25, 30],
    stops: [
      'Wagholi Kesnand Phata',
      'BSIOTR College Stop',
      'Satav High School Bus Stop',
      'Chandan Nagar',
      'Viman Nagar',
      'Kalyani Nagar',
      'Ruby Hall',
      'Pune Station',
    ],
  },
  {
    number: '753F',
    name: 'Katraj',
    from: 'Wagholi',
    to: 'Katraj',
    type: 'regular',
    badgeLabel: 'Express',
    frequencyMin: 25,
    firstBus: '06:10 AM',
    lastBus: '09:45 PM',
    durationMin: 75,
    distanceKm: 24.4,
    crowd: 'High',
    fareSlab: [15, 20, 25, 30, 35, 40],
    stops: [
      'Wagholi Kesnand Phata',
      'Ubale Nagar Stop',
      'Kharadi Bypass',
      'Hadapsar Gadital',
      'Fatimanagar',
      'Swargate',
      'Bibwewadi',
      'Katraj',
    ],
  },
  {
    number: '135',
    name: 'Hinjewadi Phase 3',
    from: 'Swargate',
    to: 'Hinjewadi Phase 3',
    type: 'ev',
    badgeLabel: 'AC E-Bus',
    frequencyMin: 16,
    firstBus: '06:00 AM',
    lastBus: '10:30 PM',
    durationMin: 70,
    distanceKm: 22.8,
    crowd: 'High',
    fareSlab: [10, 15, 20, 25, 30, 35, 40, 45],
    stops: [
      'Swargate',
      'Deccan Gymkhana',
      'Shivajinagar',
      'Pune University',
      'Aundh',
      'Wakad',
      'Hinjewadi Phase 1',
      'Hinjewadi Phase 3',
    ],
  },
  {
    number: '115P',
    name: 'Hinjewadi Maan Phase 3',
    from: 'Pune Station',
    to: 'Hinjewadi Maan Phase 3',
    type: 'ev',
    badgeLabel: 'AC E-Bus',
    frequencyMin: 20,
    firstBus: '06:15 AM',
    lastBus: '10:15 PM',
    durationMin: 65,
    distanceKm: 21.5,
    crowd: 'Moderate',
    fareSlab: [10, 15, 20, 25, 30, 35, 40],
    stops: [
      'Pune Station',
      'Shivajinagar',
      'Baner',
      'Balewadi',
      'Wakad',
      'Hinjewadi Phase 1',
      'Hinjewadi Maan Phase 3',
    ],
  },
  {
    number: '103',
    name: 'Kothrud Depot',
    from: 'Pune Station',
    to: 'Kothrud Depot',
    type: 'regular',
    badgeLabel: 'Regular',
    frequencyMin: 12,
    firstBus: '05:30 AM',
    lastBus: '11:00 PM',
    durationMin: 35,
    distanceKm: 10.5,
    crowd: 'Moderate',
    fareSlab: [5, 10, 15, 20],
    stops: [
      'Pune Station',
      'Shivajinagar',
      'JM Road',
      'Deccan Gymkhana',
      'Karve Statue',
      'Kothrud Depot',
    ],
  },
  {
    number: '24',
    name: 'Katraj - Yerwada',
    from: 'Katraj',
    to: 'Yerwada',
    type: 'regular',
    badgeLabel: 'Regular',
    frequencyMin: 15,
    firstBus: '05:20 AM',
    lastBus: '10:50 PM',
    durationMin: 55,
    distanceKm: 17.2,
    crowd: 'Moderate',
    fareSlab: [10, 15, 20, 25, 30],
    stops: [
      'Katraj',
      'Bibwewadi',
      'Swargate',
      'Camp / MG Road',
      'Pune Station',
      'Yerwada',
    ],
  },
];

export const PASS_OPTIONS = [
  { id: 'pmc_pcmc', label: 'PMC & PCMC', price: 70.0, desc: 'Unlimited rides inside PMC & PCMC city limits for 1 calendar day.' },
  { id: 'all_route', label: 'All Route', price: 150.0, desc: 'Unlimited rides across all PMPML urban & outer routes for 1 day.' },
];

export const FARE_QUICK_PICKS = [5, 10, 15, 20, 25, 30, 35, 40, 50];

export const METRO_LINES = [
  {
    id: 'aqua',
    name: 'Aqua Line (East-West)',
    color: '#0284c7',
    stations: ['Vanaz', 'Anand Nagar', 'Ideal Colony', 'Nal Stop', 'Garware College', 'Deccan', 'PMC', 'Civil Court', 'Mangalwar Peth', 'Pune Railway Station', 'Ruby Hall', 'Bund Garden', 'Yerwada', 'Kalyani Nagar', 'Ramwadi'],
    fareRange: '₹10 – ₹35',
    freq: 'Every 7 min',
    feederBus: '98 / 159 connect Ramwadi & Pune Station to Wagholi',
  },
  {
    id: 'purple',
    name: 'Purple Line (North-South)',
    color: '#7c3aed',
    stations: ['PCMC', 'Sant Tukaram Nagar', 'Bhosari', 'Kasarwadi', 'Phugewadi', 'Dapodi', 'Bopodi', 'Khadki', 'Range Hill', 'Shivajinagar', 'Civil Court', 'Kasba Peth', 'Mandai', 'Swargate'],
    fareRange: '₹10 – ₹35',
    freq: 'Every 7 min',
    feederBus: '336 / 159 / 135 connect Swargate & Shivajinagar',
  },
];

// Live moving bus pins on the stylized Wagholi / Pune map
export const MAP_BUSES = [
  { id: 'b167', route: '167', type: 'regular', x: 42, y: 50, dx: 0.14, dy: -0.05, dest: 'Hadapsar Gadital', eta: 'Now' },
  { id: 'b328', route: '328', type: 'regular', x: 52, y: 49, dx: 0.12, dy: 0.02, dest: 'Wagholi Kesnand Phata', eta: 'Now' },
  { id: 'b98', route: '98', type: 'regular', x: 60, y: 49, dx: -0.11, dy: 0.03, dest: 'Pune Station', eta: '6 min' },
  { id: 'b159', route: '159', type: 'ev', x: 68, y: 42, dx: -0.08, dy: 0.07, dest: 'Swargate (E-Bus)', eta: '4 min' },
  { id: 'b336', route: '336', type: 'regular', x: 74, y: 48, dx: -0.13, dy: -0.02, dest: 'Bhakti Shakti Stand', eta: '2 min' },
  { id: 'b753', route: '753F', type: 'regular', x: 30, y: 61, dx: 0.15, dy: -0.06, dest: 'Katraj', eta: '9 min' },
];

export const ALL_STOPS = Array.from(new Set(ROUTES.flatMap((r) => r.stops))).sort();

export function calculateFareByStops(route, startStop, endStop) {
  if (!route) return 15;
  const i1 = route.stops.indexOf(startStop);
  const i2 = route.stops.indexOf(endStop);
  if (i1 === -1 || i2 === -1 || i1 === i2) return route.fareSlab[0] || 10;
  const diff = Math.abs(i2 - i1);
  const maxIdx = Math.max(1, route.stops.length - 1);
  const ratio = diff / maxIdx;
  const slabIdx = Math.min(route.fareSlab.length - 1, Math.round(ratio * (route.fareSlab.length - 1)));
  return route.fareSlab[slabIdx];
}

export function findConnectingRoutes(originQuery, destQuery) {
  const o = originQuery.trim().toLowerCase();
  const d = destQuery.trim().toLowerCase();
  const direct = [];
  for (const r of ROUTES) {
    const startIdx = r.stops.findIndex((s) => s.toLowerCase().includes(o));
    const endIdx = r.stops.findIndex((s) => s.toLowerCase().includes(d));
    if (startIdx !== -1 && endIdx !== -1 && startIdx !== endIdx) {
      direct.push({
        route: r,
        from: r.stops[startIdx],
        to: r.stops[endIdx],
        stopsCount: Math.abs(endIdx - startIdx),
        fare: calculateFareByStops(r, r.stops[startIdx], r.stops[endIdx]),
      });
    }
  }
  if (direct.length > 0) return { direct, transfers: [] };

  // Find 1-transfer options
  const transfers = [];
  for (const r1 of ROUTES) {
    const s1 = r1.stops.findIndex((s) => s.toLowerCase().includes(o));
    if (s1 === -1) continue;
    for (const r2 of ROUTES) {
      if (r1.number === r2.number) continue;
      const e2 = r2.stops.findIndex((s) => s.toLowerCase().includes(d));
      if (e2 === -1) continue;
      const hub = r1.stops.find((st) => r2.stops.includes(st));
      if (hub && !hub.toLowerCase().includes(o) && !hub.toLowerCase().includes(d)) {
        const f1 = calculateFareByStops(r1, r1.stops[s1], hub);
        const f2 = calculateFareByStops(r2, hub, r2.stops[e2]);
        transfers.push({ first: r1, second: r2, hub, from: r1.stops[s1], to: r2.stops[e2], totalFare: f1 + f2 });
        if (transfers.length >= 3) return { direct: [], transfers };
      }
    }
  }
  return { direct, transfers };
}
