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
import json, os, re, sys, unicodedata
from pathlib import Path
import numpy as np, soundfile as sf, torch

HERE = Path(__file__).resolve().parent
REF = HERE.parent / "voz" / "referencia.wav"     # 11 s do começo da gravação de 09/12 ("Sabe quando você precisa…"), o trecho mais animado
GAP_FRASE, GAP_CENA, PAUSA_DRAMA = .2, 1.2, .48   # 4º ajuste (09/12): "pausa muito grande depois de nutrólogo" → .38 virou .2   # 3º ajuste (09/12): pausa clara ENTRE frases, quase nada na vírgula   # PAUSA_DRAMA: onde o texto tem "..." (pausa antes da palavra de impacto)
# 09/12 (2º ajuste do Felipe: "sem sentimento, palavras ditas rápido sem convicção, monótono"):
# energia por frase (! = mais forte), pausa dramática no "...", e as palavras de "forca" da cena saem mais altas e com o tom subindo.
ENERGIA, ENERGIA_EXCLAMA, ENERGIA_PERGUNTA, CFG, TEMP = 1.0, 1.4, 1.15, .3, .85
VELOCIDADE = 1.12   # acelera a narração pronta sem mudar o tom (ffmpeg atempo)
FORCA_DB = 3.5   # palavra de impacto: +3,5 dB (sem mexer no tom: o pitch shift deixava a voz metálica/robótica)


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
    a, b = max(0, idx[0] - int(.06 * sr)), min(len(x), idx[-1] + int(.07 * sr)); return x[a:b]


def vivacidade(x, sr):
    """Quanto o tom varia (semitons) + quanto o volume varia: fala animada tem os dois altos."""
    import librosa
    y = librosa.resample(x, orig_sr=sr, target_sr=16000)
    f0, v, _ = librosa.pyin(y, fmin=70, fmax=350, sr=16000, frame_length=1024); f = f0[v & ~np.isnan(f0)]
    if len(f) < 5: return 0.0
    st = np.std(12 * np.log2(f / np.median(f))); db = 20 * np.log10(librosa.feature.rms(y=y)[0] + 1e-6); db = db[db > db.max() - 35]
    return float(st + .3 * np.std(db))


def encurtar_pausas(x, sr, maximo=.16):
    """Respiro/silêncio longo dentro da fala vira no máximo `maximo` s (a voz clonada às vezes trava em pausas de 1–2 s)."""
    h = int(.02 * sr); n = len(x) // h
    if n < 3: return x
    db = 20 * np.log10(np.array([np.sqrt(np.mean(x[i * h:(i + 1) * h] ** 2)) for i in range(n)]) + 1e-9)
    sil = db < db.max() - 30; out, i = [], 0   # -30 dB do pico: pega também respiro e ruído baixo (antes -38 deixava 0,8 s de respiro entre frases)
    while i < n:
        j = i
        while j < n and sil[j] == sil[i]: j += 1
        seg = x[i * h:j * h]
        if sil[i] and (j - i) * h > maximo * sr:
            k = int(maximo * sr / 2); seg = np.concatenate([seg[:k], seg[-k:]])
        out.append(seg); i = j
    return np.concatenate(out + [x[n * h:]])


def alinhar(fala, ts):
    """Casa cada palavra da fala com o tempo que o Whisper ouviu; o que não casar é interpolado entre os vizinhos."""
    import difflib
    ws = [norm(w)[0] if norm(w) else "" for w in fala.split()]; out = [None] * len(ws)
    sm = difflib.SequenceMatcher(a=ws, b=[x[0] for x in ts], autojunk=False)
    for bl in sm.get_matching_blocks():
        for k in range(bl.size): out[bl.a + k] = (ts[bl.b + k][1], ts[bl.b + k][2])
    for i in range(len(out)):
        if out[i] is None:
            a = next((out[j][1] for j in range(i - 1, -1, -1) if out[j]), 0.0)
            j2 = next((j for j in range(i + 1, len(out)) if out[j]), None); b = out[j2][0] if j2 is not None else (ts[-1][2] if ts else a + .3)
            m = (j2 - i + 1) if j2 is not None else 1; d = max(.05, (b - a) / m); out[i] = (a, a + d)
    return out


