# Retorno do Claude Code · Central de Missões ConnextMED

> Situação em 06/12/2026: construído, testado em simulação (32 testes) e **testado pelo Felipe no site real (/dev)**: busca, painel, envio de missão com print e gravação na planilha funcionando. Design aprovado (4ª edição, trajetória, cofundadores).
> **Publicado em 06/12/2026 (com o "pode" do Felipe):** /exec na **versão 2**, acesso **"Qualquer pessoa"**.

## 1. O que foi feito (T1 a T6)

| Item | Status | Resumo |
|---|---|---|
| T1 Ambiente | ✅ | clasp logado, `clasp clone`, commit "estado inicial (clone)" antes de mexer. Index dividido em `Index`, `Estilo`, `App`, `Logo` (base64) e `Mapa` (SVG). Criada a função `autorizarDrive` para destravar a permissão do Drive. |
| T2 Missões dinâmicas | ✅ (falta teste real) | O site lê o Google Forms da semana e monta a tela sozinho: upload por pergunta (até 5 arquivos cada), Sim/Não e múltipla escolha em botões grandes, caixas de seleção em chips, escala, texto. Validação no servidor. Grava na aba da semana casando cada coluna pelo título da pergunta. Envio grande (> ~8 MB) vai arquivo por arquivo. O Google Forms direto continua valendo. |
| T3 Questionários | ✅ (falta teste real) | Aba nova **Questionários**: contagem e % por opção de cada pergunta de escolha e, ao lado, uma linha por resposta (nome e WhatsApp do cadastro, data/hora) com filtro pronto. É só filtrar "Sim". Não conta para o %. |
| T4 Mapa por região | ✅ (falta teste real) | Mapa do Brasil em 5 regiões (gerado dos contornos reais dos estados e simplificado), clicável. Participação na missão atual (ou na última encerrada), aproveitamento médio e % de aptos. Só números agregados; com menos de 5 pessoas aparece "dados insuficientes". Região pela coluna Região → UF → DDD. Cache de 10 min. |
| T5 Desempenho | ✅ código / ⏳ medição | Cache de organizadores, missões e entregas por semana (em pedaços, abaixo do limite de 100 KB). Arquivos salvos fora do lock e a linha gravada dentro. Erros amigáveis (muita gente enviando, sem internet, arquivo grande). Fotos comprimidas no celular antes do envio (um print de 3 a 5 MB vira cerca de 300 KB). **Teste de carga pronto (`testeDeCarga`), ainda não rodado:** precisa ser rodado numa cópia da planilha. |
| T6 Página na hospedagem (Hostinger) | ✅ arquivo / ⏳ teste no celular | `hospedagem/index.html` pronto (iframe em tela cheia apontando para o /exec). Só funciona para os outros depois do "Qualquer pessoa". |
| Extra | ✅ | Importação reutilizável da Even3 (menu 7) e faculdade padronizada (menu 8 + aba Faculdades). |

**Mudança de comportamento importante:** a aba **Painel deixou de ser fórmula** e agora é calculada pelo script a cada 10 min (e pelo menu 3). Dois motivos: a fórmula não enxergava o "E-mail alternativo" e ficaria pesada com 2.000 × 20 semanas. Agora Painel, site e Dashboard usam **a mesma conta**. O **site é em tempo real** (cache derrubado a cada envio, pelo site ou pelo Forms); só a aba Painel pode atrasar até 10 min. A coluna H de Organizadores continua puxando do Painel normalmente.

## 2. Funções novas e alteradas

**Arquivos novos:** `Dados.js` (cache e leitura), `Site.js` (tudo do site, saiu do `Código.js`), `Questionarios.js`, `Importacao.js`, `Testes.js`, `Estilo.html`, `App.html`, `Logo.html`, `Mapa.html`.

