"""Soundtrack for the launch film: synthesised from scratch, 120 BPM, locked to the cut.

    python studio/score.py out.wav

Times are film frames at 24 fps (one beat = 12 frames, one bar = 48).
"""
import sys
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR, FPS, LEN = 48000, 24, 1392
N = int(SR * (LEN / FPS + 0.0))
rng = np.random.default_rng(11)
at = lambda f: int(f / FPS * SR)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR


def filt(x, f, kind='low', order=2):
    return sosfilt(butter(order, np.clip(np.asarray(f, float), 15, 22000), kind, fs=SR, output='sos'), x)


def sweep(x, f0, f1, kind='low', curve=1.0, block=1200):
    """Time-varying filter: crossfaded blocks are avoided by carrying the filter state."""
    y, zi = np.zeros_like(x), None
    for i in range(0, len(x), block):
        u = (i / len(x)) ** curve
        sos = butter(2, min(20000, f0 * (f1 / f0) ** u), kind, fs=SR, output='sos')
        if zi is None:
            zi = np.zeros((sos.shape[0], 2))
        y[i:i + block], zi = sosfilt(sos, x[i:i + block], zi=zi)
    return y


class Bus:
    def __init__(self):
        self.x = np.zeros((N + SR * 8, 2))

    def add(self, s, f, g=1.0, pan=0.0):
        i = at(f)
        if i < 0:
            s, i = s[-i:], 0
        if s.ndim == 1:
            a = (pan + 1) * np.pi / 4
            s = np.stack([s * np.cos(a), s * np.sin(a)], 1) * 1.2
        s = s[:len(self.x) - i]
        self.x[i:i + len(s)] += s * g


drums, bass, music, fx, send = Bus(), Bus(), Bus(), Bus(), Bus()


def both(bus, s, f, g=1.0, pan=0.0, wet=0.3):
    bus.add(s, f, g, pan)
    send.add(s, f, g * wet, pan)


# ── Voices ───────────────────────────────────────────────────────────────
def kick(d=0.42):
    t = T(d)
    return np.tanh(1.7 * np.sin(2 * np.pi * (46 * t + 9.5 * (1 - np.exp(-t * 34)))) * np.exp(-t * 7.5)) + 0.25 * rng.standard_normal(len(t)) * np.exp(-t * 500)


def clap():
    t = T(0.30)
    e = sum(np.exp(-np.maximum(t - o, 0) * 90) * (t >= o) for o in (0, 0.011, 0.023)) * 0.4 + np.exp(-t * 17) * 0.5
    return filt(rng.standard_normal(len(t)) * e, [900, 7500], 'band')


def hat(d=0.05):
    t = T(d * 4)
    return filt(rng.standard_normal(len(t)), 7800, 'high') * np.exp(-t / d * 1.5)


def saw(f, d, voices=5, spread=0.010, seed=0):
    t, r = T(d), np.random.default_rng(seed)
    out = np.zeros((len(t), 2))
    for i in range(voices):
        det = 1 + spread * (i / max(1, voices - 1) - 0.5)
        ph = (f * det * t + r.random()) % 1
        dt = f * det / SR  # polyBLEP keeps the top end clean
        s = 2 * ph - 1
        a = ph < dt; s[a] -= 2 * (ph[a] / dt) - (ph[a] / dt) ** 2 - 1
        b = ph > 1 - dt; q = (ph[b] - 1) / dt; s[b] -= q * q + 2 * q + 1
        p = 0.5 + 0.42 * (i / max(1, voices - 1) * 2 - 1)
        out += np.stack([s * np.sqrt(1 - p), s * np.sqrt(p)], 1)
    return out / voices


def env(n, a, r):
    e = np.ones(n); a, r = min(n, int(a * SR)), min(n, int(r * SR))
    e[:a] *= np.linspace(0, 1, a) ** 1.5
    e[n - r:] *= np.linspace(1, 0, r) ** 1.5
    return e[:, None]


def pad(notes, frames, f0=500, f1=500, a=0.5, r=0.5):
    d = frames / FPS + r
    x = sum(saw(hz(n), d, 5, 0.012, n) for n in notes) / len(notes)
    return np.stack([sweep(x[:, c], f0, f1) for c in (0, 1)], 1) * env(len(x), a, r)


def pluck(n, d=0.5, bright=3200):
    t = T(d)
    x = sum(np.sin(2 * np.pi * hz(n) * k * t + k) / k ** 1.3 * np.exp(-t * (5 + 3.2 * k)) for k in range(1, 9))
    return filt(x, bright) * np.minimum(1, t * 900)


def bell(n, d=1.6):
    t = T(d)
    return sum(a * np.sin(2 * np.pi * hz(n) * k * t) * np.exp(-t * q) for k, a, q in ((1, 1, 3), (2.0, 0.5, 5), (3.01, 0.22, 8), (5.4, 0.10, 14))) * np.minimum(1, t * 500)


