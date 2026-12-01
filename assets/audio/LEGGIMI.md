# Suoni

- `registrazioni/urto-forte.m4a`, `urto-debole.m4a`, `urto-doppio.m4a` — urti tra pietre registrati dallo sviluppatore
  sul ghiaccio (1 dicembre 2026), con il rumore del palazzetto e voci sullo sfondo.
- `collision-strong.wav`, `collision-weak.wav`, `collision-medium-1.wav`, `collision-medium-2.wav` — gli urti estratti
  dalle registrazioni (i due medi sono i due colpi dell'urto doppio, a 133 ms l'uno dall'altro) e ripuliti con
  `tools/audio/clean_collision.py`: filtro passa-alto a 120 Hz, sottrazione spettrale con il profilo del fondo preso
  da un tratto senza urti appena prima, inviluppo che segue il decadimento dell'urto (12 ms pieni, poi costante di
  tempo 35 ms) e chiude la coda dove resta solo il fondo. Il fondo che rimane è da 23 a 30 dB sotto l'attacco
  (prima della pulizia era da 4 a 10 dB). Mono 48 kHz, da 0,13 a 0,18 s, normalizzati a −1 dBFS; generano
  `src/lab/sounds/collision.ts` con `node tools/audio/embed.mjs`.
  Nel gioco: campione dalla forza dell'urto (debole sotto 0,3, uno dei due medi fino a 0,7, forte sopra), poi volume
  e brillantezza dalla forza (filtro passa-basso da 3,5 kHz per gli urti lenti a 12 kHz per quelli violenti) e
  altezza variata di ±4% a ogni urto. Due urti ravvicinati (una catena di pietre) suonano come due colpi separati.
- `collision-original.wav` — il campione usato fino al 1° dicembre 2026, fornito dallo sviluppatore (6 novembre 2026):
  mono 48 kHz, 0,33 s, energia soprattutto tra 300 e 1000 Hz. Resta come riferimento.

- `slide-loop-2mps-48k.wav` — scivolamento della pietra, loop continuo di 16 s, mono 48 kHz, riferimento 2 m/s.
  Ricostruzione sintetica fornita dallo sviluppatore (6 novembre 2026), in attesa di una registrazione su una pietra reale.
  Corpo principale tra circa 40 e 230 Hz.
- `slide-loop-2mps-48k-smooth.wav` — lo stesso loop senza la pulsazione ritmica (circa 3 e 5,6 Hz) che lo faceva
  sembrare un motore: `python3 tools/audio/smooth.py <originale> <uscita>`.
- `slide-loop-2mps-16k.wav` — il loop senza pulsazione ricampionato a 16 kHz (soxr), da cui si genera `src/lab/sounds/slide.ts`.
  Il ricampionamento è fatto su tre copie consecutive prendendo quella centrale, così il loop resta senza giunture.

Per sostituire il suono:

```
python3 tools/audio/smooth.py nuovo.wav nuovo-smooth.wav
ffmpeg -stream_loop 2 -i nuovo-smooth.wav -af aresample=16000:resampler=soxr -ac 1 -c:a pcm_s16le tri.wav
ffmpeg -i tri.wav -ss <durata> -t <durata> -c:a pcm_s16le assets/audio/slide-loop-2mps-16k.wav
node tools/audio/embed.mjs
```

Nel gioco l'altezza del loop non cambia con la velocità (salendo di tono sembrava un motore che accelera):
con la velocità cambiano il volume e la brillantezza (filtro passa-basso da circa 300 Hz da ferma a 1200 Hz
sopra 2,5 m/s). Ogni pietra ha una piccola differenza d'altezza fissa (±3%), così due pietre non suonano uguali.

La spazzata è sintetizzata (rumore filtrato tra circa 2 e 3 kHz, modulato a 5 Hz): un campione provato il 6 novembre 2026 è stato scartato.
