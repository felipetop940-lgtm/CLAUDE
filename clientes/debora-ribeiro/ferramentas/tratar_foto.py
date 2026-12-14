#!/usr/bin/env python3
"""Tratamento de foto para o site: nitidez e definição sem estourar a luz.

Uso: python3 tratar_foto.py entrada.jpg saida.webp [largura]

Etapas:
1. Sem redução de ruído agressiva (a câmera do celular já suaviza; aqui só evita granulado)
2. Recuperação de altas luzes (curva suave só acima de 90% de brilho)
3. Clareza: contraste local em meios-tons, protegido nas luzes e sombras
4. Nitidez fina com limiar (não realça ruído)
5. Cor: vibração leve, sem saturar a pele
"""
import sys
import cv2
import numpy as np

src, out = sys.argv[1], sys.argv[2]
largura = int(sys.argv[3]) if len(sys.argv) > 3 else 0

img = cv2.imread(src, cv2.IMREAD_COLOR)
img = cv2.fastNlMeansDenoisingColored(img, None, 1.2, 1.2, 5, 15)

lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
L, A, B = lab[..., 0] / 255.0, lab[..., 1] - 128.0, lab[..., 2] - 128.0

# 2) altas luzes: comprime suavemente o que passa de 0.90
k = 0.90
hi = L > k
L[hi] = k + (1 - k) * np.tanh((L[hi] - k) / (1 - k) * 1.15) / np.tanh(1.15) * 0.97

# 3) clareza nos meios-tons
blur = cv2.GaussianBlur(L, (0, 0), 18)
mid = np.clip(1 - np.abs(2 * L - 1) ** 1.6, 0, 1)
L = L + 0.22 * (L - blur) * mid
# textura média (fios de cabelo, tecido, olhos)
tex = cv2.GaussianBlur(L, (0, 0), 2.6)
L = L + 0.28 * (L - tex) * mid

# 4) nitidez fina com limiar
fine = cv2.GaussianBlur(L, (0, 0), 0.9)
det = L - fine
det[np.abs(det) < 0.004] = 0
L = L + 0.75 * det

# leve abertura de sombras para o tecido escuro não empastar
L = L + 0.05 * (1 - L) ** 3 * (L < 0.35)

# 5) vibração: mais em cores pouco saturadas, quase nada na pele
chroma = np.sqrt(A ** 2 + B ** 2)
vib = 1 + 0.10 * np.clip(1 - chroma / 40, 0, 1)
A, B = A * vib, B * vib

lab = np.dstack([np.clip(L, 0, 1) * 255, np.clip(A + 128, 0, 255), np.clip(B + 128, 0, 255)]).astype(np.uint8)
res = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)

if largura and largura != res.shape[1]:
    h = round(res.shape[0] * largura / res.shape[1])
    res = cv2.resize(res, (largura, h), interpolation=cv2.INTER_LANCZOS4 if largura > res.shape[1] else cv2.INTER_AREA)
    if largura > img.shape[1]:  # depois de ampliar, recupera o contorno fino
        g = cv2.GaussianBlur(res, (0, 0), 1.0)
        res = cv2.addWeighted(res, 1.35, g, -0.35, 0)

ext = out.rsplit('.', 1)[-1].lower()
params = [cv2.IMWRITE_WEBP_QUALITY, 88] if ext == 'webp' else [cv2.IMWRITE_JPEG_QUALITY, 94]
cv2.imwrite(out, res, params)
print(out, res.shape[1], 'x', res.shape[0])
