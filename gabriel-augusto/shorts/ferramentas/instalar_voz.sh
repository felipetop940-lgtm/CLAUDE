#!/usr/bin/env bash
# Instala a voz clonada (Chatterbox Multilingual, MIT) num container novo. ~5 min; o modelo (~3 GB) baixa do Hugging Face no 1º uso.
set -e
[ -x /opt/vozenv/bin/python ] && /opt/vozenv/bin/python -c "import chatterbox" 2>/dev/null && { echo "voz já instalada"; exit 0; }
python3 -m venv /opt/vozenv
/opt/vozenv/bin/pip install -q --upgrade pip
/opt/vozenv/bin/pip install -q torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu
/opt/vozenv/bin/pip install -q chatterbox-tts
python3 -m pip install -q numpy soundfile scipy imageio-ffmpeg
echo "ok: voz instalada em /opt/vozenv"
