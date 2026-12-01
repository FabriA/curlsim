// Genera i moduli dei suoni in src/lab/sounds/ dai WAV in assets/audio: i suoni viaggiano nel
// codice, così funzionano anche nella pagina singola del laboratorio, e si caricano solo quando servono.
import { readFileSync, writeFileSync } from "node:fs";
const sounds = [
  { wav: "slide-loop-2mps-16k.wav", out: "slide.ts", name: "SLIDE_WAV_BASE64", doc: "Scivolamento della pietra: loop WAV mono 16 kHz, riferimento 2 m/s" },
];
const b64 = (f) => readFileSync(new URL(`../../assets/audio/${f}`, import.meta.url)).toString("base64");
for (const s of sounds) {
  const out = new URL(`../../src/lab/sounds/${s.out}`, import.meta.url);
  writeFileSync(
    out,
    "// File generato da tools/audio/embed.mjs: non modificare a mano.\n" +
      `/** ${s.doc} (assets/audio/LEGGIMI.md). */\n` +
      `export const ${s.name} =\n  "${b64(s.wav)}";\n`,
  );
  console.log(`scritto ${out.pathname}`);
}
// Urti tra pietre: registrazioni reali ripulite dal fondo, WAV mono 48 kHz.
const collisions = [
  ["COLLISION_WEAK", "collision-weak.wav", "urto debole"],
  ["COLLISION_MEDIUM_1", "collision-medium-1.wav", "urto medio, primo colpo dell'urto doppio"],
  ["COLLISION_MEDIUM_2", "collision-medium-2.wav", "urto medio, secondo colpo dell'urto doppio"],
  ["COLLISION_STRONG", "collision-strong.wav", "urto forte"],
];
writeFileSync(
  new URL("../../src/lab/sounds/collision.ts", import.meta.url),
  "// File generato da tools/audio/embed.mjs: non modificare a mano.\n" +
    "// Urti tra due pietre registrati e ripuliti dal rumore di fondo (assets/audio/LEGGIMI.md): WAV mono 48 kHz.\n" +
    collisions.map(([n, f, d]) => `/** ${d[0].toUpperCase()}${d.slice(1)}. */\nexport const ${n} =\n  "${b64(f)}";\n`).join(""),
);
console.log("scritto src/lab/sounds/collision.ts");
