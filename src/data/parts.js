// Component database. Each entry is one selectable part in the 3D viewer.
//
// Fields
//   id        unique key, must match a builder in src/scene/models.js
//   name      display name
//   cat       category key (see CATEGORIES in phone.js)
//   mount     optional id of the part it is mounted on; it then moves with that part when exploded
//   explode   [x, y, z] offset in mm at 100% explode (added to the mount's offset)
//   cost      estimated unit cost in USD (volume pricing; rough, for budgeting only)
//   mass      estimated mass in grams
//   status    'selected' (baseline choice) | 'candidate' (shortlisted, not locked) | 'open' (needs decision)
//   summary   one-line description
//   specs     [label, value] pairs
//   suppliers candidate vendors / part numbers
//   notes     engineering notes, rationale, risks
//   label     show a floating label in the viewer

export const PARTS = [
  // ───────────────────────────── Structure ─────────────────────────────
  {
    id: 'frame', name: 'Side band (frame)', cat: 'structure', explode: [0, 0, 0],
    cost: 15.5, mass: 23.0, status: 'selected', label: true,
    summary: 'CNC-machined 7000-series aluminium band with rounded edges, anodised.',
    specs: [
      ['Material', 'Al 7075-T6 class (≈ 570 MPa yield)'],
      ['Outline', '148.6 × 71.0 × 10.3 mm, R11 corners'],
      ['Wall', '1.7 mm nominal, rounded 1.2 mm edge radius'],
      ['Finish', 'Bead-blast + hard anodise (Type III), 3 colourways'],
      ['Antenna splits', '4 × injection-moulded PBT/glass breaks'],
    ],
    suppliers: ['Foxconn (FIH)', 'BYD Electronic', 'Lens Technology'],
    notes: [
      'Band and midframe are machined from ONE billet in production (unibody); shown as two parts here so the plate can be inspected separately.',
      'Rounded sides echo the iPhone X hand-feel requested; flat-edge variant possible with no internal changes.',
      'Decided (D10): aluminium at launch; titanium Grade 5 reserved for a future Pro variant (+$25–35, +6 g, worse heat spreading).',
    ],
  },
  {
    id: 'midframe', name: 'Midframe plate (magnesium)', cat: 'structure', explode: [0, 0, 14],
    cost: 0, mass: 5.7, status: 'selected',
    summary: 'Die-cast magnesium plate that carries the display and stiffens the chassis (cost included in band).',
    specs: [
      ['Material', 'AZ91D magnesium alloy, die-cast, conversion-coated; bonded/screwed into the aluminium band'],
      ['Thickness', '0.6 mm, locally 0.35 mm under SoC for vapour chamber'],
      ['Cut-outs', 'Front camera, proximity sensor, ultrasonic fingerprint window'],
      ['Function', 'Display support, EMI ground plane, heat spreading into band'],
    ],
    suppliers: ['Foxconn (FIH)', 'BYD Electronic'],
    notes: ['Decided (D18): magnesium instead of aluminium saves 2.8 g (1.8 vs 2.7 g/cm³), which pays for the denser internals and keeps the phone under 200 g.', 'Torsional stiffness target ≥ 0.9 N·m/° — to validate in FEA once the band profile is frozen.'],
  },
  {
    id: 'backPlate', name: 'Back plate (nano-textured aluminium)', cat: 'structure', explode: [0, 0, -46],
    cost: 5.6, mass: 1.7, status: 'selected', label: true,
    summary: 'Aluminium back plate with a fine-grain nano-textured anodised finish, colour-matched to the band. Frames the camera panel and the Qi2 glass panel.',
    specs: [
      ['Material', '6013 aluminium, 0.65 mm, bonded to the band'],
      ['Finish', 'Ultra-fine bead blast + chemical etch → nano-grain texture, Type II anodise, anti-fingerprint coat'],
      ['Openings', 'Full-width camera panel (64 × 30.3 mm) and Qi2/NFC glass panel (64 × 107.8 mm), both R7.5'],
      ['Margins', '3.5 mm from every outer edge of the phone and 3.5 mm between the two panels'],
      ['Antenna lines', 'None: the glass panel is the RF window; cellular uses the split band'],
      ['Colours', 'Midnight Blue · Burgundy · Ivory (same anodise as the band)'],
    ],
    suppliers: ['Foxconn (FIH)', 'BYD Electronic', 'Catcher Technology'],
    notes: [
      'Decided (D12): aluminium back with a frosted glass Qi2 panel instead of an all-glass back. Feels premium, hides fingerprints.',
      'With the two large openings the plate is now a 0.65 mm skeleton (1.5 mm rails at the sides, top and bottom, 3.5 mm strip between the panels). It is bonded to the band and backed by the mid-frame; check torsional stiffness in the FEA before tooling. A one-piece machined band + back (unibody) is the fallback.',
      'Metal blocks the 128 kHz Qi field and RF, hence the glass panel over the coil. The two polymer antenna lines were removed: the large glass panel already opens the back to RF, and the cellular antennas are the band splits.',
      'Bonus: the back plate doubles as a heat spreader (≈ 4× the in-plane conductivity of glass), lowering hot-spot temperature behind the SoC.',
      'The Qi2 alignment magnets work straight through aluminium (non-ferromagnetic), so only the coil needs the window.',
    ],
  },
  {
    id: 'rfWindow', name: 'Qi2 / NFC glass panel', cat: 'structure', explode: [0, 0, -52],
    cost: 3.9, mass: 11.1, status: 'selected', label: true,
    summary: 'Frosted glass panel with rounded corners from below the camera panel down to the bottom, over the wireless-charging coil.',
    specs: [
      ['Material', 'Gorilla Glass 7i, 0.65 mm, matte etched, tinted to match'],
      ['Size', '64 × 107.8 mm, R7.5 (concentric with the R11 body corners), 3.5 mm from the side and bottom edges and from the camera panel'],
      ['Mounting', 'Laser-cut seat in the back plate, PSA + IP68 gasket'],
      ['Passes', 'Qi2 15 W charging field, NFC (13.56 MHz)'],
    ],
    suppliers: ['Corning + Lens Technology'],
    notes: [
      'The Ø43 mm Qi2 coil sits fully inside the panel.',
      'Bigger glass also helps NFC and the Wi-Fi/GNSS antennas, but a drop on the back is more likely to crack it than the old Ø47 mm disc: the seat is fully supported and the panel replaceable on its own.',
    ],
  },
  {
    id: 'cameraDeco', name: 'Camera panel', cat: 'structure', explode: [0, 0, -58],
    cost: 3.8, mass: 4.3, status: 'selected',
    summary: 'Full-width flush camera panel (no bump) with sapphire lens covers, tinted to match the Qi2 glass panel.',
    specs: [
      ['Size', '64 × 30.3 mm, R7.5, across the full width with 3.5 mm to the top and side edges; flush with the back (0 mm protrusion)'],
      ['Lens covers', 'Sapphire crystal, AR coated both sides'],
      ['Holes', 'Main, ultrawide, periscope, dual-LED flash, dToF, rear mic'],
    ],
    suppliers: ['Lens Technology', 'Crystal-Optech (sapphire)'],
    notes: ['Decided (D13): the body was thickened to 10.3 mm so the cameras need no bump — the phone lies flat on a table.', 'Sapphire covers sit 0.05 mm below the back surface, so they never touch the table and resist scratches.'],
  },
  {
    id: 'antennas', name: 'Antenna system', cat: 'connectivity', explode: [0, 0, 0],
    cost: 4.5, mass: 1.0, status: 'selected',
    summary: 'Frame-split metal antennas + LDS/flex antennas: 5G sub-6 4×4, Wi-Fi 7 2×2, GNSS L1/L5, NFC.',
    specs: [
      ['Cellular', '4 frame segments (2 top, 2 bottom), 4×4 MIMO n77/n78/n79'],
      ['Wi-Fi / BT', '2 × LDS antennas near top'],
      ['GNSS', 'Dual-band L1 + L5'],
      ['Tuning', 'Aperture tuners on each segment (hand-grip compensation)'],
    ],
    suppliers: ['Sunway Communication', 'Speed Wireless', 'Amphenol'],
    notes: ['Metal band + glass back is the standard compromise; splits are placed away from the usual grip on the long edges.'],
  },

  // ───────────────────────────── Display ─────────────────────────────
  {
    id: 'coverGlass', name: 'Cover glass', cat: 'display', explode: [0, 0, 44],
    cost: 5.5, mass: 11.0, status: 'selected', label: true,
    summary: 'Gorilla Glass Victus 2, flat, 0.7 mm, with anti-reflective + oleophobic coatings.',
    specs: [
      ['Material', 'Corning Gorilla Glass Victus 2'],
      ['Thickness', '0.70 mm'],
      ['Coatings', 'AR (≤ 1% reflectance option), oleophobic'],
      ['Shape', 'Flat 2D, 2.5D edge chamfer'],
    ],
    suppliers: ['Corning', 'Lens Technology (cutting/coating)'],
    notes: ['Flat glass is cheaper, easier to protect and repair than curved edges.'],
  },
  {
    id: 'oled', name: 'LTPO AMOLED panel', cat: 'display', explode: [0, 0, 32],
    cost: 42.0, mass: 8.5, status: 'selected', label: true,
    summary: '6.1" 2640×1216 LTPO AMOLED, 1–120 Hz, on-cell touch, 2000/3000 nits.',
    specs: [
      ['Diagonal', '6.1" (141.0 × 63.4 mm active), 20:9'],
      ['Resolution', '2640 × 1216, 476 ppi'],
      ['Refresh', 'LTPO 1–120 Hz, 240 Hz touch sampling (2 kHz burst)'],
      ['Brightness', '2000 nits HBM, 3000 nits peak (HDR)'],
      ['Dimming', '2160 Hz PWM + DC-like at low brightness'],
      ['Stack', 'Polariser-less COE option, Y-OCTA on-cell touch'],
      ['Bezels', '≈ 1.4 mm uniform, 3.6 mm punch hole'],
    ],
    suppliers: ['BOE (Q10 material)', 'TCL CSOT', 'Samsung Display (M13)'],
    notes: [
      'Dual-source BOE + CSOT keeps panel cost near $40; Samsung M13 as premium fallback (~$55).',
      'LTPO is the single biggest display-side battery saver (static content drops to 1 Hz).',
      'Bottom chin equal to side bezels via COP (chip-on-panel) bending of the display IC tail.',
    ],
  },
  {
    id: 'fingerprint', name: 'Ultrasonic fingerprint sensor', cat: 'sensors', explode: [0, 0, 23],
    cost: 9.0, mass: 0.4, status: 'selected',
    summary: 'Qualcomm 3D Sonic Gen 2 under-display sensor, 8 × 8 mm.',
    specs: [
      ['Type', 'Ultrasonic (works wet, through protectors)'],
      ['Area', '8 × 8 mm (Gen 2)'],
      ['Unlock time', '~ 0.2 s'],
      ['Position', '≈ 25 mm from bottom edge (thumb-natural)'],
    ],
    suppliers: ['Qualcomm 3D Sonic Gen 2', 'Alt: Goodix optical (−$6)'],
    notes: ['Decided (D7): ultrasonic over optical — works wet and through protectors.'],
  },

  // ───────────────────────────── Thermal ─────────────────────────────
  {
    id: 'vaporChamber', name: 'Vapour chamber + graphite', cat: 'thermal', explode: [0, 0, 7],
    cost: 4.6, mass: 5.2, status: 'selected',
    summary: 'L-shaped vapour chamber over the whole board sandwich, plus graphite sheets over the battery and on the back.',
    specs: [
      ['Area', 'L-shape ≈ 1650 mm² covering the full upper board (was 30 × 34 mm over the SoC only)'],
      ['Thickness', '0.4 mm, copper wick + sintered support pillars'],
      ['Interface', 'Thermal gel to SoC, graphite sheet to midframe'],
      ['Graphite', '0.04 mm sheet under the mid-frame over the battery; 0.04 mm sheet on the back plate (with a hole over the Qi2/NFC coils)'],
      ['Target', 'Sustain ≥ 80% of peak GPU perf for 20 min at 25 °C ambient'],
    ],
    suppliers: ['Auras', 'Jentech', 'Forcecon'],
    notes: ['Sized to keep skin temperature ≤ 43 °C in long gaming sessions; 8 Elite is efficient enough that a small VC is enough.'],
  },

  // ───────────────────────────── Main board stack ─────────────────────────────
  {
    id: 'boardLower', name: 'Main logic board — lower', cat: 'compute', explode: [0, 0, -22],
    cost: 10.0, mass: 4.6, status: 'selected', label: true,
    summary: '12-layer any-layer HDI PCB (L-shape around the camera cluster) — RF and power side, populated and shielded on both sides.',
    specs: [
      ['Type', 'Any-layer HDI, 12 L, 0.8 mm'],
      ['Shape', 'L-shape wrapping the cameras'],
      ['Carries', 'RF front-end, PA modules, charger, NFC, eSIM'],
      ['Shielding', '4 cans inside the sandwich, 5 cans on the back side (power stage, RF filters)'],
    ],
    suppliers: ['Zhen Ding', 'AT&S', 'Unimicron'],
    notes: ['Stacked "sandwich" board (lower + interposer + upper) saves ≈ 35% board area vs a single board, which buys battery volume.'],
  },
  {
    id: 'interposer', name: 'Board interposer', cat: 'compute', explode: [0, 0, -12],
    cost: 2.3, mass: 0.8, status: 'selected',
    summary: 'L-shaped ring interposer linking the two boards (≈ 750 signals), opened on the right for the SIM tray.',
    specs: [['Height', '2.1 mm'], ['Signals', '≈ 750 vias'], ['Process', 'Solder-ball attached ring PCB'], ['Opening', '11 mm gap in the right wall: the nano-SIM tray slides in between the boards']],
    suppliers: ['Zhen Ding', 'Ibiden'],
    notes: [],
  },
  {
    id: 'boardUpper', name: 'Main logic board — upper', cat: 'compute', explode: [0, 0, -2],
    cost: 8.5, mass: 3.4, status: 'selected',
    summary: 'L-shaped upper HDI board carrying SoC/RAM, storage, PMIC, Wi-Fi (with front-end modules) and audio DAC.',
    specs: [['Type', 'Any-layer HDI, 10 L, 0.8 mm'], ['Shape', 'L: also covers the RF area left of the cameras, so the whole board area is double-stacked'], ['Carries', 'SoC (PoP), UFS, PMIC, Wi-Fi/BT + 2 FEMs, DAC, camera connectors'], ['Shielding', '2 cans on top, 5 cans underneath']],
    suppliers: ['Zhen Ding', 'AT&S'],
    notes: ['Faces the vapour chamber so the SoC has the shortest thermal path.'],
  },
  {
    id: 'soc', name: 'Snapdragon 8 Elite (SM8750)', cat: 'compute', mount: 'boardUpper', explode: [0, 0, 4],
    cost: 165.0, mass: 0.6, status: 'selected', label: true,
    summary: '3 nm TSMC N3E SoC with integrated X80 5G modem — best perf/W/$ in late 2026.',
    specs: [
      ['Process', 'TSMC N3E (3 nm)'],
      ['CPU', '2× Oryon Phoenix-L @ 4.32 GHz + 6× Phoenix-M @ 3.53 GHz'],
      ['GPU', 'Adreno 830 (sliced architecture)'],
      ['NPU', 'Hexagon, ~45% faster than 8 Gen 3'],
      ['ISP', 'Spectra triple 18-bit, 3 × 48 MP concurrent'],
      ['Modem', 'Snapdragon X80 (integrated), 5G sub-6'],
      ['Memory IF', 'LPDDR5X up to 10.7 Gbps, 4 × 16-bit'],
    ],
    suppliers: ['Qualcomm SM8750-AB', 'Alt: SM8850 (8 Elite Gen 5, +$45)', 'Alt: MediaTek Dimensity 9500'],
    notes: [
      'Why this chip: one generation old by launch, so ~25% cheaper than the newest part while still beating it in sustained efficiency per dollar.',
      'Run the big cores capped at 4.1 GHz by default ("balanced" profile) — loses ~3% single-core score, saves ~12% CPU energy.',
      'Price includes the modem; the rest of the RF (transceiver, PAs) is separate.',
    ],
  },
  {
    id: 'ram', name: 'LPDDR5X memory (PoP)', cat: 'memory', mount: 'soc', explode: [0, 0, 5],
    cost: 34.0, mass: 0.3, status: 'selected', label: true,
    summary: '12 GB (16 GB SKU) LPDDR5X-10667 stacked package-on-package on the SoC.',
    specs: [
      ['Capacity', '12 GB / 16 GB'],
      ['Speed', '10 667 MT/s (≈ 85 GB/s)'],
      ['Packaging', 'PoP on SoC — shortest traces, lowest I/O power'],
      ['Cost', '12 GB ≈ $34 · 16 GB ≈ $46'],
    ],
    suppliers: ['Samsung', 'SK hynix', 'Micron'],
    notes: [
      'Memory is ALREADY unified: CPU, GPU, NPU and ISP share this one pool, like Apple silicon. The gains now come from using it better.',
      'Plan: zero-copy camera → NPU → GPU pipeline via shared DMA-BUF heaps (no duplicate frame buffers).',
      'Plan: zram with zstd + MGLRU tuning, app-launch prefetch, and a strict background-cache policy; target ≥ 30 apps warm on 12 GB.',
      'Avoid "virtual RAM" swap-to-flash marketing: it wears UFS and rarely helps.',
    ],
  },
  {
    id: 'ufs', name: 'UFS 4.1 storage', cat: 'memory', mount: 'boardUpper', explode: [0, 0, 4],
    cost: 17.0, mass: 0.4, status: 'selected', label: true,
    summary: '256 GB (512 GB SKU) UFS 4.1, ~4.2 GB/s read, ~2.8 GB/s write.',
    specs: [
      ['Capacity', '256 GB / 512 GB'],
      ['Interface', 'UFS 4.1, 2 lanes MIPI M-PHY 5.0'],
      ['Seq. read/write', '≈ 4200 / 2800 MB/s'],
      ['Cost', '256 GB ≈ $17 · 512 GB ≈ $30'],
    ],
    suppliers: ['Kioxia', 'Samsung', 'SK hynix', 'YMTC (non-US SKU)'],
    notes: ['No microSD — UFS 4.1 is ~40× faster and keeps the IP68 sealing simple.'],
  },
  {
    id: 'pmic', name: 'PMIC set', cat: 'power', mount: 'boardUpper', explode: [0, 0, 4],
    cost: 6.5, mass: 0.2, status: 'selected',
    summary: 'Qualcomm PMK8750 / PM8750 power-management companions.',
    specs: [['Rails', '30+ buck/LDO rails'], ['Fuel gauge', 'Coulomb-counter, 1% accuracy']],
    suppliers: ['Qualcomm (paired with SoC)'],
    notes: [],
  },
  {
    id: 'wifi', name: 'Wi-Fi 7 / BT 6.0 module', cat: 'connectivity', mount: 'boardUpper', explode: [0, 0, 4],
    cost: 7.0, mass: 0.2, status: 'selected',
    summary: 'FastConnect 7900: Wi-Fi 7 2×2, BT 6.0, UWB-ready.',
    specs: [['Wi-Fi', '802.11be, 320 MHz, 2×2, HBS multi-link'], ['Bluetooth', '6.0, LE Audio, aptX Lossless'], ['Process', '6 nm']],
    suppliers: ['Qualcomm FastConnect 7900'],
    notes: [],
  },
  {
    id: 'dac', name: 'Hi-Fi DAC / headphone amp', cat: 'audio', mount: 'boardUpper', explode: [0, 0, 4],
    cost: 2.4, mass: 0.1, status: 'candidate',
    summary: 'Dedicated DAC + amp feeding the 3.5 mm jack.',
    specs: [
      ['Part', 'Cirrus Logic CS43131'],
      ['SNR', '130 dB'],
      ['Output', 'Up to 2 Vrms, drives 300 Ω headphones'],
      ['Formats', '32-bit/384 kHz PCM, DSD256'],
    ],
    suppliers: ['Cirrus Logic CS43131', 'Alt: ESS ES9219Q'],
    notes: ['Jack detection + impedance sensing to auto-select gain.'],
  },
  {
    id: 'rfTransceiver', name: 'RF transceiver', cat: 'connectivity', mount: 'boardLower', explode: [0, 0, 3],
    cost: 9.0, mass: 0.2, status: 'selected',
    summary: 'SDR transceiver paired with the X80 modem.',
    specs: [['Bands', 'Global sub-6 incl. n77/n78/n79'], ['Carrier aggregation', 'Up to 6CC downlink']],
    suppliers: ['Qualcomm SDR'],
    notes: [],
  },
  {
    id: 'pam', name: 'RF front-end modules (PAMiD ×2)', cat: 'connectivity', mount: 'boardLower', explode: [0, 0, 3],
    cost: 11.0, mass: 0.4, status: 'selected',
    summary: 'Power amplifier / filter modules for low-, mid- and high-band.',
    specs: [['Modules', 'Mid/high-band PAMiD + low-band PAMiD'], ['mmWave', 'Not fitted (cost/space)']],
    suppliers: ['Qorvo', 'Skyworks', 'Qualcomm RFFE'],
    notes: ['Skipping mmWave saves ~$15 and two antenna modules; negligible real-world impact outside a few US cities.'],
  },
  {
    id: 'charger', name: 'Charger IC + NFC + eSIM', cat: 'power', mount: 'boardLower', explode: [0, 0, 3],
    cost: 6.0, mass: 0.2, status: 'selected',
    summary: 'Switched-capacitor charger, NFC controller and eSIM secure element.',
    specs: [
      ['Charger', '2:1 switched-cap, 65 W, ≥ 98% efficient'],
      ['NFC', 'NXP SN300 class, payments + card emulation'],
      ['eSIM', 'Up to 8 profiles'],
    ],
    suppliers: ['Southchip / TI (charger)', 'NXP (NFC)', 'Thales/STMicro (eSIM)'],
    notes: [],
  },

  // ───────────────────────────── Power ─────────────────────────────
  {
    id: 'battery', name: 'Battery 6000 mAh Si-C', cat: 'power', explode: [0, 0, -14],
    cost: 11.8, mass: 77.2, status: 'selected', label: true,
    summary: 'Single-cell silicon-carbon anode pouch, 6000 mAh / 23.3 Wh.',
    specs: [
      ['Capacity', '6000 mAh typ. / 5840 mAh rated'],
      ['Energy', '23.3 Wh @ 3.88 V nominal'],
      ['Chemistry', 'Si-C anode (≈ 10% Si), 4.48 V max'],
      ['Size', '71.3 × 62 × 6.15 mm (27.2 cm³, ≈ 855 Wh/L): same cell volume, reshaped to use the full depth'],
      ['Cycle life', '≥ 80% after 1000 cycles'],
      ['Removal', 'Stretch-release adhesive tabs (repairability)'],
    ],
    suppliers: ['ATL', 'Sunwoda', 'BYD'],
    notes: [
      'Silicon-carbon is what makes 6000 mAh fit a 6.1" body: a graphite cell of the same volume would be ≈ 4900 mAh.',
      'Set to 6000 mAh (D14) to keep the phone under 200 g. Reshaped (D18): thicker and shorter, sitting directly on the Qi2/NFC stack. That freed a 7 mm strip at the bottom for a 3 cc speaker chamber and a bigger haptic motor.',
      'Estimated endurance: ≈ 10–12 h screen-on (mixed), ~1.75 days typical.',
      'Swelling allowance of 8% in z built into the stack (0.5 mm gap under the mid-frame graphite).',
      'Inside: 13 stacked electrode sets (Si-C anode on copper, separator, NMC cathode on aluminium), protection board (PCM) and nickel/copper tabs along the top seal.',
    ],
  },
  {
    id: 'wireless', name: 'Qi2 coil + magnet ring', cat: 'power', explode: [0, 0, -34],
    cost: 5.3, mass: 6.7, status: 'selected', label: true,
    summary: 'Qi2 magnetic wireless charging (15 W) with alignment magnet array, plus the NFC loop antenna around it.',
    specs: [
      ['Standard', 'Qi2 (Magnetic Power Profile), 15 W'],
      ['Coil', 'Litz-wire copper, ferrite backing'],
      ['Magnets', 'N52 ring + orientation magnet'],
      ['Extra', 'Compatible with MagSafe accessories'],
      ['NFC', 'Ø57–60 mm loop antenna on its own flex ring around the magnets'],
    ],
    suppliers: ['Luxshare', 'Sunlord'],
    notes: ['Magnets also enable cases/wallets/stands ecosystem at zero extra cost for us.'],
  },

  // ───────────────────────────── Cameras ─────────────────────────────
  {
    id: 'camMain', name: 'Main camera 50 MP 1/1.3"', cat: 'camera', explode: [0, 0, -28],
    cost: 22.0, mass: 6.5, status: 'selected', label: true,
    summary: '50 MP 1/1.3" sensor, 24 mm f/1.7, sensor-shift OIS, 8P lens.',
    specs: [
      ['Sensor', 'OmniVision OV50H, 1/1.3", 1.2 µm (2.4 µm binned)'],
      ['Lens', '24 mm eq., f/1.7, 8P (7 plastic + 1 glass hybrid)'],
      ['Stabilisation', 'Sensor-shift OIS (IBIS-style), ±3°'],
      ['AF', 'All-pixel PDAF + dToF assist'],
      ['Coatings', 'ALD nano anti-reflective on all surfaces, IR-cut blue glass'],
      ['Video', '4K120, 8K30, 10-bit Log'],
    ],
    suppliers: ['Sensor: OmniVision OV50H', 'Module: Sunny Optical (8P lens, VCM, sensor-shift OIS)'],
    notes: [
      'Locked (D17): OmniVision OV50H sensor in a Sunny Optical module. Prices are estimates until quotes come back.',
      'Sensor-shift stabilisation chosen for the main camera — the closest phone equivalent to IBIS.',
      'Multi-layer ALD coating cuts flare/ghosting, the #1 complaint on phone night shots.',
    ],
  },
  {
    id: 'camUltra', name: 'Ultrawide 50 MP', cat: 'camera', explode: [0, 0, -26],
    cost: 7.5, mass: 2.5, status: 'selected', label: true,
    summary: '50 MP 1/2.76", 14 mm f/2.0, 120° FoV, autofocus (macro 2.5 cm).',
    specs: [
      ['Sensor', 'Samsung ISOCELL JN5, 1/2.76", 0.64 µm'],
      ['Lens', '14 mm eq., f/2.0, 6P, 120°'],
      ['AF', 'Dual-pixel PDAF, macro to 2.5 cm'],
      ['Stabilisation', 'EIS'],
    ],
    suppliers: ['Samsung JN5', 'Module: Sunny Optical'],
    notes: ['Colour-matched with main sensor in ISP tuning so zoom transitions stay seamless.'],
  },
  {
    id: 'camTele', name: 'Periscope telephoto 50 MP 3.5×', cat: 'camera', explode: [0, 0, -30],
    cost: 16.0, mass: 5.0, status: 'selected', label: true,
    summary: '50 MP 1/1.95" folded periscope, 85 mm f/2.6, OIS, tele-macro.',
    specs: [
      ['Sensor', 'Sony LYT-600, 1/1.95", 0.8 µm'],
      ['Optics', '85 mm eq. (3.5×), f/2.6, prism-folded'],
      ['Stabilisation', 'Prism-shift OIS'],
      ['Range', 'Lossless-crop 7× ("in-sensor zoom"), 30× digital'],
      ['Close focus', '10 cm (tele-macro)'],
    ],
    suppliers: ['Sensor: Sony LYT-600', 'Module: Sunny Optical (prism, 5-element lens, prism-shift OIS)'],
    notes: [
      'Locked (D17): Sony LYT-600 in a Sunny Optical periscope module. The same module maker as the main camera simplifies colour matching across the zoom range.',
      'The prism turns light 90° so the lens stack lies flat along the board — the only way to get >3× optical without a camera bump.',
      'Gives real optical depth-of-field separation for portraits (better than computational blur from the main camera alone).',
    ],
  },
  {
    id: 'camFront', name: 'Front camera 32 MP', cat: 'camera', explode: [0, 0, 18],
    cost: 3.5, mass: 0.6, status: 'selected',
    summary: '32 MP 1/3.14", f/2.2, 4K60, punch-hole.',
    specs: [['Sensor', 'Samsung GD2 class 32 MP'], ['Lens', '22 mm eq., f/2.2, FF'], ['Video', '4K60']],
    suppliers: ['Samsung', 'OmniVision OV32C'],
    notes: [],
  },
  {
    id: 'flash', name: 'Flash + dToF + spectral', cat: 'camera', explode: [0, 0, -40],
    cost: 3.0, mass: 0.4, status: 'selected',
    summary: 'Dual-tone LED flash, direct time-of-flight AF sensor and multispectral colour sensor.',
    specs: [['Flash', 'Dual LED, CCT-matched'], ['dToF', '8×8 zone, 4 m range'], ['Spectral', '11-channel white-balance assist']],
    suppliers: ['ams OSRAM', 'STMicro VL53L9'],
    notes: [],
  },

  // ───────────────────────────── Audio ─────────────────────────────
  {
    id: 'speakerBottom', name: 'Bottom speaker', cat: 'audio', explode: [0, -6, -10],
    cost: 2.3, mass: 3.4, status: 'selected',
    summary: '1115 super-linear driver in a ≈ 3 cc back chamber that fills the bottom-right corner and reaches over the USB board.',
    specs: [['Driver', '11 × 15 mm, 1.0 W RMS'], ['Back volume', '≈ 3 cc (was 1.2 cc) with zeolite beads, which act like ~1.5× more air: deeper bass, louder before distortion'], ['Outlet', '6-hole grille on the flat part of the bottom edge (x = 11–22 mm), centred in the thickness']],
    suppliers: ['AAC Technologies', 'Goertek'],
    notes: ['Bottom channel of the balanced stereo pair (D16); the top speaker and earpiece form the other channel.'],
  },
  {
    id: 'speakerTop', name: 'Top speaker', cat: 'audio', explode: [0, 8, -10],
    cost: 1.5, mass: 1.8, status: 'selected', label: true,
    summary: 'Second boxed speaker in the top-right corner, firing through a grille in the top edge: balanced stereo with the bottom speaker.',
    specs: [
      ['Driver', '9 × 13 mm, 0.9 W RMS'],
      ['Back volume', '≈ 0.7 cc in a 13 × 9.5 × 6.4 mm box, zeolite-filled'],
      ['Outlet', '4-hole grille on the flat part of the top edge (x = 18–24 mm, between the jack and the corner), centred in the thickness; the earpiece slot adds a front-firing tweeter path'],
      ['Tuning', 'Matched to the bottom speaker by DSP (EQ + limiter per channel), Dolby Atmos / Snapdragon spatial audio'],
    ],
    suppliers: ['AAC Technologies', 'Goertek'],
    notes: [
      'Decided (D16): balanced stereo instead of four speakers. Takes the top-right corner of the main board, which was trimmed to make room.',
      'Real stereo in landscape: one speaker at each end, both firing sideways out of the edges rather than one edge and one earpiece slit.',
    ],
  },
  {
    id: 'earpiece', name: 'Earpiece / top speaker', cat: 'audio', explode: [0, 6, 16],
    cost: 1.4, mass: 1.4, status: 'selected',
    summary: 'Receiver for calls; also plays the high frequencies of the top channel.',
    specs: [['Driver', '0.8 W'], ['Opening', 'Slot between glass and band'], ['Back chamber', '≈ 0.25 cc under the front camera, zeolite-filled']],
    suppliers: ['AAC Technologies', 'Goertek'],
    notes: [],
  },
  {
    id: 'jack', name: '3.5 mm headphone jack', cat: 'audio', explode: [0, 14, 0],
    cost: 0.6, mass: 0.8, status: 'selected', label: true,
    summary: 'Sealed TRRS jack (CTIA), mounted on the top edge.',
    specs: [['Type', 'TRRS, CTIA'], ['Position', 'Top edge, 14 mm right of centre, centred in the 10.3 mm thickness'], ['Sealing', 'IP68 rated sealed jack with silicone gasket'], ['Height', '5.0 mm (fits easily in the 10.3 mm body)']],
    suppliers: ['Foxconn Interconnect', 'Hosiden'],
    notes: ['Top edge placement keeps it away from the USB-C/speaker cluster and leaves room for the battery.'],
  },
  {
    id: 'mics', name: 'Microphones ×3', cat: 'audio', explode: [0, 0, 0],
    cost: 1.5, mass: 0.2, status: 'selected',
    summary: 'MEMS mics: bottom (voice), top (noise), rear (video/zoom audio).',
    specs: [['Type', 'MEMS, 70 dB SNR'], ['Features', 'Beamforming, wind-noise reduction']],
    suppliers: ['Knowles', 'Goertek'],
    notes: [],
  },

  // ───────────────────────────── Ports & buttons ─────────────────────────────
  {
    id: 'usbc', name: 'USB-C port', cat: 'io', explode: [0, -16, 0],
    cost: 1.2, mass: 1.0, status: 'selected', label: true,
    summary: 'USB-C 3.2 Gen 1 (5 Gbps) with DisplayPort alt-mode, 65 W PD 3.1 PPS.',
    specs: [['Position', 'Bottom edge, centred in width and thickness'], ['Data', 'USB 3.2 Gen 1, 5 Gbps'], ['Video', 'DisplayPort 1.4 alt-mode (desktop mode)'], ['Power', 'USB PD 3.1 PPS, 65 W in, 5 W out']],
    suppliers: ['Foxconn Interconnect', 'Luxshare'],
    notes: ['Standard PPS means any good USB-C charger reaches full speed — no proprietary brick required.'],
  },
  {
    id: 'subBoard', name: 'USB sub-board', cat: 'io', explode: [0, -10, -6],
    cost: 2.3, mass: 1.4, status: 'selected',
    summary: 'PCB carrying USB-C, the two speaker smart amps, USB-PD/ESD and the bottom mic; linked by flex to the main board.',
    specs: [['Type', '6 L HDI, 25 × 19 mm'], ['Carries', 'USB-C, 2 × smart amp (one per speaker, for balanced stereo), USB-PD / ESD, bottom mic'], ['Repair', 'Replaceable separately (port wear)']],
    suppliers: ['Zhen Ding'],
    notes: ['USB port is the most-worn part: keeping it on its own board makes it a cheap repair.'],
  },
  {
    id: 'simTray', name: 'nano-SIM tray', cat: 'io', explode: [26, 0, 0],
    cost: 0.5, mass: 0.6, status: 'selected',
    summary: 'Single nano-SIM tray (plus eSIM).',
    specs: [['Slot', '1 × nano-SIM'], ['Seal', 'Silicone gasket'], ['Position', 'Right edge (seen from the screen), 14 mm above the power button; tray and eject hole centred in the thickness']],
    suppliers: ['Amphenol'],
    notes: ['Decided (D9): keep the tray alongside eSIM for travellers and all markets.'],
  },
  {
    id: 'mainFlex', name: 'Main flex (board ↔ sub-board)', cat: 'io', explode: [6, 0, -8],
    cost: 1.2, mass: 0.4, status: 'selected',
    summary: 'Polyimide flex carrying USB 3, power and audio lines along the battery side.',
    specs: [['Layers', '4 L, impedance-controlled'], ['Path', 'Over the battery, in its swelling gap, folding down at both ends']],
    suppliers: ['Career Tech', 'Zhen Ding'],
    notes: [],
  },
  {
    id: 'btnPower', name: 'Power button', cat: 'io', explode: [12, 0, 0],
    cost: 0.4, mass: 0.5, status: 'selected', label: true,
    summary: 'Right side, anodised aluminium, 14 mm.',
    specs: [['Position', 'Right side, center at y = +25 mm'], ['Travel', '0.25 mm, 2.5 N']],
    suppliers: ['Machined with band finishing line'],
    notes: [],
  },
  {
    id: 'btnVolUp', name: 'Volume +', cat: 'io', explode: [-12, 0, 0],
    cost: 0.3, mass: 0.3, status: 'selected',
    summary: 'Left side, separate rocker key.',
    specs: [['Position', 'Left side, y = +30 mm'], ['Travel', '0.25 mm']],
    suppliers: [], notes: [],
  },
  {
    id: 'btnVolDown', name: 'Volume −', cat: 'io', explode: [-12, 0, 0],
    cost: 0.3, mass: 0.3, status: 'selected',
    summary: 'Left side, separate rocker key.',
    specs: [['Position', 'Left side, y = +16 mm'], ['Travel', '0.25 mm']],
    suppliers: [], notes: [],
  },
  {
    id: 'btnAction', name: 'Action key (mappable)', cat: 'io', explode: [-12, 0, 0],
    cost: 0.8, mass: 0.3, status: 'selected', label: true,
    summary: 'Two-stage programmable key (half-press + full press): camera, flashlight, silent mode, shortcuts, apps; long-press & double-press.',
    specs: [
      ['Position', 'Left side, above volume'],
      ['Gestures', 'Press, double-press, long-press'],
      ['Stages', 'Two-stage: half-press (focus/lock) + full press (decided D8)'],
      ['Texture', 'Knurled to find by touch'],
    ],
    suppliers: [],
    notes: ['Mappings defined in a system settings page; per-app profiles (e.g. shutter in camera, push-to-talk in radio apps).'],
  },
  {
    id: 'keyFlex', name: 'Side-key flex', cat: 'io', explode: [-6, 0, 0],
    cost: 0.6, mass: 0.2, status: 'selected',
    summary: 'Flex with dome switches behind the left-side keys.',
    specs: [['Switches', '4 × metal dome (2 for the two-stage Action key, 1 each for Vol +/−)']],
    suppliers: [], notes: [],
  },
  {
    id: 'haptics', name: 'X-axis haptic motor', cat: 'io', explode: [0, -6, -10],
    cost: 2.8, mass: 4.0, status: 'selected',
    summary: 'Large wide-band X-axis linear motor filling the bottom-left corner.',
    specs: [['Size', '15.2 × 14 × 6.5 mm (was 13 × 9.5 × 3.8 mm)'], ['Type', 'X-axis LRA, 1.2 G, tungsten moving mass on leaf springs']],
    suppliers: ['AAC Technologies', 'Luxshare'],
    notes: ['Good haptics make the whole UI feel premium for very little BOM.'],
  },

  // ───────────────────────────── Sensors ─────────────────────────────
  {
    id: 'proxAls', name: 'Proximity + ambient light', cat: 'sensors', explode: [0, 0, 18],
    cost: 1.0, mass: 0.1, status: 'selected',
    summary: 'Under-display proximity + ALS (plus 6-axis IMU, barometer, magnetometer on board).',
    specs: [['Prox/ALS', 'Under-OLED, beside punch-hole'], ['IMU', '6-axis, low-power always-on'], ['Others', 'Barometer, magnetometer, hall sensor']],
    suppliers: ['ams OSRAM', 'Bosch (IMU)', 'STMicro'],
    notes: [],
  },
];

export const partById = Object.fromEntries(PARTS.map((p) => [p.id, p]));

// Effective explode vector including mount chain.
export function explodeVector(id) {
  const out = [0, 0, 0];
  let p = partById[id];
  const seen = new Set();
  while (p && !seen.has(p.id)) {
    seen.add(p.id);
    out[0] += p.explode[0]; out[1] += p.explode[1]; out[2] += p.explode[2];
    p = p.mount ? partById[p.mount] : null;
  }
  return out;
}
