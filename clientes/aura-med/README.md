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
| `EMAIL_ORGANIZADOR` | `auramed.educacional@gmail.com` | recomendado (vírgula para vários) |
| `EMAIL_REPLY_TO` | `auramed.educacional@gmail.com` (respostas dos alunos caem aqui) | recomendado |
| `SITE_URL` | `https://plantaosemmedo.com.br` | sim (para o webhook) |
| `MP_WEBHOOK_SECRET` | assinatura secreta do webhook | recomendado |
| `INSCRICAO_VALOR` | `459` (1º lote) | não (padrão 459) |
| `CUPONS` | `PUC10=10,UFG-MARIA=10` (código=% de desconto) | não |
| `INSCRICOES_ENCERRADAS` | `1` fecha as vendas | não |
| `EVENTO_DATA` / `EVENTO_FORMATO` / `EVENTO_LOCAL` | textos do e-mail (padrão: 30/01/2027, imersão presencial, Goiânia-GO) | `EVENTO_LOCAL` quando fechar o auditório |
| `EVENTO_LINK_ACESSO` | link do grupo do WhatsApp/sala | não |
| `EVENTO_INSTRUCOES` | texto extra no e-mail | não |
| `CONTATO_WHATSAPP` / `CONTATO_INSTAGRAM` | `5562999999999` / `@auramed` | não |
| `PIX_EXPIRA_MIN` | `30` | não |

5. No Mercado Pago → sua aplicação → **Webhooks** → URL `https://SEU-SITE/api/webhook`, evento **Pagamentos**. Copiar a "assinatura secreta" para `MP_WEBHOOK_SECRET`.
6. Teste real: fazer uma inscrição e pagar **R$ 1**: suba com `INSCRICAO_VALOR=1` e `valor: 1` no `config.js`, confira os 2 e-mails e volte para 459.

Mudou o valor (virada de lote)? Altere **os dois**: `INSCRICAO_VALOR` (o que é cobrado) e `valor`/`lote`/`proximoLote` no `assets/js/config.js` (o que aparece na tela).

### Cupons e embaixadores

- Cada cupom vale um % sobre o lote atual. Quem decide é o servidor (`CUPONS`); o navegador só mostra.
- Um cupom **por embaixador** (ex.: `PUC-MARIA`) mostra quem vendeu: o código vai no e-mail do organizador
  (inclusive no assunto) e fica gravado no pagamento do Mercado Pago (`metadata.cupom`).
- Link pronto para o embaixador mandar nos grupos: `https://SEU-SITE/inscricao.html?cupom=PUC-MARIA` (já chega aplicado).
- Vagas: não há contador automático. Cada venda gera um e-mail para o organizador; ao lotar, coloque
  `INSCRICOES_ENCERRADAS=1` na Vercel e `inscricoesAbertas: false` no `config.js`.

### Pixel da Meta

`metaPixel` no `config.js`. Eventos: `PageView`, `InitiateCheckout` (Pix gerado, com valor) e
`Purchase` (pagamento aprovado na tela, com valor e `eventID` = id do pagamento, pronto para somar a API de Conversões depois).

## Identidade e material

`material/` tem tudo que veio do Instagram (@auramed.br e @thiagomelanias): `relatorio.md`, fotos do
Dr. Thiago, capturas dos posts e a logo. A logo é recorte de arte (não há vetor): pedir o arquivo original.
Cores e fontes seguem os posts: azul-marinho `#0c0c15`, lavanda `#9b87ff`, violeta `#5c52d5`;
títulos em Barlow Condensed (caixa alta) e texto em Montserrat (variáveis no topo do `styles.css`).

## Pendências (marcadores amarelos no site)

Definido na reunião de planejamento: sábado 30/01/2027, imersão presencial de 1 dia em Goiânia, turma de
20 a 30 alunos, 1º lote R$ 459 (próximo R$ 599), cupons por faculdade, Dr. Camilo (SAMU · ultrassom) como
convidado, guia de prescrição e kit do participante. Ainda faltam: auditório/endereço e horários, os 8 a 10
temas (2 já no site), sobrenome e foto do Dr. Camilo, política de cancelamento (certificado: 20 horas complementares, confirmado).
Também faltam: CRM/RQE do Dr. Thiago (obrigatório em publicidade médica), WhatsApp e e-mail de contato,
chave Pix ou conta Mercado Pago.

## Pré-visualização em arquivo único

`python3 build.py N` gera `dist/aura-med-site-N.html` (site inteiro, pagamento em modo demonstração). N sobe a cada versão enviada: 1, 2, 3... Última enviada: **6**.