def impact(d=3.2, low=38):
    t = T(d)
    x = np.sin(2 * np.pi * (low * t + 6 * (1 - np.exp(-t * 16)))) * np.exp(-t * 1.9)
    n = sweep(rng.standard_normal(len(t)), 5200, 160) * np.exp(-t * 3.4)
    return np.tanh(1.8 * x + 0.9 * n)


def riser(frames, top=9000):
    t = T(frames / FPS); u = t / t[-1]
    n = sweep(rng.standard_normal(len(t)), 220, top, 'low', 1.3)
    s = np.sin(2 * np.pi * np.cumsum(110 * 2 ** (3 * u ** 1.6)) / SR)
    return filt(n * 0.9 + s * 0.25, 180, 'high') * u ** 2.4


def whoosh(d=0.6, f=1800, peak=0.55):
    t = T(d); u = t / d
    e = np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.6)
    return filt(rng.standard_normal(len(t)), [f * 0.35, f * 1.9], 'band') * e


def click(f=2400, d=0.03):
    t = T(d)
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 220) + 0.35 * rng.standard_normal(len(t)) * np.exp(-t * 900)


def tone(n, d=0.16):
    t = T(d)
    return np.sin(2 * np.pi * hz(n) * t) * np.minimum(1, t * 300) * np.exp(-t * 20)


# ── Harmony: D minor, a chord a bar ──────────────────────────────────────
Dm, Bb, F, C, Gm = (50, 57, 62, 65, 69), (46, 58, 62, 65, 70), (41, 57, 60, 65, 69), (48, 55, 60, 64, 67), (43, 58, 62, 67, 70)
ROOT = {Dm: 38, Bb: 34, F: 41, C: 36, Gm: 31}
LOOP = [Dm, Bb, F, C]
chord = lambda bar: LOOP[(bar - 3) % 4]


def groove(a, b, hats=True, claps=True, g=1.0, half=False):
    for f in range(a, b, 12):
        k = (f - a) // 12
        if not half or k % 4 in (0,):
            drums.add(kick(), f, 0.95 * g); KICKS.append(f)
        if claps and k % 2 == 1:
            both(drums, clap(), f, 0.42 * g, 0, 0.35)
        if hats:
            for i in range(4):
                drums.add(hat(0.07 if i == 2 else 0.028), f + 3 * i, (0.05, 0.035, 0.11, 0.035)[i] * g * 1.4, 0.25 * (-1) ** i)


