// Top-level product definition: identity, headline spec, categories and the decision log.
// All dimensions in millimetres, mass in grams, cost in USD (estimated BOM at ~500k units/yr).

export const PHONE = {
  codename: 'Talo', // product name (D15); formal trademark clearance pending
  tagline: 'Compact 6.1" value flagship: full-power SoC, triple 50 MP, 3.5 mm jack, all-day+ battery.',
  version: 'Concept rev A — 2026-12-18',
  targetPrice: '$799 (12/256) · $899 (16/512)',
  body: { width: 71.0, height: 148.6, thickness: 10.3, bump: 0, cornerRadius: 11 },
};

export const SPEC_SHEET = [
  ['Form factor', '148.6 × 71.0 × 10.3 mm, completely flat back (no camera bump — lies flat, no wobble), rounded aluminium side band'],
  ['Mass (target)', '< 200 g (current estimate shown in BOM)'],
  ['Display', '6.1" LTPO AMOLED, 2640 × 1216 (476 ppi), 1–120 Hz, 2000 nits HBM / 3000 nits peak, 2160 Hz PWM + DC-like dimming'],
  ['Cover glass', 'Corning Gorilla Glass Victus 2 (front)'],
  ['Back', 'Nano-textured anodised aluminium, colour-matched to the band; full-width flush camera panel and a frosted glass Qi2/NFC panel, both 3.5 mm from the edges'],
  ['SoC', 'Qualcomm Snapdragon 8 Elite (SM8750, TSMC N3E) — 2× Oryon @ 4.32 GHz + 6× Oryon @ 3.53 GHz, Adreno 830, Hexagon NPU, integrated X80 5G modem'],
  ['Memory', '12 GB or 16 GB LPDDR5X-10667, package-on-package on the SoC (one unified pool for CPU/GPU/NPU/ISP)'],
  ['Storage', '256 GB or 512 GB UFS 4.1 (up to ~4.2 GB/s sequential read)'],
  ['Rear cameras', '50 MP main 1/1.3" f/1.7 sensor-shift OIS · 50 MP ultrawide 14 mm f/2.0 AF · 50 MP 3.5× periscope 85 mm f/2.6 OIS'],
  ['Front camera', '32 MP f/2.2 fixed focus, 4K60'],
  ['Battery', '6000 mAh silicon-carbon (23.3 Wh), single cell'],
  ['Charging', '65 W USB PD 3.1 PPS (no proprietary charger needed), 15 W Qi2 magnetic, 5 W reverse wired'],
  ['Audio', '3.5 mm headphone jack with dedicated Cirrus Logic DAC/amp, balanced stereo speakers (top + bottom, plus earpiece tweeter), Dolby Atmos, 3 mics'],
  ['Buttons', 'Power (right) · Volume +/− (left) · Two-stage mappable Action key (left, top)'],
  ['Connectivity', '5G sub-6 (no mmWave), Wi-Fi 7 (FastConnect 7900), Bluetooth 6.0, NFC, nano-SIM (right edge) + eSIM, USB-C 3.2 Gen 1 (DisplayPort alt-mode)'],
  ['Biometrics', 'Ultrasonic under-display fingerprint (Qualcomm 3D Sonic Gen 2), 2D face unlock'],
  ['SIM', 'nano-SIM tray on the right edge + eSIM (up to 8 profiles)'],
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
    id: 'D1', status: 'decided', title: 'Size class: 6.1" display (body later thickened by D13)',
    detail: 'Chosen over strict ≤6.0" (would need ~9.3 mm) and 6.3" (less compact). Leaves room for 3.5 mm jack, periscope and a 5500 mAh Si-C cell.',
  },
  {
    id: 'D2', status: 'decided', title: 'Camera set: Wide + Ultrawide + 3.5× periscope, all 50 MP',
    detail: 'Most versatile trio. 40 MP sensors do not exist in the current market; 50 MP is the standard flagship tier. Periscope folds the optical path sideways so the cameras fit inside the body.',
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
    id: 'D5', status: 'decided', title: 'SoC: Snapdragon 8 Elite (SM8750)',
    detail: 'Chosen over 8 Elite Gen 5 (+$45) and Dimensity 9500. One generation old at launch, ~85% of Gen 5 performance, best sustained perf/W per dollar; keeps the $799 entry price viable.',
  },
  {
    id: 'D6', status: 'decided', title: 'SKUs: 12 GB / 256 GB ($799) and 16 GB / 512 GB ($899)',
    detail: '12 GB base relies on the memory-efficiency plan (zero-copy media pipeline, zram/zstd, smart app lifecycle).',
  },
  {
    id: 'D7', status: 'decided', title: 'Fingerprint: ultrasonic (Qualcomm 3D Sonic Gen 2)',
    detail: 'Works with wet fingers and screen protectors, faster and more secure than optical; +~$6 accepted.',
  },
  {
    id: 'D8', status: 'decided', title: 'Action key: two-stage (half-press), fully mappable',
    detail: 'Half-press = focus/exposure lock in camera, full press = shutter; press / double-press / long-press mappable everywhere else. Side-key flex carries 4 dome switches.',
  },
  {
    id: 'D9', status: 'decided', title: 'SIM: nano-SIM tray + eSIM',
    detail: 'Best for travellers and all markets; the ~1.6 cm³ it costs is accepted.',
  },
  {
    id: 'D10', status: 'decided', title: 'Frame: 7000-series aluminium at launch, titanium as future Pro variant',
    detail: 'Aluminium is lighter, spreads heat better and is cheaper. Grade 5 Ti (+$25–35, +6 g) reserved for a later Pro model.',
  },
  {
    id: 'D11', status: 'decided', title: 'Colourways: Midnight Blue, Burgundy, Ivory',
    detail: 'Band and back in the same colour, matte nano-textured back to resist fingerprints. Midnight Blue is the hero colour.',
  },
  {
    id: 'D15', status: 'decided', title: 'Product name: Talo',
    detail: 'Chosen over Vyra (pending US class 9 application by another company) and Kova (existing class 9 marks and an accessory brand). Finnish for "house": warm, short, and works as a family brand. First-pass web check only: a formal USPTO / EUIPO / WIPO clearance by a trademark attorney is still required, plus domain and social handles.',
  },
  {
    id: 'D13', status: 'decided', title: 'Flat back, no camera bump: body 10.3 mm',
    detail: 'Body thickened from 8.6 to 10.3 mm so the camera covers sit flush with the back; the phone lies flat and does not wobble. Camera system unchanged. The extra depth allowed a bigger battery (see D14).',
  },
  {
    id: 'D14', status: 'decided', title: 'Battery: 6000 mAh to stay under 200 g',
    detail: '6000 mAh Si-C (23.3 Wh, ≈ 1.75 days typical) keeps the phone at ≈ 197 g. 6800 mAh was considered (≈ 207 g) and rejected for weight.',
  },
  {
    id: 'D18', status: 'decided', title: 'Dense internals: reshaped battery, bigger speaker chamber, magnesium mid-frame',
    detail: 'A cavity scan found 31.8 cm³ of empty space inside the 10.3 mm body. Same 6000 mAh cell made thicker and shorter; bottom speaker back volume 1.2 → 3 cc; larger haptic motor; L-shaped board sandwich and vapour chamber; boards shielded on both sides. The extra ≈ 4 g is paid for by a magnesium mid-frame (−2.8 g), so the phone stays under 200 g. About 23 cm³ remains: battery swelling gap, the Qi2/NFC layer, insulation behind the boards, antenna keep-outs, and the camera zone, where the 7.1 mm main camera sets the thickness. Using that space for battery would add weight (≈ +6 g for +550 mAh).',
  },
  {
    id: 'D17', status: 'decided', title: 'Camera suppliers: OmniVision OV50H main, Sony LYT-600 periscope, Sunny Optical modules',
    detail: 'Main: OV50H 1/1.3" in a Sunny Optical module with 8P lens and sensor-shift OIS. Periscope: Sony LYT-600 1/1.95" in a Sunny Optical folded module with prism-shift OIS. One module maker for both makes colour and white-balance matching across the zoom range easier. Costs are estimates until quotes are in.',
  },
  {
    id: 'D16', status: 'decided', title: 'Audio: balanced stereo (2 speakers + earpiece) rather than 4 speakers',
    detail: 'Approved: a second boxed speaker in the top corner firing out of the top edge, matched by DSP to the bottom 1115 speaker, with the earpiece as a top tweeter and Dolby Atmos / spatial audio with head tracking. That gives real left/right stereo in landscape for ≈ +$1.4 and 1.6 g. Four speakers (2 top + 2 bottom) would need ≈ 2 cc more volume: about 600 mAh of battery or the jack, plus ≈ $3 and 4 g, for little audible gain, since speakers this close together cannot create real surround; the "surround" effect comes from DSP either way.',
  },
  {
    id: 'D12', status: 'decided', title: 'Back: nano-textured aluminium with a frosted glass Qi2 panel',
    detail: 'Chosen over an all-glass back and over an aluminium/polymer sandwich. Real metal touch and fingerprint-resistant. Layout: a full-width flush camera panel at the top and a rounded-rectangle frosted glass panel running down to the bottom (Qi2 + NFC pass through it), both 3.5 mm from the edges with corners concentric to the body. No antenna lines on the back. Replaced the first Ø47 mm round window.',
  },
];
