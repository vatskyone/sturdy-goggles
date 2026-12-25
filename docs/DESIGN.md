# Talo — design rationale (concept rev C)

## Brief

| Requirement | Talo answer |
|---|---|
| Snapdragon 8 Elite or equivalent, best perf / battery / price | Snapdragon 8 Elite (SM8750). One generation old at launch → ~25% cheaper than 8 Elite Gen 5, excellent sustained efficiency |
| 12–16 GB RAM, "unified" and efficient | 12 / 16 GB LPDDR5X-10667 stacked on the SoC (one shared pool for CPU/GPU/NPU/ISP) + software memory plan below |
| 256–512 GB fast storage | UFS 4.1, 256 / 512 GB |
| OLED, high definition, ≤ ~6" | 6.1" LTPO AMOLED 2640 × 1216 (476 ppi), 1–120 Hz |
| Aluminium/titanium frame, iPhone X-like form | 7000-series aluminium band with rounded sides; titanium kept as upgrade path |
| ≥ 3 lenses, ≥ 40 MP each, coated optics, OIS/IBIS | 50 MP main 1/1.3" (sensor-shift OIS) · 50 MP ultrawide · 50 MP 3.5× periscope (OIS). ALD multi-layer AR coatings, sapphire covers |
| 3.5 mm jack | Sealed TRRS jack on the top edge + Cirrus Logic CS43131 DAC/headphone amp (locked, D19) |
| USB-C fast charging | 65 W USB PD 3.1 PPS (standard chargers), 15 W Qi2 magnetic |
| 4000–5000 mAh+ | 6000 mAh silicon-carbon cell (23.3 Wh) |
| Physical buttons + mappable key | Power (right), Vol +/− and Action key (left); pill-shaped keys in machined cut-outs |
| AI framework and OS | tOS on AOSP with an AI system layer; models run on the SoC's Hexagon NPU, no add-on AI chip (D21, D22) |
| Security | OpenTitan discrete root of trust (open-source silicon) + tOS Shield on-device protection (D21) |

## Positioning: AI-engineered, AI-native

Talo is pitched as a phone **engineered with AI**: every part was chosen, placed and checked in a dialogue with AI,
and every trade-off is written down in the decision log. Structural masses are computed from the 3D geometry
(`npm run mass`), not guessed. On the software side, **tOS** puts the assistant, personal memory and **tOS Shield**
(scam call/message screening, link and QR guard, app-behaviour watch) inside the system, anchored in hardware by
the OpenTitan chip. The product page uses "first" claims as positioning for this concept only; they must be
verified before any public use.

## Decided (with the user, 2026-12-18)

* **6.1" display**, body 148.6 × 71.0 mm.
* **Completely flat back, no camera bump: 10.3 mm thick.** Cameras unchanged; the extra depth allows a 6000 mAh battery while staying under 200 g.
* **Wide + Ultrawide + Periscope** camera trio, all 50 MP (no 40 MP sensors exist in the market; 50 MP is the standard).
* **Value-flagship positioning, $799–899.**
* **Web visualizer in this repo** (this project).
* **SoC: Snapdragon 8 Elite (SM8750)** over 8 Elite Gen 5 and Dimensity 9500.
* **SKUs: 12/256 at $799 and 16/512 at $899.**
* **Ultrasonic fingerprint** (Qualcomm 3D Sonic Gen 2).
* **Two-stage, mappable Action key** (half-press focus/lock, full press shutter).
* **nano-SIM tray + eSIM.**
* **Aluminium band at launch**, titanium reserved for a future Pro variant.

* **Colourways: Midnight Blue, Burgundy, Ivory** — band and back in matching colour, matte nano-textured back.

* **Back: nano-textured aluminium** with a full-width flush camera panel and a rounded-rectangle frosted-glass panel over the Qi2 coil (also passes NFC), both 3.5 mm from the edges.
  The glass panel also opens the back to RF, so no antenna lines are needed. The alignment magnets work through the aluminium.
* **Audio (decided, D16):** balanced stereo: bottom 1115 speaker + new top speaker firing out of the top edge, earpiece as a top tweeter, Dolby Atmos
* **SIM:** nano-SIM tray on the right edge above the power button, plus eSIM
* **DAC locked (D19):** Cirrus Logic CS43131 (130 dB, 2 Vrms into 600 Ω, PCM to 32-bit/384 kHz, native DSD); ESS ES9219 as second source.
* **Cameras moved (D20):** the cluster now sits in the top-left corner seen from the back, like most phones. Boards,
  vapour chamber, flexes, top speaker and jack were mirrored around it.
* **No add-on AI chip (D21):** a Hailo-10H-class accelerator was compared and rejected (own memory, power rail and
  cooling for little gain over the Hexagon NPU). The budget goes to an **OpenTitan** root of trust instead; 12 GB base memory kept.
* **Software: tOS (D22)** — "t" for Talo; AOSP-based, runs Android apps, with the AI layer built into the system.
* **Mechanical architecture (D23):** real stadium cut-outs in the band for keys, SIM tray and USB-C; mid-frame screwed
  to the band at 8 tabs; board stack on 6 bosses; steel brackets for the cameras, USB-C and board connectors;
  adhesive rings for the display, back and both glass panels; paste, gel pads and graphite on every hot package.
  21 M1.2 screws, one driver.