def bassline(a, b, g=1.0):
    for f in range(a, b, 6):
        r = ROOT[chord(f // 48)]
        k = ((f - a) // 6) % 8
        if k in (0, 4):
            continue  # the kick has these
        x = saw(hz(r), 0.26, 3, 0.006, k).mean(1) * 0.7 + np.sin(2 * np.pi * hz(r) * T(0.26))
        x = filt(x, 420 if k != 7 else 900) * np.exp(-T(0.26) * 5) * np.minimum(1, T(0.26) * 400)
        bass.add(np.tanh(1.5 * x), f, 0.52 * g)


def arp(a, b, g=1.0, bright=2600, step=3):
    seq = (0, 2, 3, 4, 3, 2, 4, 1)
    for i, f in enumerate(range(a, b, step)):
        n = chord(f // 48)[seq[i % 8]] + (12 if i % 16 > 7 else 0)
        both(music, pluck(n + 12, 0.42, bright), f, 0.16 * g, 0.55 * np.sin(i * 1.7), 0.55)


def pads(a, b, f0=700, f1=700, g=1.0):
    for f in range(a, b, 48):
        e = min(b, f + 48)
        u, v = (f - a) / (b - a), (e - a) / (b - a)
        x = pad(chord(f // 48), e - f, f0 * (f1 / f0) ** u, f0 * (f1 / f0) ** v, 0.05, 0.25)
        both(music, x, f, 0.40 * g, 0, 0.35)


KICKS = []

# 0–6 s: darkness, a light running up the metal, the edge-on profile
t = T(6.3)
drone = sum(np.sin(2 * np.pi * hz(n) * t + 0.6 * np.sin(2 * np.pi * 0.11 * k * t)) / k for k, n in enumerate((26, 38, 45), 1))
both(music, drone * np.minimum(1, t / 3) * np.clip((6.05 - t) / 0.12, 0, 1), 0, 0.16, 0, 0.5)
both(music, pad((50, 57, 64), 140, 120, 1500, 3.0, 0.1), 0, 0.42, 0, 0.7)
for f, n in ((0, 74), (24, 77), (48, 76), (72, 81), (96, 74), (108, 77), (120, 76), (132, 81)):
    both(music, bell(n, 2.2), f, 0.085, 0.3 * (-1) ** (f // 24), 1.2)
for f in (0, 48, 96):
    both(fx, impact(2.6, 34), f, 0.26, 0, 0.5)
for f in range(96, 144, 6):
    drums.add(hat(0.02), f, 0.03 + 0.0016 * (f - 96), 0.3)
both(fx, riser(72), 72, 0.34, 0, 0.3)
both(fx, whoosh(1.2, 900, 0.8), 122, 0.30, 0, 0.3)

# 6–21 s: the drop, finishes, cameras, x-ray, teardown
both(fx, impact(4, 36), 144, 0.95, 0, 0.45)
groove(144, 360); bassline(144, 360); pads(144, 264, 900, 2400); arp(144, 360, 1.0)
pads(264, 360, 1500, 900, 0.8)
for f in (216, 232, 248):
    both(fx, whoosh(0.34, 2600, 0.7), f - 6, 0.30, 0, 0.3)
    both(fx, impact(0.8, 52), f, 0.42, 0, 0.3)
for f in (264, 312):
    both(fx, whoosh(0.5, 1500, 0.7), f - 8, 0.34, 0, 0.3); both(fx, impact(1.4, 44), f, 0.40, 0, 0.3)
groove(360, 408, hats=False, claps=False, half=True); pads(360, 408, 300, 2600, 1.0); arp(360, 408, 0.8, 1400)
both(fx, whoosh(1.0, 700, 0.6), 368, 0.36, 0, 0.4)
both(fx, riser(36, 7000), 372, 0.26, 0, 0.3)
both(fx, impact(3, 36), 408, 0.8, 0, 0.45)
groove(408, 504); bassline(408, 504); pads(408, 504, 1000, 3000, 1.0); arp(408, 504, 1.1, 3400)
for i in range(16):
    both(fx, click(1500 + 160 * i, 0.03), 416 + 3 * i, 0.16, 0.7 * np.sin(i * 2.1), 0.5)

# 21–30 s: board, chip, heat, battery
both(fx, impact(2, 40), 504, 0.6, 0, 0.4)
groove(504, 720); bassline(504, 720); pads(504, 576, 700, 1300, 0.7); arp(504, 720, 0.9, 3000)
both(fx, whoosh(0.9, 1100, 0.6), 540, 0.26, 0.2, 0.4)
both(fx, riser(24, 8000), 552, 0.24, 0, 0.3)
both(fx, impact(2.4, 38), 576, 0.7, 0, 0.45)
for i in range(12):
    both(fx, tone(74 + (0, 3, 7, 10, 12, 15, 7, 12, 15, 19, 22, 24)[i], 0.14), 580 + 2 * i, 0.10, 0.6 * (-1) ** i, 0.8)
pads(576, 720, 1300, 2600, 0.9)
both(fx, whoosh(1.7, 420, 0.55), 624, 0.42, 0, 0.5)
both(fx, impact(1.6, 42), 672, 0.5, 0, 0.35)
both(fx, whoosh(0.7, 1300, 0.7), 686, 0.26, -0.3, 0.3)

# 30–38 s: tOS, a quieter room so the interface can be heard
both(fx, impact(2.6, 36), 720, 0.5, 0, 0.6)
pads(720, 912, 520, 1100, 0.9); arp(720, 912, 0.75, 1700, 6)
groove(768, 912, hats=True, claps=False, g=0.42, half=True)
for f in range(732, 912, 24):
    both(drums, click(900, 0.02), f, 0.10, 0.2, 0.6)
for f in range(730, 756, 2):  # typing
    fx.add(click(1900 + 300 * rng.random(), 0.016), f, 0.075, 0.2)
for f, ns in ((760, (81,)), (772, (81,)), (784, (81,)), (806, (74, 81)), (816, (86, 93)), (868, (62, 57))):  # steps, approval, shield
    for i, n in enumerate(ns):
        both(fx, tone(n, 0.22), f + 2 * i, 0.20, 0, 0.7)
for f in (836, 840, 846, 850):
    both(fx, tone(83, 0.10) + tone(87, 0.10), f, 0.07, 0, 0.3)
both(fx, impact(1.6, 44), 868, 0.40, 0, 0.5)
both(fx, whoosh(0.5, 1600, 0.7), 810, 0.18, 0, 0.3)
both(fx, whoosh(0.5, 1600, 0.7), 822, 0.18, 0, 0.3)

# 38–42 s: the jack. The sound goes thin, the plug clicks in, everything opens up.
both(fx, click(700, 0.05) * 1.6 + click(2600, 0.05), 936, 0.60, 0, 0.3)
both(fx, impact(1.8, 40), 936, 0.7, 0, 0.35)
groove(912, 960); bassline(912, 960); pads(912, 960, 1600, 2600); arp(912, 960, 1.1, 3600)
for i, f in enumerate(range(960, 1008, 6)):
    both(fx, impact(0.5, 50 + 2 * i), f, 0.40, 0, 0.25); both(fx, whoosh(0.2, 3000, 0.8), f - 4, 0.18, 0.5 * (-1) ** i, 0.2)
    drums.add(clap(), f, 0.16 + 0.03 * i)
drums.add(kick(), 960, 0.9); drums.add(kick(), 984, 0.9); KICKS += [960, 984]
pads(960, 1008, 900, 5000, 0.9)

# 42–51 s: spec grid, layout, everything flies together
both(fx, impact(3, 36), 1008, 0.85, 0, 0.45)
groove(1008, 1152); bassline(1008, 1152); pads(1008, 1152, 1500, 3000); arp(1008, 1152, 1.1, 3600)
both(fx, whoosh(0.9, 900, 0.4), 1100, 0.40, 0, 0.4); both(fx, impact(1.6, 42), 1104, 0.55, 0, 0.35)
pads(1152, 1224, 380, 5200, 1.1); arp(1152, 1224, 0.9, 4200)
both(fx, impact(2, 34), 1152, 0.6, 0, 0.5)
both(fx, riser(72, 12000), 1146, 0.52, 0, 0.3)
f, k = 1152.0, 0
while f < 1212:  # roll that tightens
    drums.add(clap(), f, 0.10 + 0.0035 * (f - 1152)); f += 6 if f < 1176 else 3 if f < 1200 else 1.5
for i in range(10):
    both(fx, click(1200 + 90 * i, 0.05) + 0.6 * tone(50 + i, 0.05), 1172 + 3.4 * i, 0.26, 0.6 * np.sin(i * 2.4), 0.4)
both(fx, click(500, 0.08) * 2 + click(3000, 0.08), 1212, 0.6, 0, 0.5)

# 51–58 s: the family, the name
both(fx, impact(5, 34), 1224, 1.0, 0, 0.5)
groove(1224, 1296); bassline(1224, 1296); arp(1224, 1296, 1.2, 4200)
LOOP = [Dm, Bb, F, C]
pads(1224, 1296, 2600, 3800, 1.1)
both(fx, impact(5, 32), 1296, 1.0, 0, 0.7)
both(music, pad((38, 50, 57, 62, 69), 72, 2200, 200, 0.01, 1.6), 1296, 0.55, 0, 0.7)
for f, n in ((1296, 86), (1308, 81), (1320, 74), (1344, 69)):
    both(music, bell(n, 3), f, 0.10, 0, 1.4)

# ── Mix ──────────────────────────────────────────────────────────────────
duck = np.ones(len(music.x))
for f in KICKS:
    i, n = at(f), int(0.26 * SR)
    duck[i:i + n] = np.minimum(duck[i:i + n], 0.30 + 0.70 * np.linspace(0, 1, n) ** 1.4)
duck = duck[:, None]

ir_t = T(2.6)
ir = np.stack([filt(filt(rng.standard_normal(len(ir_t)) * np.exp(-ir_t * 2.9), 260, 'high'), 6500) for _ in (0, 1)], 1)
ir /= np.sqrt((ir ** 2).sum(0))
wet = np.stack([fftconvolve(send.x[:, c], ir[:, c])[:len(send.x)] for c in (0, 1)], 1)

low = filt(drums.x[:, 0], 130), filt(drums.x[:, 1], 130)
drums.x -= 0.35 * np.stack(low, 1)  # leave headroom for the music
mix = drums.x * 0.72 + bass.x * (0.5 + 0.5 * duck) * 0.46 + music.x * duck * 1.75 + fx.x * 0.66 + wet * (0.4 + 0.6 * duck) * 0.55
a, b = at(912), at(936)  # small-speaker sound until the plug goes in
thin = np.stack([filt(mix[a:b].mean(1), [420, 2600], 'band', 2)] * 2, 1) * 0.75
fade = np.minimum(1, np.arange(b - a) / 900)[:, None]
mix[a:b] = mix[a:b] * (1 - fade) + thin * fade
mix = mix[:N]
mix = np.stack([filt(mix[:, c], 28, 'high') for c in (0, 1)], 1)
mix = np.tanh(mix * 0.86 / np.percentile(np.abs(mix), 99.7))
mix[-SR:] *= np.linspace(1, 0, SR)[:, None] ** 1.2
mix *= 0.93 / np.abs(mix).max()
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
r = 2 * SR
print('RMS dB per bar:', [round(float(20 * np.log10(np.sqrt((mix[i:i + r] ** 2).mean()) + 1e-9)), 1) for i in range(0, N, r)])