| Função | O que faz |
|---|---|
| `orgs_()` | Organizadores em cache (5 min): e-mail principal + alternativos, região com reserva por UF e DDD, faculdade padronizada |
| `missoes_()`, `missaoAberta_()` | Missões em cache (1 min) e a missão aberta agora |
| `entregas_(semanas)` | Quem entregou cada semana, em cache (2 min), derrubado a cada envio |
| `cacheGravar_/cacheLer_/cacheApagar_` | Cache quebrado em pedaços (limite de 100 KB do Google) |
| `aoEnviarFormulario(e)` | Gatilho: resposta pelo Forms derruba o cache da semana na hora |
| `getMissao(semana)` / `lerFormulario_` | Lê o Forms e devolve a estrutura da missão (cache de 10 min) |
| `enviarMissao(p)` | **Reescrita.** Recebe `{id, semana, whats, respostas, arquivos}`, valida tudo no servidor e grava por título de pergunta. Cria a coluna que faltar e registra na aba `Avisos` |
| `enviarArquivo(p)` | Envio grande: um arquivo por chamada |
| `pastaSemana_(semana)` | Subpasta por semana dentro de "ConnextMED · Prints das missões (site)" |
| `getRegioes()` / `calcularRegioes_()` | Números do mapa (cache de 10 min) |
| `getPainel(id)` | Agora conta o e-mail alternativo e devolve a região |
| `buscar(q)` | Igual, mais rápida (cache) |
| `montarPainel()` | **Reescrita:** valores por script, a mesma conta do site |
| `montarDashboard()` | Usa a mesma conta (com alternativo) e a faculdade padronizada |
| `montarQuestionarios()` | Aba Questionários |
| `ativarAutomacoes()` | Liga: Painel a cada 10 min, Dashboard + Questionários a cada 30 min, gatilho do Forms |
| `atualizarRelatorios()` | Dashboard + Questionários |
| `importarEven3(link)` | Importa o Excel ou a planilha da Even3: limpa, deduplica por e-mail e WhatsApp, só acrescenta novos e vira "e-mail alternativo" quando o WhatsApp já existe |
| `padronizarFaculdades()` | Aba Faculdades (grafia → nome padronizado, editável) + coluna K |
| `cadastrar(p)` / `aprovarCadastros()` | Cadastro pelo site como pendente e aprovação pela equipe (menu 10) |
| `atualizarMissoesNoSite()` | Menu 11: o site relê os formulários na hora |
| `autorizarDrive()` | Força a tela de permissão do Drive |
| `criarDadosTeste()` / `removerDadosTeste()` | Material de teste no site real (3 organizadores "TESTE …" + missão TESTE) e limpeza. Observação: o Apps Script não cria nem duplica pergunta de upload; a 2ª pergunta de upload do teste foi adicionada à mão no Forms |
| `testeDeCarga()` | Só roda numa CÓPIA (recusa a planilha oficial): 2.000 organizadores × 10 semanas, mede os tempos |
| `onEdit`, `onOpen`, `vincularFormularios` | Derrubam o cache certo; menu ganhou os itens 7, 8 e 9 |

**Estrutura da planilha:** coluna **K "Faculdade (padronizada)"** em Organizadores. Abas novas criadas sob demanda: **Cadastros pendentes**, **Faculdades**, **Questionários**, **Avisos** (só se o site precisar criar coluna), **Teste de carga** (só na cópia). Nada foi apagado ou reescrito nas abas de dados. **Manifesto:** ligado o serviço avançado **Drive v3** (para converter o Excel da Even3).

