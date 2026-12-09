# Voz clonada do Felipe (desde 09/12)

Gravação original (57 s, 09/12): `referencia-original.m4a` → limpa e normalizada em `referencia-limpa.wav` → trecho de 13 s usado pelo clone: `referencia.wav` (15,1 s a 28,3 s: "E quem aparece primeiro, com site bonito…").

Modelo: Chatterbox Multilingual (Resemble AI, licença MIT, uso comercial liberado), roda no processador. Cada áudio gerado leva uma marca d'água inaudível (Perth) do próprio modelo.
Teste de semelhança (codificador de voz do modelo): clone x gravação real = 0,94; dois trechos reais da gravação entre si = 0,95.

## Fazer um vídeo com a voz dele (sem ele gravar)
```
cd gabriel-augusto/shorts/ferramentas
./instalar_voz.sh                                   # só em container novo (~5 min)
/opt/vozenv/bin/python voz_clone.py ../roteiros/vNN-tema.json      # gera vNN-tema-voz-ia.wav + vNN-tema-cortes.json
python3 gerar.py ../roteiros/vNN-tema.json ../roteiros/vNN-tema-voz-ia.wav ../roteiros/vNN-tema-cortes.json
```
- Cada frase é gerada até 3x e conferida pelo Whisper; fica a que mais bate com o texto.
- Palavra pronunciada errado: pôr `"fala_voz"` na cena com a grafia falada (a legenda continua usando `"fala"`).
- Ajustes: `exaggeration` (energia) .55, `cfg_weight` (ritmo) .45, `temperature` .75 em `voz_clone.py`.
- TikTok: marcar "conteúdo gerado por IA" ao postar (voz sintética realista).