def acelerar(arq, v):
    import subprocess, imageio_ffmpeg
    tmp = arq.with_suffix(".tmp.wav")
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(arq), "-af", f"atempo={v}", str(tmp)], check=True); tmp.replace(arq)


def acel(x, sr, v):
    """Acelera um pedaço em memória (pra cenas refeitas)."""
    import subprocess, tempfile, imageio_ffmpeg
    d = Path(tempfile.mkdtemp()); sf.write(d / "a.wav", x, sr)
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-i", str(d / "a.wav"), "-af", f"atempo={v}", str(d / "b.wav")], check=True)
    return sf.read(d / "b.wav", dtype="float32")[0]


def frases(texto):
    """Divide em frases; "..." também divide e vira uma pausa dramática. Devolve [(frase, pausa_depois)]."""
    out = []
    for f in re.split(r"(?<=[.!?…])\s+", texto.strip().replace("…", "...")):
        f = f.strip()
        if not f: continue
        drama = f.endswith("..."); f = f[:-3].rstrip(",") + "," if drama else f
        out.append((f, PAUSA_DRAMA if drama else GAP_FRASE))
    return out


def pro_tts(f):
    """Texto que vai pro modelo: vírgula solta e dois-pontos viram fala corrida (o modelo trava em cada vírgula); lista (2+ vírgulas) mantém."""
    if f.count(",") < 2: f = re.sub(r",(?=\s)", "", f)
    return f.replace(":", "")


def _sem_uso():
    out = []
    return out


def enfatizar(x, sr, chunks, alvo):
    """Palavras de impacto mais fortes e com o tom subindo (com transição suave, sem emenda audível)."""
    import librosa
    if not alvo: return x
    alvos = {norm(a)[0] for a in alvo if norm(a)}
    y = x.copy(); f = int(.03 * sr)
    for ch in chunks:
        w = norm(ch["text"]); a, b = ch["timestamp"]
        if not w or a is None or b is None: continue
        if not any(w[0] == t or (len(t) > 4 and w[0].startswith(t[:5])) for t in alvos): continue
        i, j = max(0, int(a * sr) - f), min(len(x), int(b * sr) + f)
        if j - i < 3 * f: continue
        seg = x[i:j] * 10 ** (FORCA_DB / 20)
        env = np.ones(j - i); env[:f] = np.linspace(0, 1, f); env[-f:] = np.linspace(1, 0, f)
        y[i:j] = x[i:j] * (1 - env) + seg * env
    return y


