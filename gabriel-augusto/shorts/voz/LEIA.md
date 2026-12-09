# Voz clonada do Felipe (desde 09/12)

Gravação original (57 s, 09/12): `referencia-original.m4a` → limpa e normalizada em `referencia-limpa.wav` → trecho de 11 s usado pelo clone: `referencia.wav` (2,7 s a 13,7 s: "Sabe quando você precisa de um serviço…", o trecho mais animado; trocado em 09/12 porque o de 15,1–28,3 s deixava a voz desanimada).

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
- Ajustes (09/12, pedido dele: "desanimada, mais convicção, tá lento"): `ENERGIA` 1.0, `CFG` .3, `TEMP` .8, pausas internas cortadas pra no máx. 0,2 s e `VELOCIDADE` 1.13 (atempo). Roteiro com `"respiro": .25` encurta o silêncio entre cenas no `gerar.py`. Resultado no v45: ~3,3 palavras/s e variação de tom 4,4 semitons (a gravação real dele: 3,0–3,7).
- TikTok: marcar "conteúdo gerado por IA" ao postar (voz sintética realista).
