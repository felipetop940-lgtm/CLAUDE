# Aura Med · Plantão sem Medo

Site do evento + inscrição com pagamento Pix + e-mail de confirmação automático.

```
index.html          landing do evento
inscricao.html      inscrição em 3 etapas (dados → Pix → confirmado), estilo Even3
assets/js/config.js textos e dados exibidos no site (marcadores entre [colchetes])
api/                backend (funções da Vercel)
  inscricao.js      POST: valida os dados e cria o Pix no Mercado Pago
  status.js         GET: a tela de pagamento consulta a cada 4 s; se pago, garante o e-mail
  webhook.js        POST: aviso do Mercado Pago quando o pagamento cai → envia os e-mails
  _lib/config.js    dados do evento usados no servidor (valor cobrado, e-mail)
  _lib/email.js     modelo do e-mail de confirmação + cópia para o organizador
```

## Como funciona

1. A pessoa preenche nome, e-mail, CPF, WhatsApp, categoria, período, instituição e cidade.
2. O servidor cria um Pix de **R$ 160** no Mercado Pago com os dados guardados no próprio pagamento (não precisa de banco de dados).
3. A tela mostra o QR Code + copia e cola, com cronômetro de 30 min, e muda sozinha quando o pagamento cai.
4. Pagamento aprovado →
   - **participante** recebe o e-mail "Inscrição confirmada" com os dados do evento e da inscrição;
   - **organizador** recebe um e-mail com todos os dados do inscrito.
   - O envio é idempotente: o mesmo pagamento nunca gera dois e-mails.
5. A lista completa de inscritos pagos fica no painel do Mercado Pago (Atividade → filtrar por Pix) e nos e-mails do organizador.

O dinheiro cai na conta Mercado Pago do organizador e sai na hora para qualquer banco via Pix.

### Plano B: só a chave Pix (sem gateway)

Em `assets/js/config.js`: `pagamento: "pix_manual"` e preencha `pixManual.chave`, `nome`, `cidade` e `whatsapp`.
O site gera o QR Code da chave já com o valor; a pessoa paga e envia o comprovante no WhatsApp com os dados da inscrição.
O dinheiro cai direto no banco, mas **a confirmação e o e-mail ficam manuais**. Serve enquanto o Mercado Pago não estiver configurado.

## Publicar (Vercel, plano gratuito)

1. Criar a conta do **Mercado Pago** do organizador (pode ser a que ele já usa) → [Suas integrações](https://www.mercadopago.com.br/developers/panel/app) → criar aplicação → copiar o **Access Token de produção**.
2. Criar conta no **Resend** (resend.com) → verificar o domínio do site (registros DNS) → criar uma **API Key**.
3. Subir a pasta `clientes/aura-med` na Vercel (importar o repositório e apontar o *Root Directory* para `clientes/aura-med`, ou `vercel deploy` dentro da pasta).
4. Em *Settings → Environment Variables*:

| Variável | Exemplo | Obrigatória |
|---|---|---|
| `MP_ACCESS_TOKEN` | `APP_USR-...` | sim |
| `RESEND_API_KEY` | `re_...` | sim |
| `EMAIL_FROM` | `Aura Med <inscricoes@auramed.com.br>` | sim (domínio verificado no Resend) |
| `EMAIL_ORGANIZADOR` | `contato@auramed.com.br` | recomendado (vírgula para vários) |
| `EMAIL_REPLY_TO` | `contato@auramed.com.br` | não |
| `SITE_URL` | `https://plantaosemmedo.com.br` | sim (para o webhook) |
| `MP_WEBHOOK_SECRET` | assinatura secreta do webhook | recomendado |
| `INSCRICAO_VALOR` | `160` | não (padrão 160) |
| `EVENTO_DATA` / `EVENTO_FORMATO` / `EVENTO_LOCAL` | textos do e-mail | sim |
| `EVENTO_LINK_ACESSO` | link do grupo do WhatsApp/sala | não |
| `EVENTO_INSTRUCOES` | texto extra no e-mail | não |
| `CONTATO_WHATSAPP` / `CONTATO_INSTAGRAM` | `5562999999999` / `@auramed` | não |
| `PIX_EXPIRA_MIN` | `30` | não |

5. No Mercado Pago → sua aplicação → **Webhooks** → URL `https://SEU-SITE/api/webhook`, evento **Pagamentos**. Copiar a "assinatura secreta" para `MP_WEBHOOK_SECRET`.
6. Teste real: fazer uma inscrição e pagar **R$ 1**: suba com `INSCRICAO_VALOR=1` e `valor: 1` no `config.js`, confira os 2 e-mails e volte para 160.

Mudou o valor? Altere **os dois**: `INSCRICAO_VALOR` (o que é cobrado) e `valor` no `assets/js/config.js` (o que aparece na tela).

## Identidade e material

`material/` tem tudo que veio do Instagram (@auramed.br e @thiagomelanias): `relatorio.md`, fotos do
Dr. Thiago, capturas dos posts e a logo. A logo é recorte de arte (não há vetor): pedir o arquivo original.
Cores e fontes seguem os posts: azul-marinho `#0c0c15`, lavanda `#9b87ff`, violeta `#5c52d5`;
títulos em Barlow Condensed (caixa alta) e texto em Montserrat (variáveis no topo do `styles.css`).

## Pendências (marcadores amarelos no site)

O "Plantão sem Medo" ainda não foi divulgado: data, formato, local, programação, itens inclusos,
certificado/horas complementares e política de cancelamento entram quando a Aura Med postar.
Também faltam: CRM/RQE do Dr. Thiago (obrigatório em publicidade médica), WhatsApp e e-mail de contato,
chave Pix ou conta Mercado Pago.

## Pré-visualização em arquivo único

`python3 build.py N` gera `dist/aura-med-site-N.html` (site inteiro, pagamento em modo demonstração). N sobe a cada versão enviada: 1, 2, 3... Última enviada: **2**.