def main():
    src = Path(sys.argv[1]).resolve(); rot = json.loads(src.read_text())
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from transformers import pipeline
    tts = ChatterboxMultilingualTTS.from_pretrained(device="cpu"); sr = tts.sr
    tts.prepare_conditionals(str(REF), exaggeration=ENERGIA)
    asr = pipeline("automatic-speech-recognition", model="openai/whisper-small", device="cpu")
    base = src.with_suffix(""); refazer = {int(a) for a in sys.argv[2:]}
    antigo = None
    if refazer:   # reaproveita as cenas que não vão ser refeitas
        a, _ = sf.read(f"{base}-voz-ia.wav", dtype="float32"); cs = json.loads(Path(f"{base}-cortes.json").read_text())
        pp = Path(f"{base}-palavras.json"); pal_antigo = json.loads(pp.read_text()) if pp.exists() else None
        antigo = [a[int(x * sr): int(y * sr)] for x, y in cs]
    pedacos, cortes, palavras, t = [], [], [], 0.0
    for n, c in enumerate(rot["cenas"], 1):
        cena = []; ts = []; pos = 0.0   # ts: (palavra, ini, fim) dentro da cena, pelo Whisper → legenda no tempo certo
        if antigo is not None and n not in refazer and n <= len(antigo):
            x = antigo[n - 1]; cortes.append([round(t, 3), round(t + len(x) / sr, 3)]); palavras.append(pal_antigo[n - 1] if pal_antigo else [])
            pedacos += [x, np.zeros(int(GAP_CENA * sr), np.float32)]; t += len(x) / sr + GAP_CENA; continue
        for f, pausa in frases(c.get("fala_voz", c["fala"])):   # "fala_voz": mesmo texto com pontuação de narrador ("...", "!", "?") ou grafia pra pronúncia
            en = ENERGIA_EXCLAMA if f.endswith("!") else ENERGIA_PERGUNTA if f.endswith("?") else ENERGIA
            if c.get("energia"): en = max(en, c["energia"])   # cena com "energia" própria (ex.: gancho mais animado)
            melhor = None
            for tentativa in range(6 if c.get("animado") else 3):   # "animado": gera 6 e fica com a mais viva (tom mais variado) que falou certo
                torch.manual_seed(1000 * n + 17 * tentativa + len(f) + int(os.environ.get("SEMENTE", 0)))   # SEMENTE=1 ao refazer uma cena que saiu ruim
                w = tts.generate(pro_tts(f), language_id="pt", exaggeration=en, cfg_weight=c.get("cfg", CFG), temperature=TEMP)
                x = encurtar_pausas(aparar(w.squeeze().cpu().numpy().astype(np.float32), sr), sr)
                r = asr({"raw": x, "sampling_rate": sr}, return_timestamps="word", generate_kwargs={"language": "portuguese"}); ouviu = r["text"]
                e = wer(f, ouviu); print(f"cena {n} · tentativa {tentativa + 1} · erro {e:.2f} · {ouviu.strip()}", flush=True)
                if c.get("animado"):
                    viva = vivacidade(x, sr); nota = e * 10 - viva   # erro pesa muito; entre as certas, ganha a mais viva
                    print(f"   vivacidade {viva:.2f}", flush=True)
                    if melhor is None or nota < melhor[3]: melhor = (e, x, r.get("chunks", []), nota)
                    continue
                if melhor is None or e < melhor[0]: melhor = (e, x, r.get("chunks", []))
                if e <= .08: break
            x = enfatizar(melhor[1], sr, melhor[2], c.get("forca", []))
            ts += [(norm(ch["text"])[0] if norm(ch["text"]) else "", pos + ch["timestamp"][0], pos + (ch["timestamp"][1] or ch["timestamp"][0] + .2))
                   for ch in melhor[2] if ch["timestamp"][0] is not None]
            cena += [x.astype(np.float32), np.zeros(int(pausa * sr), np.float32)]; pos += (len(x) + int(pausa * sr)) / sr
        x = np.concatenate(cena[:-1])
        if refazer and VELOCIDADE != 1: x = acel(x, sr, VELOCIDADE)
        k = VELOCIDADE if refazer else 1   # sem refazer, a aceleração (e a escala dos tempos) acontece no fim
        palavras.append([[round(a / k, 3), round(b / k, 3)] for a, b in alinhar(c["fala"], ts)])
        cortes.append([round(t, 3), round(t + len(x) / sr, 3)])
        pedacos += [x, np.zeros(int(GAP_CENA * sr), np.float32)]; t += len(x) / sr + GAP_CENA
    voz = np.concatenate(pedacos); voz /= np.abs(voz).max() / .9
    out = Path(f"{base}-voz-ia.wav"); sf.write(out, voz, sr)
    if VELOCIDADE != 1 and not refazer:   # (ao refazer cenas, as antigas já estão aceleradas: acelera só as refeitas)
        acelerar(out, VELOCIDADE); cortes = [[round(x / VELOCIDADE, 3), round(y / VELOCIDADE, 3)] for x, y in cortes]
    if VELOCIDADE != 1 and not refazer: palavras = [[[round(a / VELOCIDADE, 3), round(b / VELOCIDADE, 3)] for a, b in p] for p in palavras]
    Path(f"{base}-cortes.json").write_text(json.dumps(cortes))
    Path(f"{base}-palavras.json").write_text(json.dumps(palavras))   # tempo real de cada palavra da "fala" (o gerar.py usa pra legenda)
    print("ok:", f"{base}-voz-ia.wav", f"({t:.1f}s)")


if __name__ == "__main__":
    main()