## 3. Versão e links
- /exec (oficial, público): https://script.google.com/macros/s/AKfycbxQf2kiTaZ4YJGyzVDKvKB3Rprk0smun2nHjo_NY5VSEpY_XJpsaABqWqud1G-2y7C5yQ/exec · **versão 2** ("Central de Missões v2 · 4ª edição")
- /dev (teste, só o dono): https://script.google.com/macros/s/AKfycbz1oKNZdEgqivAiTskrfww0WOAI-KMuDY2PPi0S5WaC/dev
- Acesso: **Qualquer pessoa** (sem login). Executa como o Felipe.
- Para publicar mudanças futuras: `clasp push`, `clasp create-version "descrição"`, `clasp update-deployment AKfycbxQf2kiTaZ4YJGyzVDKvKB3Rprk0smun2nHjo_NY5VSEpY_XJpsaABqWqud1G-2y7C5yQ -V <nº>`. O endereço não muda.
- Código no git: repositório `felipetop940-lgtm/CLAUDE`, branch `claude/wonderful-einstein-7drbjm`, pasta `connextmed/`

## 4. Teste de carga
Rodada 1 (cópia da planilha, 2.000 organizadores, 10 semanas, tempos em ms):

| Função | frio | quente |
|---|---|---|
| buscar | 1747 | 99 |
| getPainel | 6365 | 229 |
| getRegioes | 382 | 75 |
| enviarMissao | 2706 a 3784 | |
| montarPainel (gatilho, 2º plano) | 10633 | |
| montarDashboard (gatilho, 2º plano) | 3967 | |

getPainel frio e enviarMissao ficaram acima da meta de 2 s. O que foi otimizado depois:
- todas as semanas lidas numa chamada só (Sheets API `batchGet`), em vez de uma aba por vez;
- caches mais longos (cadastro 30 min, entregas 20 min), e o gatilho do Painel (10 min) já esquenta tudo, então o organizador quase sempre pega cache quente;
- no envio, o cache é atualizado direto em vez de reler a aba;
- o arquivo é gravado direto na pasta da semana (Drive API), sem procurar a pasta de novo.

Rodada 2 (cópia nova, mesmo volume): buscar 737 / 41 · getPainel frio 4681 / quente 111 · getRegioes 224 / 29 · enviarMissao 1718 a 2890 (média 2,1 s) · montarPainel 4938 · montarDashboard 4486.
Depois da rodada 2, os cabeçalhos das abas passaram a ser lidos numa chamada só. Com isso, getPainel frio faz 2 chamadas ao todo, não mais 1 por aba. Na prática o frio quase não acontece, porque o gatilho de 10 min reaquece o cache, que dura 20 min. No envio, o tempo restante é o upload do print para o Drive e a gravação da linha, e a tela mostra o progresso enquanto isso.
**Capacidade com muita gente ao mesmo tempo:**
- O site roda como o Felipe, então tudo divide o limite do Google de **30 execuções simultâneas** por conta.
- Para aguentar o pico:
  - (a) a página já abre com topo, mapa e missão embutidos. É 1 execução por visita, não mais 4;
  - (b) se o Google recusar por excesso, o site tenta de novo sozinho, até 4 vezes, com espera crescente, antes de mostrar erro;
  - (c) o gatilho de 10 min reaquece todos os caches.
- Conta aproximada: visita mais busca mais painel dá uns 0,8 s de execução. Com isso, centenas de pessoas por minuto passam sem fila.
- O gargalo real é o envio. A gravação da linha é uma por vez, para não perder dado. Na conta aproximada, cabem uns 60 a 100 envios por minuto; acima disso o organizador espera alguns segundos, e o site tenta de novo sozinho.
- Ninguém com muito acesso simultâneo foi medido. O teste de carga mediu uma chamada por vez, com 2.000 organizadores.
- Risco prático: todo mundo deixar para os últimos minutos antes do prazo. Lembrete 24 h antes resolve.

Testes de lógica no simulador local: **32 de 32 passando**.