* **Back panel corners (D12):** the glass panels keep R7.5 corners, concentric with the R11 body corners at the 3.5 mm gap.
* **Camera suppliers locked (D17):** main camera = OmniVision OV50H sensor in a Sunny Optical module
  (8P lens, sensor-shift OIS); periscope = Sony LYT-600 sensor in a Sunny Optical module (prism-shift OIS).
* **Dense internals (D18):** every empty pocket of the cavity is put to work: a magnesium mid-frame (−2.8 g),
  a 3 cc bottom speaker chamber with acoustic beads, a back chamber for the earpiece, a full-size vibration motor,
  shield cans on both sides of both boards, and NFC on the Qi2 coil. Free cavity volume went from 31.8 to about 23 cm³;
  what is left is the battery swelling gap (~1 mm), the camera bay set by the 7.1 mm main camera, and assembly clearances.

* **Name: Talo** (Finnish for "house"; earlier codename Kestrel). First-pass check found no live electronics mark;
  formal trademark clearance (USPTO / EUIPO / WIPO), domain and social handles still to do.

All design decisions are now closed.
The full log lives in `src/data/phone.js` → `DECISIONS` and in the app's *Decisions* tab.

## Internal layout (Z stack, back → front)

| z (mm) | Layer |
|---|---|
| −6.0 … −5.35 | Nano-textured aluminium back plate, flush full-width camera panel (sapphire covers), 64 × 107.8 mm frosted glass Qi2/NFC panel |
| −5.35 … −5.30 | Adhesive rings: back plate to the band ledge, camera panel, glass panel |
| −5.12 … −4.78 | Qi2 coil, ferrite, magnet ring, NFC loop |
| −4.7 … +1.45 | Battery 71.3 × 62 × 6.15 mm (lower 2/3 of the phone) **or** stacked main board + cameras (top third), steel camera bracket |
| +1.55 … +2.0 | L-shaped vapour chamber (over SoC, on paste and gel pads) + graphite sheet to the mid-frame |
| +2.0 … +2.6 | Magnesium (AZ91D) mid-frame plate, screwed to the band flange at 8 tabs |
| +2.6 … +3.55 | LTPO AMOLED panel stack |
| +3.70 … +3.75 | Display adhesive ring |
| +3.75 … +4.3 | Cover glass (Victus 2, 0.55 mm) |

The main board is a **sandwich** (lower board + interposer ring + upper board) shaped as an L around the
camera cluster. This saves ≈ 35% board area, which is what buys the 6000 mAh battery in a 6.1" body.
The six board screws pass through clearance holes in the interposer into the mid-frame bosses.

## Memory strategy ("unified memory")

The hardware is already unified: the SoC's CPU, GPU, NPU and ISP all address the same LPDDR5X pool
(package-on-package on the SoC, like Apple silicon). Real gains now come from software:

1. **Zero-copy media pipeline** — camera ISP → NPU → GPU → display share DMA-BUF heaps; no duplicate frame buffers.
2. **Compressed RAM** — zram with zstd, tuned MGLRU reclaim; typical 2–2.5× compression of cold pages.
3. **Smart app lifecycle** — launch prediction/prefetch, strict background-cache policy; target ≥ 30 warm apps on 12 GB.
4. **No "virtual RAM" swap-to-flash** — it wears UFS and rarely helps.

## Budget snapshot

* **BOM estimate:** ≈ $465 (12/256 SKU, see app BOM tab). With assembly, royalties, packaging and logistics ≈ $500 landed.
  At ~1.6× landed cost → $799 retail is viable with thin-but-healthy margins.
* **Mass estimate:** ≈ 196 g (parts incl. 77 g battery; structural parts computed from the geometry with `npm run mass`). Target < 200 g (D14).
* **Battery life estimate:** 10–12 h screen-on mixed use; ~1.75 days typical.

All cost/mass figures are planning estimates, not supplier quotes.

## Rev C: realism pass (2026-12-25)

* **Industrial design:** continuous-curvature body corners (superellipse with the same diagonal as R11); every panel, ledge
  and seal is a parallel offset of that curve, so the 3.5 mm gaps are constant. Edges 1.15 × 1.9 mm, chamfered openings.
* **Interior:** two-piece shield cans with vents, dimples and laser codes; BGA packages on underfill; component arrays on a
  placement grid; black solder-mask boards with routed copper; folded flexes and pinned connectors; a wound Qi2 coil with
  plated magnet segments; ridged lens baffles and spherical coated elements; six-lobe screws with threads.
* **Rendering:** the viewer uses an HDR pipeline (ambient occlusion, bloom, grading) and refines at rest to soft shadows and
  a shallow depth of field. The overview uses path-traced images of the same geometry (`studio/`).
* **Checks:** `npm run mass` still computes structural masses from the geometry (≈ 196.4 g in total).

## Next steps

1. Formal trademark clearance for "Talo" and "tOS" (class 9), domains and social handles.
2. Thermal simulation of the vapour chamber for the sustained-performance target.
3. Antenna simulation with the 4-segment frame layout.
4. Drop-test FEA of the band + midframe; validate torsional stiffness target.
5. Request supplier quotes to replace estimates.
