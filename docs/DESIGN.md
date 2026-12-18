# Talo — design rationale (concept rev A)

## Brief

| Requirement | Talo answer |
|---|---|
| Snapdragon 8 Elite or equivalent, best perf / battery / price | Snapdragon 8 Elite (SM8750). One generation old at launch → ~25% cheaper than 8 Elite Gen 5, excellent sustained efficiency |
| 12–16 GB RAM, "unified" and efficient | 12 / 16 GB LPDDR5X-10667 stacked on the SoC (one shared pool for CPU/GPU/NPU/ISP) + software memory plan below |
| 256–512 GB fast storage | UFS 4.1, 256 / 512 GB |
| OLED, high definition, ≤ ~6" | 6.1" LTPO AMOLED 2640 × 1216 (476 ppi), 1–120 Hz |
| Aluminium/titanium frame, iPhone X-like form | 7000-series aluminium band with rounded sides; titanium kept as upgrade path |
| ≥ 3 lenses, ≥ 40 MP each, coated optics, OIS/IBIS | 50 MP main 1/1.3" (sensor-shift OIS) · 50 MP ultrawide · 50 MP 3.5× periscope (OIS). ALD multi-layer AR coatings, sapphire covers |
| 3.5 mm jack | Sealed TRRS jack on the top edge + dedicated Cirrus Logic DAC |
| USB-C fast charging | 65 W USB PD 3.1 PPS (standard chargers), 15 W Qi2 magnetic |
| 4000–5000 mAh+ | 6000 mAh silicon-carbon cell (23.3 Wh) |
| Physical buttons + mappable key | Power (right), Vol +/− and Action key (left) |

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
| −5.35 … −4.98 | Qi2 coil, ferrite, magnet ring |
| −4.7 … +1.45 | Battery 71.3 × 62 × 6.15 mm (lower 2/3 of the phone) **or** stacked main board + cameras (top third) |
| +1.55 … +2.0 | L-shaped vapour chamber (over SoC) / graphite sheet over the battery |
| +2.0 … +2.6 | Magnesium (AZ91D) midframe plate, bonded to the aluminium band |
| +2.6 … +3.55 | LTPO AMOLED panel stack |
| +3.6 … +4.3 | Cover glass (Victus 2) |

The main board is a **sandwich** (lower board + interposer ring + upper board) shaped as an L around the
camera cluster. This saves ≈ 35% board area, which is what buys the 6000 mAh battery in a 6.1" body.

## Memory strategy ("unified memory")

The hardware is already unified: the SoC's CPU, GPU, NPU and ISP all address the same LPDDR5X pool
(package-on-package on the SoC, like Apple silicon). Real gains now come from software:

1. **Zero-copy media pipeline** — camera ISP → NPU → GPU → display share DMA-BUF heaps; no duplicate frame buffers.
2. **Compressed RAM** — zram with zstd, tuned MGLRU reclaim; typical 2–2.5× compression of cold pages.
3. **Smart app lifecycle** — launch prediction/prefetch, strict background-cache policy; target ≥ 30 warm apps on 12 GB.
4. **No "virtual RAM" swap-to-flash** — it wears UFS and rarely helps.

## Budget snapshot

* **BOM estimate:** ≈ $450 (12/256 SKU, see app BOM tab). With assembly, royalties, packaging and logistics ≈ $485 landed.
  At ~1.65× landed cost → $799 retail is viable with thin-but-healthy margins.
* **Mass estimate:** ≈ 199 g (parts incl. 77 g battery). Target < 200 g (D14).
* **Battery life estimate:** 10–12 h screen-on mixed use; ~1.75 days typical.

All cost/mass figures are planning estimates, not supplier quotes.

## Next steps

1. Formal trademark clearance for "Talo" (class 9), domains and social handles.
2. Thermal simulation of the vapour chamber for the sustained-performance target.
3. Antenna simulation with the 4-segment frame layout.
4. Drop-test FEA of the band + midframe; validate torsional stiffness target.
5. Request supplier quotes to replace estimates.
