# Kestrel — design rationale (concept rev A)

## Brief

| Requirement | Kestrel answer |
|---|---|
| Snapdragon 8 Elite or equivalent, best perf / battery / price | Snapdragon 8 Elite (SM8750). One generation old at launch → ~25% cheaper than 8 Elite Gen 5, excellent sustained efficiency |
| 12–16 GB RAM, "unified" and efficient | 12 / 16 GB LPDDR5X-10667 stacked on the SoC (one shared pool for CPU/GPU/NPU/ISP) + software memory plan below |
| 256–512 GB fast storage | UFS 4.1, 256 / 512 GB |
| OLED, high definition, ≤ ~6" | 6.1" LTPO AMOLED 2640 × 1216 (476 ppi), 1–120 Hz |
| Aluminium/titanium frame, iPhone X-like form | 7000-series aluminium band with rounded sides; titanium kept as upgrade path |
| ≥ 3 lenses, ≥ 40 MP each, coated optics, OIS/IBIS | 50 MP main 1/1.3" (sensor-shift OIS) · 50 MP ultrawide · 50 MP 3.5× periscope (OIS). ALD multi-layer AR coatings, sapphire covers |
| 3.5 mm jack | Sealed TRRS jack on the top edge + dedicated Cirrus Logic DAC |
| USB-C fast charging | 65 W USB PD 3.1 PPS (standard chargers), 15 W Qi2 magnetic |
| 4000–5000 mAh+ | 6800 mAh silicon-carbon cell (26.4 Wh) |
| Physical buttons + mappable key | Power (right), Vol +/− and Action key (left) |

## Decided (with the user, 2026-12-18)

* **6.1" display**, body 148.6 × 71.0 mm.
* **Completely flat back, no camera bump: 10.3 mm thick.** Cameras unchanged; the extra depth grows the battery to 6800 mAh.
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

* **Back: nano-textured aluminium** with a round Ø47 mm frosted-glass window over the Qi2 coil (also passes NFC)
  and two colour-matched polymer antenna lines. The alignment magnets work through the aluminium.

Still open: **O7 — product name** ("Kestrel" is a placeholder).
The full log lives in `src/data/phone.js` → `DECISIONS` and in the app's *Decisions* tab.

## Internal layout (Z stack, back → front)

| z (mm) | Layer |
|---|---|
| −6.0 … −5.35 | Nano-textured aluminium back plate, flush camera inlay (sapphire covers), Ø47 mm frosted glass Qi2/NFC window |
| −5.35 … −4.98 | Qi2 coil, ferrite, magnet ring |
| −4.55 … +1.85 | Battery, 6.4 mm (lower 2/3 of the phone) **or** stacked main board + cameras (top third) |
| +1.55 … +2.0 | Vapour chamber (over SoC) / graphite sheet |
| +2.0 … +2.6 | Aluminium midframe |
| +2.6 … +3.55 | LTPO AMOLED panel stack |
| +3.6 … +4.3 | Cover glass (Victus 2) |

The main board is a **sandwich** (lower board + interposer ring + upper board) shaped as an L around the
camera cluster. This saves ≈ 35% board area, which is what buys the 6800 mAh battery in a 6.1" body.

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
* **Mass estimate:** ≈ 207 g (parts incl. 87.5 g battery). Target ≤ 209 g; trimming the battery saves ≈ 2.5 g per 200 mAh.
* **Battery life estimate:** 11–13 h screen-on mixed use; ~2 days typical.

All cost/mass figures are planning estimates, not supplier quotes.

## Next steps

1. Choose the product name and colourways (O7).
2. Thermal simulation of the vapour chamber for the sustained-performance target.
3. Antenna simulation with the 4-segment frame layout.
4. Drop-test FEA of the band + midframe; validate torsional stiffness target.
5. Request supplier quotes to replace estimates.
