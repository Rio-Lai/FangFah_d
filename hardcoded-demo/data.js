/* FangFah demo data — everything here is hard-coded / generated from a fixed seed.
   No backend, no API calls. Change numbers here, not in app.js. */
(function () {
  'use strict';

  // ---------- constants & formulas ----------
  const RAI_M2 = 1600;
  const CROPS = {
    sugarcane: { label: 'Sugarcane', residue: 'cane leaves', thai: 'ใบอ้อย', factor: 2.4, hv: 15, price: 900, color: '#8FA45A' },
    rice:      { label: 'Rice',      residue: 'rice straw',  thai: 'ฟางข้าว', factor: 0.4, hv: 14, price: 1250, color: '#C9D49A' },
    maize:     { label: 'Maize',     residue: 'maize stalks', thai: 'ต้นข้าวโพด', factor: 1.5, hv: 16, price: 600, color: '#D9B45A' }
  };
  const COLLECT = 0.5;      // 50% of residue is collectable
  const EFF = 0.25;         // electrical efficiency
  const RANGE = 0.30;       // ±30%

  function estimate(crop, rai) {
    const c = CROPS[crop];
    const t = rai * c.factor * COLLECT;
    const mwh = t * c.hv / 3.6 * EFF;
    const baht = t * c.price;
    return {
      t, tLo: t * (1 - RANGE), tHi: t * (1 + RANGE),
      mwh, baht, bahtLo: baht * (1 - RANGE), bahtHi: baht * (1 + RANGE)
    };
  }

  // ---------- seeded RNG ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(1407);
  const jit = (a) => (rnd() * 2 - 1) * a;

  // ---------- geometry helpers ----------
  const CENTER = [100.392, 15.2435];              // farm block centre (east-southeast of Takhli)
  const M_LAT = 110574;
  const M_LON = 111320 * Math.cos(CENTER[1] * Math.PI / 180);
  const ROT = -11 * Math.PI / 180;                // fields slightly skewed, like real cadastre
  function toLngLat(x, y) {
    const xr = x * Math.cos(ROT) - y * Math.sin(ROT);
    const yr = x * Math.sin(ROT) + y * Math.cos(ROT);
    return [+(CENTER[0] + xr / M_LON).toFixed(6), +(CENTER[1] + yr / M_LAT).toFixed(6)];
  }
  function offsetLngLat(ll, dxM, dyM) { return [ll[0] + dxM / M_LON, ll[1] + dyM / M_LAT]; }
  function distM(a, b) {
    const dx = (a[0] - b[0]) * M_LON, dy = (a[1] - b[1]) * M_LAT;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function circle(center, radiusM, n) {
    n = n || 96;
    const ring = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      ring.push(offsetLngLat(center, Math.cos(a) * radiusM, Math.sin(a) * radiusM));
    }
    return ring;
  }

  // ---------- farm plots ----------
  const ROWS = 5, COLS = 7, GAP = 16;
  const FIRST = ['Somchai', 'Malee', 'Prasert', 'Wichai', 'Sunee', 'Boonmee', 'Kanya', 'Anan', 'Pranee', 'Somsak',
    'Lamai', 'Chaiwat', 'Ratana', 'Manop', 'Porn', 'Sakda', 'Nittaya', 'Thongchai', 'Wanna', 'Prayoon',
    'Jintana', 'Surachai', 'Bua', 'Kittisak', 'Orawan', 'Sombat', 'Duangjai', 'Narong', 'Pensri', 'Udom',
    'Siriporn', 'Chalerm', 'Nok', 'Arthit', 'Ladda'];

  // special cells (row, col): ours in the middle, Malee to the east, Prasert to the south
  const SPECIAL = {
    '2,3': { num: 14, owner: 'Somchai', rai: 20, crop: 'sugarcane', status: 'grouped', conf: 82, harvestDeclared: '13 Jan', harvestSat: '14 Jan' },
    '2,4': { num: 21, owner: 'Malee', rai: 20, crop: 'sugarcane', status: 'grouped', conf: 86, harvestDeclared: '12 Jan', harvestSat: '12 Jan' },
    '3,3': { num: 17, owner: 'Prasert', rai: 18, crop: 'sugarcane', status: 'estimated', conf: 79, harvestDeclared: '—', harvestSat: '15 Jan' }
  };
  const RICE_CELLS = ['4,0', '4,1', '4,2', '4,5', '4,6', '3,6', '0,0', '3,0'];
  const MAIZE_CELLS = ['0,5', '1,6', '4,4', '0,1'];
  const LISTED_CELLS = ['1,1', '0,3', '3,5', '1,4'];
  const ACCEPTED_CELLS = ['0,6', '1,5', '0,4'];

  // numbering: row-major 1..35, then swap so the special cells get their numbers
  const nums = Array.from({ length: ROWS * COLS }, (_, i) => i + 1);
  function setNum(idx, n) { const j = nums.indexOf(n); const t = nums[idx]; nums[idx] = n; nums[j] = t; }
  Object.keys(SPECIAL).forEach(k => { const [r, c] = k.split(',').map(Number); setNum(r * COLS + c, SPECIAL[k].num); });

  // NDVI templates, Dec 2025 .. Nov 2026
  const MONTHS = ['Dec 2025', 'Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026', 'Sep 2026', 'Oct 2026', 'Nov 2026'];
  const MONTHS_SHORT = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
  const NDVI_T = {
    sugarcane: [0.74, 0.36, 0.22, 0.29, 0.38, 0.50, 0.62, 0.71, 0.77, 0.79, 0.78, 0.75],
    rice:      [0.30, 0.21, 0.36, 0.58, 0.71, 0.42, 0.28, 0.55, 0.74, 0.80, 0.58, 0.34],
    maize:     [0.24, 0.20, 0.22, 0.27, 0.35, 0.52, 0.70, 0.78, 0.66, 0.40, 0.28, 0.25]
  };

  const plots = [];
  const rowHeights = [];
  for (let r = 0; r < ROWS; r++) rowHeights.push(178 + rnd() * 26);
  const totalH = rowHeights.reduce((a, b) => a + b, 0) + GAP * (ROWS - 1);
  let yTop = totalH / 2;
  let ownerIdx = 3;
  for (let r = 0; r < ROWS; r++) {
    const h = rowHeights[r];
    // decide areas first so we can centre the row
    const cells = [];
    for (let c = 0; c < COLS; c++) {
      const key = r + ',' + c;
      const sp = SPECIAL[key];
      const rai = sp ? sp.rai : Math.round(10 + rnd() * 30);
      cells.push({ key, c, sp, rai, w: rai * RAI_M2 / h });
    }
    const extraGap = cells.map(() => (rnd() < 0.18 ? 22 + rnd() * 30 : 0)); // small irregular gaps (tracks, trees)
    const rowW = cells.reduce((a, b) => a + b.w, 0) + GAP * (COLS - 1) + extraGap.reduce((a, b) => a + b, 0);
    let x = -rowW / 2 + jit(28);
    cells.forEach((cell, ci) => {
      const { key, c, sp, rai, w } = cell;
      const idx = r * COLS + c;
      const x0 = x, x1 = x + w, y0 = yTop - h, y1 = yTop;
      const J = 5;
      const ring = [[x0 + jit(J), y1 + jit(J)], [x1 + jit(J), y1 + jit(J)], [x1 + jit(J), y0 + jit(J)], [x0 + jit(J), y0 + jit(J)]];
      ring.push(ring[0]);
      const coords = ring.map(p => toLngLat(p[0], p[1]));
      const cxy = toLngLat((x0 + x1) / 2, (y0 + y1) / 2);
      x = x1 + GAP + extraGap[ci];

      let crop = 'sugarcane';
      if (RICE_CELLS.includes(key)) crop = 'rice';
      if (MAIZE_CELLS.includes(key)) crop = 'maize';
      let status = 'estimated';
      if (LISTED_CELLS.includes(key)) status = 'listed';
      if (ACCEPTED_CELLS.includes(key)) status = 'accepted';
      let owner;
      if (sp) { crop = sp.crop; status = sp.status; owner = sp.owner; }
      else { owner = FIRST[ownerIdx++ % FIRST.length]; }

      const num = nums[idx];
      const id = 'NS-' + String(num).padStart(3, '0');
      const e = estimate(crop, rai);
      const base = NDVI_T[crop];
      const ndvi = base.map(v => Math.max(0.12, Math.min(0.88, +(v + jit(0.035)).toFixed(2))));
      if (sp) { for (let i = 0; i < 12; i++) ndvi[i] = base[i]; }
      const day = crop === 'sugarcane' ? 8 + Math.floor(rnd() * 16) : crop === 'rice' ? 2 + Math.floor(rnd() * 20) : 10 + Math.floor(rnd() * 15);
      const mon = crop === 'sugarcane' ? 'Jan' : crop === 'rice' ? 'May' : 'Sep';
      plots.push({
        id, num, owner, crop, area_rai: rai, status,
        conf: sp ? sp.conf : Math.round(71 + rnd() * 21),
        tonnes: e.t, tLo: e.tLo, tHi: e.tHi, mwh: e.mwh, baht: e.baht, bahtLo: e.bahtLo, bahtHi: e.bahtHi,
        ndvi,
        harvestDeclared: sp ? sp.harvestDeclared : (status === 'estimated' ? '—' : day + ' ' + mon),
        harvestSat: sp ? sp.harvestSat : (day + 1) + ' ' + mon,
        coords, centroid: cxy,
        local: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
      });
    });
    yTop -= h + GAP;
  }

  // ---------- fire hotspots (FIRMS-style, fake) ----------
  const HOT_LOCAL = [[-1180, 760, '3 Feb'], [2350, -1450, '28 Jan'], [1600, 2150, '9 Feb'], [-2650, -1850, '21 Jan'], [3100, 600, '17 Feb'], [-300, -2400, '12 Feb']];
  const hotspots = HOT_LOCAL.map(([x, y, d], i) => ({ id: 'FIRMS-' + (4100 + i * 37), date: d, coord: toLngLat(x, y), conf: ['nominal', 'high', 'nominal', 'high', 'nominal', 'low'][i] }));

  // ---------- Thailand residue blobs (sample) ----------
  const provinces = [
    { name: 'Nakhon Sawan', c: [100.12, 15.70], w: 1.0 },
    { name: 'Kamphaeng Phet', c: [99.52, 16.48], w: 0.85 },
    { name: 'Suphan Buri', c: [100.12, 14.47], w: 0.85 },
    { name: 'Kanchanaburi', c: [99.53, 14.02], w: 0.75 },
    { name: 'Udon Thani', c: [102.79, 17.41], w: 0.7 },
    { name: 'Khon Kaen', c: [102.83, 16.43], w: 0.85 },
    { name: 'Nakhon Ratchasima', c: [102.10, 14.97], w: 0.95 }
  ];
  const provincePoints = [];
  provinces.forEach(p => {
    provincePoints.push({ c: p.c, w: p.w });
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, d = rnd() * 0.45;
      provincePoints.push({ c: [p.c[0] + Math.cos(a) * d, p.c[1] + Math.sin(a) * d * 0.85], w: p.w * (0.35 + rnd() * 0.4) });
    }
  });

  // ---------- buyers, places ----------
  const OUR_ID = 'NS-014';
  const our = plots.find(p => p.id === OUR_ID);
  const buyer = { name: 'Takhli sugar mill (demo buyer)', coord: [100.336, 15.272], price: 900 };
  const takhli = [100.345, 15.263];

  // ---------- residue heat points ----------
  function pip(pt, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  const residuePoints = [];
  plots.forEach(p => {
    const xs = p.coords.map(c => c[0]), ys = p.coords.map(c => c[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const n = Math.round(p.area_rai * 0.9);
    const perRai = CROPS[p.crop].factor * COLLECT; // t/rai
    let made = 0, tries = 0;
    while (made < n && tries < n * 20) {
      tries++;
      const pt = [minX + rnd() * (maxX - minX), minY + rnd() * (maxY - minY)];
      if (pip(pt, p.coords)) { residuePoints.push({ c: pt, w: +(perRai / 1.2 * (0.8 + rnd() * 0.4)).toFixed(3) }); made++; }
    }
  });

  // ---------- groups ----------
  const groups = {
    'Takhli 01': { name: 'Takhli 01', members: ['NS-014', 'NS-021'] }
  };

  // ---------- community threads ----------
  const threads = {
    takhli01: {
      title: 'Pickup group · Takhli 01', sub: 'Somchai, Malee, Prasert', avatar: 'T1', unread: 0,
      messages: [
        { kind: 'system', text: 'Pickup group Takhli 01 formed · Somchai NS-014 + Malee NS-021 · ≈48 t', time: '09:15' },
        { from: 'Malee', plot: 'NS-021', th: 'รถจะมาวันที่ 14 ได้ไหม', en: 'Can the truck come on the 14th?', time: '09:21' },
        { from: 'Somchai', plot: 'NS-014', me: true, th: 'ได้ครับ ผมเกี่ยวเสร็จวันที่ 13', en: 'Yes, I finish harvesting on the 13th.', time: '09:24' },
        { from: 'Malee', plot: 'NS-021', th: 'ดีค่ะ ปีนี้ไม่ต้องเผาแล้ว', en: 'Great, no burning this year.', time: '09:25' },
        { from: 'Prasert', plot: 'NS-017', th: 'ขอดูราคาก่อนนะครับ', en: "Let me see the price first.", time: '09:40' }
      ]
    },
    buyers: {
      title: 'Buyer requests', sub: 'Mills and biomass plants', avatar: '฿', unread: 0,
      messages: [
        { kind: 'system', text: 'Buyers see pooled groups only, never single small farms.', time: 'Mon' },
        { kind: 'request', buyer: 'Nakhon Sawan biomass plant (demo)', group: 'Nong Pho 02', price: '1,150 ฿/t rice straw', tonnes: '≈36 t', state: 'closed', time: 'Mon' }
      ]
    },
    village: {
      title: 'Village: Nong Pho farmers', sub: '42 members', avatar: 'NP', unread: 2,
      messages: [
        { from: 'Headman Wichai', th: 'ประชุมหมู่บ้านวันเสาร์นี้ 9 โมงที่ศาลา', en: 'Village meeting this Saturday, 9 am at the sala.', time: 'Tue' },
        { from: 'Sunee', th: 'ใครมีเครื่องอัดฟางว่างบ้าง', en: 'Does anyone have a free baler?', time: 'Wed' },
        { from: 'Boonmee', th: 'ใช้ FangFah จองได้เลย รถมาเก็บถึงแปลง', en: 'Book it through FangFah, the truck comes to the field.', time: 'Wed' }
      ]
    }
  };

  const activity = [
    { time: '09:40', text: 'Prasert opened FangFah in LINE', kind: 'line' },
    { time: '09:15', text: 'Pickup group Takhli 01 formed · ≈48 t', kind: 'group' },
    { time: '09:12', text: 'Malee listed NS-021 · 20 rai cane leaves', kind: 'line' },
    { time: '08:40', text: 'Satellite update · 35 plots re-estimated (Sentinel-2)', kind: 'sat' },
    { time: 'Yesterday', text: 'Fire check · no hotspots within 500 m of Takhli 01', kind: 'fire' },
    { time: 'Mon', text: 'Nong Pho 02 picked up · 36 t rice straw', kind: 'accept' }
  ];

  // ---------- scripted LINE sequence (\ key) ----------
  const lineSteps = [
    { toast: { kind: 'line', title: 'LINE · New message from Prasert (NS-017)', th: 'ลงขายฟางอ้อย 18 ไร่', en: 'Listing cane leaves, 18 rai' } },
    { toast: { kind: 'ff', title: 'FangFah · Pickup group updated', th: '', en: 'Takhli 01 now 3 farms · ≈70 t' } },
    { toast: { kind: 'buyer', title: 'Buyer request · Takhli sugar mill (demo buyer)', th: '', en: '900 ฿/t for Takhli 01 · pickup Thu 14 Jan' } },
    { toast: { kind: 'line', title: 'LINE · Somchai, Malee and Prasert accepted', th: 'ยืนยันแล้ว ✓', en: 'Pickup confirmed · Thu 14 Jan' } }
  ];


  // ---------- Clicky (scripted AI helper) ----------
  // Each answer is a function of a small context object built in app.js:
  // { plot, group: {farms, tonnes}, step, fireText }
  const clicky = {
    greeting: "Hi Somchai. I can explain anything on the map: crops, residue value, pickup groups and fire checks. Tap a question or ask your own.",
    chips: ['What crop is this?', 'How much is my residue worth?', 'Why join a pickup group?', 'What should I do before harvest?'],
    answers: {
      crop: (x) => x.plot.id === 'NS-014'
        ? "This is sugarcane (82% confidence). The satellite greenness (NDVI) stays high for about 11 months and drops sharply around 14 January, which matches a cane harvest. Your neighbours NS-021 and NS-017 show the same pattern."
        : `Plot ${x.plot.id} looks like ${x.cropLabel.toLowerCase()} (${x.plot.conf}% confidence). ${x.cropWhy}`,
      worth: (x) => x.plot.id === 'NS-014'
        ? "About 24 tonnes of cane leaves from your 20 rai (likely 17–31 t). At the demo buyer price of 900 ฿/t that is about 21,600 ฿ (15,100–28,100 ฿), and enough to make about 25 MWh of electricity. The range is ±30% because leaf yield varies by variety and how the field was cut."
        : `Plot ${x.plot.id} has about ${x.t} of ${x.residue} from ${x.plot.area_rai} rai (likely ${x.tRange}). At ${x.price} ฿/t that is about ${x.baht} (${x.bahtRange}), or about ${x.mwh} of electricity.`,
      group: (x) => `One truck and baler cost about the same whether they collect 24 t or 70 t, so buyers only come out for bigger loads. FangFah pools farms within 5 km that harvest within 7 days of each other. Takhli 01 is now ${x.group.farms} farms and ≈${x.group.tonnes} t, which ${x.group.tonnes >= 60 ? 'is enough for a sugar mill to send one truck for everyone.' : 'is close to a full truck. One more neighbour would make it worth a mill’s trip.'}`,
      harvest: (x) => "Three things: 1) Confirm your harvest date in LINE (you said 13 Jan). 2) Leave the leaves on the field in rows instead of burning; the baler picks up rows fastest. 3) Keep the field edge clear so the truck can reach the meeting point. The buyer checks the satellite fire map, so a burned field can lose the deal.",
      fire: (x) => `${x.fireText} FangFah checks NASA FIRMS-style hotspots around every listed plot after harvest, so buyers know the residue is still there and nobody burned it.`,
      ndvi: (x) => "NDVI is a greenness score from satellite photos: about 0.8 is a full green crop, about 0.2 is bare soil or stubble. A sudden drop tells us when a field was harvested, and the shape of the year tells us which crop it is.",
      fallback: (x) => "Good question. In this demo I can explain crops, residue value, pickup groups, harvest prep and fire checks for any plot on the map. Try one of the suggestions below, or right-click a plot and choose “Ask Clicky about this plot”."
    },
    keywords: [
      ['fire', ['fire', 'burn', 'hotspot', 'smoke', 'เผา']],
      ['ndvi', ['ndvi', 'green', 'satellite']],
      ['worth', ['worth', 'money', 'baht', 'price', 'value', 'sell', 'pay', 'much', 'ราคา', 'เงิน']],
      ['group', ['group', 'pool', 'join', 'neighbour', 'neighbor', 'truck', 'pickup', 'together']],
      ['harvest', ['before', 'harvest', 'prepare', 'should i do', 'tips', 'เกี่ยว']],
      ['crop', ['crop', 'what is this', 'plant', 'grow', 'cane', 'rice', 'maize', 'อ้อย', 'ข้าว']]
    ],
    cropWhy: {
      sugarcane: 'Greenness stays high most of the year and drops sharply in January at harvest, which is the typical cane pattern here.',
      rice: 'Greenness rises and falls twice a year, which matches two rice crops with flooded fields in between.',
      maize: 'One short green season peaking around July and harvested in September matches a rainy-season maize crop.'
    }
  };

  window.FF_DATA = {
    clicky,
    RAI_M2, CROPS, COLLECT, EFF, RANGE, estimate, MONTHS, MONTHS_SHORT,
    plots, hotspots, provinces, provincePoints, residuePoints, buyer, takhli, OUR_ID,
    groups, threads, activity, lineSteps,
    geo: { circle, distM, offsetLngLat, CENTER },
    views: {
      thailand: [[97.3, 5.6], [105.7, 20.5]],
      nakhonSawan: { center: [100.25, 15.5], zoom: 9.2 }
    }
  };
})();
