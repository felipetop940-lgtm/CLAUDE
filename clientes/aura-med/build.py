#!/usr/bin/env python3
"""Gera dist/aura-med-site-N.html: o site inteiro num arquivo só, para pré-visualizar.

- Landing + inscrição na mesma página (a inscrição abre em #inscricao)
- CSS, JS, fontes e imagens embutidos: abre direto no navegador, sem servidor
- Pagamento em modo "demo": mostra o fluxo inteiro sem gerar Pix de verdade

Para publicar de verdade, suba a pasta (index.html, inscricao.html, assets/, api/) na Vercel: ver README.md.
Uso: python3 build.py N   (N = número da versão enviada ao Felipe: 1, 2, 3...)
Só a versão mais recente fica em dist/.
"""
import base64
import sys
import re
from pathlib import Path

ROOT = Path(__file__).parent
DIST = ROOT / "dist"
MIME = {".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp",
        ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}


def data_uri(path: Path) -> str:
    return f"data:{MIME[path.suffix]};base64," + base64.b64encode(path.read_bytes()).decode()


def body_of(html: str) -> str:
    return re.search(r"<body[^>]*>(.*)</body>", html, re.S).group(1)


def sem_scripts(html: str) -> str:
    return re.sub(r'\s*<script src="[^"]+"></script>', "", html)


def main() -> None:
    css_path = ROOT / "assets/css/styles.css"
    css = re.sub(r'url\("?(\.\./[^")]+)"?\)', lambda m: f'url("{data_uri((css_path.parent / m.group(1)).resolve())}")',
                 css_path.read_text())

    home = (ROOT / "index.html").read_text()
    insc = (ROOT / "inscricao.html").read_text()
    head = re.search(r"<head>(.*)</head>", home, re.S).group(1)
    head = re.sub(r'\s*<link rel="(?:preload|stylesheet|icon|apple-touch-icon)"[^>]*>', "", head)
    head += f'\n  <link rel="icon" href="{data_uri(ROOT / "assets/img/favicon.png")}">\n  <style>\n{css}\n  </style>'

    home_body = sem_scripts(body_of(home))
    insc_body = sem_scripts(body_of(insc))
    insc_body = re.sub(r"<svg width=\"0\" height=\"0\".*?</svg>", "", insc_body, count=1, flags=re.S)  # ícones já vêm da landing
    ok_icon = re.search(r'<symbol id="i-ok".*?</symbol>', body_of(insc), re.S).group(0)
    home_body = home_body.replace("</svg>", ok_icon + "\n</svg>", 1)

    page = (f'<div id="pg-home">{home_body}</div>\n'
            f'<div id="pg-insc" hidden>{insc_body}</div>')
    page = page.replace('href="inscricao.html"', 'href="#inscricao"').replace('href="index.html"', 'href="#topo"')
    page = re.sub(r'src="(assets/img/[^"]+)"', lambda m: f'src="{data_uri(ROOT / m.group(1))}"', page)

    js = lambda n: (ROOT / "assets/js" / n).read_text()
    config = (js("config.js").replace('pagamento: "mercadopago"', 'pagamento: "demo"')
              .replace("cupons: {},", 'cupons: { "PUC10": 10 },  // só na pré-visualização, para testar'))
    router = """
(function () {
  var home = document.getElementById("pg-home"), insc = document.getElementById("pg-insc");
  function route() {
    var i = location.hash === "#inscricao";
    home.hidden = i; insc.hidden = !i;
    document.body.classList.toggle("landing", !i);
    if (i) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route); route();
})();"""
    scripts = "\n".join(f"<script>\n{s}\n</script>" for s in
                        [config, js("main.js"), js("vendor/qrcode.js"), js("pix.js"), js("inscricao.js"), router])

    out = f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>{head}
</head>
<body class="landing">
<!-- PRÉ-VISUALIZAÇÃO gerada por build.py: pagamento em modo demonstração -->
{page}
{scripts}
</body>
</html>
"""
    if len(sys.argv) < 2 or not sys.argv[1].isdigit():
        sys.exit("Informe o número da versão: python3 build.py 3")
    nome = f"aura-med-site-{sys.argv[1]}.html"
    DIST.mkdir(exist_ok=True)
    for velho in DIST.glob("aura-med-site*.html"):
        velho.unlink()
    (DIST / nome).write_text(out)
    print(f"dist/{nome} · {len(out) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
