// Top-level product definition: identity, headline spec, categories and the decision log.
// All dimensions in millimetres, mass in grams, cost in USD (estimated BOM at ~500k units/yr).

export const PHONE = {
  codename: 'Kestrel',
  tagline: 'Compact 6.1" value flagship: full-power SoC, triple 50 MP, 3.5 mm jack, all-day+ battery.',
  version: 'Concept rev A — 2026-12-18',
  targetPrice: '$799 (12/256) · $899 (16/512)',
  body: { width: 71.0, height: 148.6, thickness: 8.6, bump: 1.7, cornerRadius: 11 },
};

export const SPEC_SHEET = [
  ['Form factor', '148.6 × 71.0 × 8.6 mm (10.3 mm at camera bump), flat glass front/back, rounded aluminium side band'],
  ['Mass (target)', '≤ 199 g (current estimate shown in BOM)'],
  ['Display', '6.1" LTPO AMOLED, 2640 × 1216 (476 ppi), 1–120 Hz, 2000 nits HBM / 3000 nits peak, 2160 Hz PWM + DC-like dimming'],
  ['Cover glass', 'Corning Gorilla Glass Victus 2 (front), frosted Gorilla Glass 7i (back)'],
  ['SoC', 'Qualcomm Snapdragon 8 Elite (SM8750, TSMC N3E) — 2× Oryon @ 4.32 GHz + 6× Oryon @ 3.53 GHz, Adreno 830, Hexagon NPU, integrated X80 5G modem'],
  ['Memory', '12 GB or 16 GB LPDDR5X-10667, package-on-package on the SoC (one unified pool for CPU/GPU/NPU/ISP)'],
  ['Storage', '256 GB or 512 GB UFS 4.1 (up to ~4.2 GB/s sequential read)'],
  ['Rear cameras', '50 MP main 1/1.3" f/1.7 sensor-shift OIS · 50 MP ultrawide 14 mm f/2.0 AF · 50 MP 3.5× periscope 85 mm f/2.6 OIS'],
  ['Front camera', '32 MP f/2.2 fixed focus, 4K60'],
  ['Battery', '5500 mAh silicon-carbon (21.3 Wh), single cell'],
  ['Charging', '65 W USB PD 3.1 PPS (no proprietary charger needed), 15 W Qi2 magnetic, 5 W reverse wired'],
  ['Audio', '3.5 mm headphone jack with dedicated Cirrus Logic DAC/amp, stereo speakers, 3 mics'],
  ['Buttons', 'Power (right) · Volume +/− (left) · Mappable Action key (left, top)'],
  ['Connectivity', '5G sub-6 (no mmWave), Wi-Fi 7 (FastConnect 7900), Bluetooth 6.0, NFC, nano-SIM + eSIM, USB-C 3.2 Gen 1 (DisplayPort alt-mode)'],
  ['Biometrics', 'Ultrasonic under-display fingerprint (Qualcomm 3D Sonic Gen 2), 2D face unlock'],
  ['Durability', 'IP68 (1.5 m / 30 min), 7000-series aluminium band'],
  ['Software', 'Android 17 based, minimal skin, 6 OS updates / 7 years security'],
];

export const CATEGORIES = {
  structure:    { label: 'Structure & enclosure', color: '#9aa7b4' },
  display:      { label: 'Display & touch',       color: '#5ab0ff' },
  compute:      { label: 'Compute (SoC & logic)', color: '#ff7a59' },
  memory:       { label: 'Memory & storage',      color: '#ffb547' },
  power:        { label: 'Power & charging',      color: '#7bdc65' },
  camera:       { label: 'Cameras & imaging',     color: '#c58bff' },
  audio:        { label: 'Audio',                 color: '#ff6fae' },
  io:           { label: 'Ports & buttons',       color: '#4fd8c9' },
  connectivity: { label: 'Connectivity & RF',     color: '#8fa2ff' },
  sensors:      { label: 'Sensors & biometrics',  color: '#e6d36a' },
  thermal:      { label: 'Thermal',               color: '#ff9b6a' },
};

// Decision log. status: 'decided' | 'open'. Edit freely as the project moves on.
export const DECISIONS = [
  {
    id: 'D1', status: 'decided', title: 'Size class: 6.1" display, 8.6 mm body',
    detail: 'Chosen over strict ≤6.0" (would need ~9.3 mm) and 6.3" (less compact). Leaves room for 3.5 mm jack, periscope and a 5500 mAh Si-C cell.',
  },
  {
    id: 'D2', status: 'decided', title: 'Camera set: Wide + Ultrawide + 3.5× periscope, all 50 MP',
    detail: 'Most versatile trio. 40 MP sensors do not exist in the current market; 50 MP is the standard flagship tier. Periscope folds the optical path sideways to fit an 8.6 mm body.',
  },
  {
    id: 'D3', status: 'decided', title: 'Positioning: value flagship, $799–899',
    detail: 'Prioritise perf-per-dollar: last-gen-top SoC at a discount, aluminium band, LTPO panel from a second-source supplier, sub-6 only.',
  },
  {
    id: 'D4', status: 'decided', title: 'Tooling: Three.js web visualizer in this repo',
    detail: 'Parametric/procedural models driven by src/data so geometry, BOM and notes stay in sync.',
  },
  {
    id: 'O1', status: 'open', title: 'SoC: Snapdragon 8 Elite vs 8 Elite Gen 5 vs Dimensity 9500',
    detail: 'Recommendation: 8 Elite (SM8750). By late 2026 it is ~$40–60 cheaper than Gen 5 with ~85% of the performance and excellent sustained efficiency. Gen 5 only if we move to the $999 tier.',
  },
  {
    id: 'O2', status: 'open', title: 'Base memory: 12/256 vs 16/256',
    detail: '16 GB base adds ~$12 BOM. Recommendation: 12/256 base, 16/512 upper SKU; rely on the memory-efficiency work (see LPDDR5X notes) to make 12 GB feel like more.',
  },
  {
    id: 'O3', status: 'open', title: 'Fingerprint: ultrasonic vs optical',
    detail: 'Ultrasonic (+~$6) works with wet fingers and through screen protectors; optical is cheaper but needs panel brightness flash and is slower.',
  },
  {
    id: 'O4', status: 'open', title: 'Action key: single-stage vs two-stage (half-press)',
    detail: 'Two-stage enables a real half-press camera shutter (focus/lock) in addition to mappable actions. +~$0.80 BOM, slight extra side-key flex complexity.',
  },
  {
    id: 'O5', status: 'open', title: 'SIM: nano-SIM tray + eSIM vs eSIM-only',
    detail: 'Dropping the tray frees ~1.6 cm³ (≈ +150 mAh) and an ingress point, but hurts travellers and some markets.',
  },
  {
    id: 'O6', status: 'open', title: 'Frame material upgrade path',
    detail: 'Grade 5 titanium band adds ~$25–35 and machining time; 7000-series aluminium is lighter and dissipates heat better. Keep Ti as a possible "Pro" variant.',
  },
  {
    id: 'O7', status: 'open', title: 'Product name, colours & finishes',
    detail: '"Kestrel" is a placeholder codename. Proposed finishes: Slate, Bone, Moss (anodised band + matching frosted glass).',
  },
];
