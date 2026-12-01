"""Estrae gli urti dalle registrazioni in assets/audio/registrazioni e toglie il rumore di fondo.

Uso: ffmpeg -i <registrazione>.m4a -ac 1 -ar 48000 -c:a pcm_f32le <registrazione>.wav (per ciascuna),
poi python3 tools/audio/clean_collision.py <cartella dei wav> e node tools/audio/embed.mjs.
Sottrazione spettrale (profilo del fondo da un tratto senza urti), filtro passa-alto 120 Hz,
inviluppo che segue il decadimento dell'urto e taglia la coda dove resta solo il fondo."""
import sys, numpy as np
from scipy.io import wavfile
from scipy.signal import stft, istft, butter, sosfiltfilt

def clean(path, t_hint, noise_a, noise_b, out, tail=0.18, tau=0.035):
    sr, x = wavfile.read(path); x = x.astype(np.float64)
    x = sosfiltfilt(butter(4, 120, "highpass", fs=sr, output="sos"), x)
    # attacco: primo campione oltre il 35% del picco vicino al suggerimento
    a, b = int((t_hint - 0.03) * sr), int((t_hint + 0.03) * sr)
    pk = a + int(np.argmax(np.abs(x[a:b]))); thr = 0.35 * abs(x[pk])
    on = pk
    while on > a and abs(x[on - 1]) < thr * 4 and pk - on < int(0.004 * sr): on -= 1
    on = max(a, on - int(0.004 * sr))
    seg = x[on: on + int(tail * sr)]
    noise = x[int(noise_a * sr): int(noise_b * sr)]
    n, h = 256, 64
    _, _, N = stft(noise, sr, nperseg=n, noverlap=n - h); prof = np.mean(np.abs(N) ** 2, axis=1, keepdims=True)
    _, _, X = stft(seg, sr, nperseg=n, noverlap=n - h)
    P = np.abs(X) ** 2
    G = np.maximum(1 - 2.5 * prof / np.maximum(P, 1e-20), 0.03 ** 2) ** 0.5
    # lisciatura del guadagno nel tempo per evitare «musical noise»
    k = np.array([0.25, 0.5, 0.25]); G = np.apply_along_axis(lambda r: np.convolve(r, k, "same"), 1, G)
    _, y = istft(X * G, sr, nperseg=n, noverlap=n - h); y = y[: len(seg)]
    t = np.arange(len(y)) / sr
    hold = 0.012
    env = np.where(t < hold, 1.0, np.exp(-(t - hold) / tau))
    fi = int(0.001 * sr); env[:fi] *= np.linspace(0, 1, fi)
    fo = int(0.02 * sr); env[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
    y = y * env
    y = y / np.max(np.abs(y)) * 10 ** (-1 / 20)
    wavfile.write(out, sr, (y * 32767).astype(np.int16))
    # misura: fondo rimasto rispetto all'urto
    before = seg * env; e_in = np.sqrt(np.mean(seg[: int(0.01*sr)] ** 2)); e_tail_raw = np.sqrt(np.mean(seg[int(0.06*sr):int(0.12*sr)] ** 2))
    e_tail = np.sqrt(np.mean(y[int(0.06*sr):int(0.12*sr)] ** 2)) / np.sqrt(np.mean(y[: int(0.01*sr)] ** 2))
    print(f"{out}: attacco a {on/sr:.3f} s, coda/attacco prima {20*np.log10(e_tail_raw/e_in):.1f} dB, dopo {20*np.log10(e_tail):.1f} dB")

D = sys.argv[1]
OUT = "assets/audio"
# (registrazione, istante dell'urto s, tratto di solo fondo s, uscita)
clean(f"{D}/urto-forte.wav", 1.153, 0.55, 1.10, f"{OUT}/collision-strong.wav")
clean(f"{D}/urto-debole.wav", 2.300, 1.85, 2.24, f"{OUT}/collision-weak.wav")
clean(f"{D}/urto-doppio.wav", 1.910, 1.35, 1.85, f"{OUT}/collision-medium-1.wav", tail=0.125)
clean(f"{D}/urto-doppio.wav", 2.045, 1.35, 1.85, f"{OUT}/collision-medium-2.wav", tail=0.16)