## 5. Decisões pendentes (T7)
1. Cadastro de organizadores novos pelo site: **Felipe decidiu: entra como pendente.** Construído: botão "Ainda não tenho cadastro" (nome, e-mail, WhatsApp, faculdade, UF e autorização de uso dos dados), bloqueia duplicado por e-mail ou WhatsApp, grava na aba **Cadastros pendentes**. A equipe muda o Status para "Aprovado" e roda o menu **10. Aprovar cadastros pendentes**, que passa a pessoa para Organizadores (Status vira "Incluído" com o ID).
2. Atraso do mapa: **10 min adotado** (o site do organizador é em tempo real; o mapa não). Dá para mudar.
3. Limite de arquivo: **1 MB por arquivo, depois da compressão automática no celular; até 5 arquivos por pergunta.**
4. Liberar "Qualquer pessoa" e publicar no /exec: **aguardando o ok do Felipe.**

## 6. O que falta (para o Cowork)
1. **Hostinger:** subir `connextmed/hospedagem/index.html` pelo hPanel › Arquivos › Gerenciador de arquivos, na pasta do domínio ou subdomínio escolhido (ex.: `public_html/missoes/index.html`). O arquivo só tem um iframe apontando para o /exec; não precisa mexer em nada dentro dele.
2. **Teste no celular**, em aba anônima (sem login Google), pelo endereço da Hostinger: abrir, buscar um nome, ver o painel, conferir mapa, trajetória e cofundadores. Enviar a missão só com o cadastro do próprio Felipe.
3. **Limpeza antes de divulgar** (à mão, na planilha):
   - aba Organizadores: apagar as linhas de teste "Teste (você)" e "FELIPE AUGUSTO" (FELIPE01), se não forem cadastros de verdade;
   - abas de resposta: apagar as linhas de envio de teste (as do Felipe);
   - Missões: conferir que cada semana tem o seu próprio formulário, Status em branco ou "OK" preenchido pelo sistema, e datas reais.
   - Em até 10 min o Painel e o Dashboard se recalculam sozinhos.
4. **Faculdades:** conferir a coluna B da aba Faculdades e rodar o menu 8 de novo.
5. **Depois, quando quiser:** lembrete de missão por e-mail (liberou / 48 h / 2 h antes, só para quem não entregou). Depende de Google Workspace ou de um serviço de envio (limite do Gmail comum: 100 e-mails por dia).

## 7. Guia curto para o Lucas: missão da semana
1. Crie o formulário no Google Forms (pode copiar o da semana anterior: ⋮ › Fazer uma cópia).
2. Em Configurações › Respostas: **Coletar e-mails: Verificado**.
3. Perguntas: use **upload de arquivo** para cada print (pode ter mais de um), **múltipla escolha** para Sim/Não e sorteios e **caixas de seleção** para várias opções. Nome completo, Faculdade e WhatsApp (com DDD) entram sozinhos (menu 4), não precisa criar.
4. Autorização de contato: escreva por extenso, ex.: *"Autorizo o ConnextMED a me enviar pelo WhatsApp a oportunidade de participar do sorteio da [empresa]"*, com opções "Sim, autorizo" e "Não autorizo".
5. Na aba **Missões**, nova linha: Semana (S02, S03…), Missão (frase curta que aparece no site), Abertura, Prazo (dd/mm/aaaa hh:mm) e o **link de edição** do formulário (o da barra do navegador, termina em /edit). Deixe o Status vazio.
6. Menu **ConnextMED › 2. Vincular formulários** e depois **4. Adicionar perguntas padrão**. O Status vira "OK" e o site mostra a missão nova em até 10 min. Se esquecer o menu 2, a automação de 10 min liga o formulário sozinha, e se a aba de respostas ficar com outro nome (ex.: "Respostas ao formulário 3"), o sistema acha e renomeia para a semana.
7. Editou o formulário depois de vincular? Rode o menu **11. Atualizar missões no site** para a mudança aparecer na hora (senão aparece sozinha em até 10 min).
8. **Não mude o título de uma pergunta depois que a missão abrir:** o site grava pela coluna com aquele título. Se mudar, o site cria uma coluna nova e avisa na aba Avisos.
