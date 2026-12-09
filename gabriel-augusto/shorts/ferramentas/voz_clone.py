#!/usr/bin/env python3
"""Narra um roteiro com a VOZ CLONADA do Felipe (Chatterbox Multilingual, licença MIT, roda no processador).

Uso (no ambiente /opt/vozenv, ver voz/LEIA.md):
  /opt/vozenv/bin/python voz_clone.py ../roteiros/vNN-tema.json
  /opt/vozenv/bin/python voz_clone.py ../roteiros/vNN-tema.json 3 8   # refaz só as cenas 3 e 8 (mantém as outras)
Saída:
  ../roteiros/vNN-tema-voz-ia.wav   narração de todas as cenas, separadas por silêncio
  ../roteiros/vNN-tema-cortes.json  [ini, fim] de cada cena (é o formato que o gerar.py já entende)
Depois:
  python3 gerar.py ../roteiros/vNN-tema.json ../roteiros/vNN-tema-voz-ia.wav ../roteiros/vNN-tema-cortes.json

Cada frase é gerada até 3 vezes e conferida por transcrição (Whisper): fica a versão que mais bate com o texto.
"""
import json, re, sys, unicodedata
from pathlib import Path
import numpy as np, soundfile as sf, torch

HERE = Path(__file__).resolve().parent
REF = HERE.parent / "voz" / "referencia.wav"     # 13 s limpos da gravação de 09/12 (voz/referencia-original.m4a)
GAP_FRASE, GAP_CENA = .22, 1.2


def norm(s):
    s = unicodedata.normalize("NFD", s.lower()); s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9 ]", " ", s).split()


def wer(ref, hyp):
    r, h = norm(ref), norm(hyp); d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (r[i - 1] != h[j - 1]))
    return d[len(h)] / max(1, len(r))


def aparar(x, sr):
    """Corta silêncio do começo/fim (deixa 60 ms)."""
    e = np.abs(x) > .02 * np.abs(x).max(); idx = np.where(e)[0]
    if not len(idx): return x
    a, b = max(0, idx[0] - int(.06 * sr)), min(len(x), idx[-1] + int(.12 * sr)); return x[a:b]


def frases(texto):
    return [f.strip() for f in re.split(r"(?<=[.!?])\s+", texto.strip()) if f.strip()]


def main():
    src = Path(sys.argv[1]).resolve(); rot = json.loads(src.read_text())
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from transformers import pipeline
    tts = ChatterboxMultilingualTTS.from_pretrained(device="cpu"); sr = tts.sr
    tts.prepare_conditionals(str(REF), exaggeration=.55)
    asr = pipeline("automatic-speech-recognition", model="openai/whisper-small", device="cpu")
    base = src.with_suffix(""); refazer = {int(a) for a in sys.argv[2:]}
    antigo = None
    if refazer:   # reaproveita as cenas que não vão ser refeitas
        a, _ = sf.read(f"{base}-voz-ia.wav", dtype="float32"); cs = json.loads(Path(f"{base}-cortes.json").read_text())
        antigo = [a[int(x * sr): int(y * sr)] for x, y in cs]
    pedacos, cortes, t = [], [], 0.0
    for n, c in enumerate(rot["cenas"], 1):
        cena = []
        if antigo is not None and n not in refazer and n <= len(antigo):
            x = antigo[n - 1]; cortes.append([round(t, 3), round(t + len(x) / sr, 3)])
            pedacos += [x, np.zeros(int(GAP_CENA * sr), np.float32)]; t += len(x) / sr + GAP_CENA; continue
        for f in frases(c.get("fala_voz", c["fala"])):   # "fala_voz": grafia pra pronúncia, se precisar (ex.: "WhatsApp" -> "uótsap")
            melhor = None
            for tentativa in range(3):
                torch.manual_seed(1000 * n + 17 * tentativa + len(f))
                w = tts.generate(f, language_id="pt", exaggeration=.55, cfg_weight=.45, temperature=.75)
                x = aparar(w.squeeze().cpu().numpy().astype(np.float32), sr)
                ouviu = asr({"raw": x, "sampling_rate": sr}, generate_kwargs={"language": "portuguese"})["text"]
                e = wer(f, ouviu); print(f"cena {n} · tentativa {tentativa + 1} · erro {e:.2f} · {ouviu.strip()}", flush=True)
                if melhor is None or e < melhor[0]: melhor = (e, x)
                if e <= .08: break
            cena += [melhor[1], np.zeros(int(GAP_FRASE * sr), np.float32)]
        x = np.concatenate(cena[:-1]); cortes.append([round(t, 3), round(t + len(x) / sr, 3)])
        pedacos += [x, np.zeros(int(GAP_CENA * sr), np.float32)]; t += len(x) / sr + GAP_CENA
    voz = np.concatenate(pedacos); voz /= np.abs(voz).max() / .9
    sf.write(f"{base}-voz-ia.wav", voz, sr)
    Path(f"{base}-cortes.json").write_text(json.dumps(cortes))
    print("ok:", f"{base}-voz-ia.wav", f"({t:.1f}s)")


if __name__ == "__main__":
    main()
