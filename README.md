# ![Social Farm por Gabriel Buzzi](docs/imagens/social-farm.webp)

<p align="center">
  Painel local de aquecimento para <strong>TikTok</strong> e <strong>Instagram</strong>.<br>
  Veja no Windows, no Mac ou no Android quais contas já usou hoje e por quanto tempo.
</p>

<p align="center">
  <strong><a href="#começar">Instalar</a></strong> ·
  <a href="#primeiro-aquecimento">Aquecer</a> ·
  <a href="#no-android">Android</a> ·
  <a href="#sessões-no-iphone">iPhone</a> ·
  <a href="#dúvidas-frequentes">Dúvidas</a>
</p>

## Como funciona

**Aquecer uma conta** é usar o perfil para explorar um tema, assistir a vídeos e ler comentários. A Lia, por exemplo, testa aplicativos de estudo. Quando vê várias pessoas perguntando se um aplicativo funciona sem internet, ela já tem uma ideia para o próximo vídeo.

Na Social Farm, uma **persona** reúne os perfis de um criador. A Lia tem um único cadastro, mesmo que publique nas duas redes.

- Em **Aquecimento**, você registra o tempo de uso e os avisos de cada conta ou inicia uma sessão com o Codex no iPhone.
- Em **Visão geral**, você acompanha os seguidores e o desempenho dos vídeos de perfis públicos do TikTok.

Você cria as contas e publica os vídeos nos próprios aplicativos. [Veja como criar seus perfis](https://gabrielbuzzi.com/farm/presente/).

## Começar

O painel roda no **Windows** e no **Mac**, sem cadastro. O iPhone e o Codex são opcionais e só funcionam com o Mac.

### No Windows

Você precisa do **Windows 10 ou 11 de 64 bits** e do [Node.js 24 ou mais recente](https://nodejs.org/pt-br/download).

1. No GitHub, clique em **Code → Download ZIP** e extraia a pasta. Se preferir, use `git clone`.
2. Abra a pasta e dê dois cliques em **Social Farm.cmd**. Na primeira vez, ele instala o pnpm e as dependências e baixa o leitor do TikTok.
3. O painel abre no navegador, em **[http://127.0.0.1:4477](http://127.0.0.1:4477)**. Deixe a janela preta aberta enquanto usar e feche-a para encerrar.

Se o Windows avisar que protegeu o computador, clique em **Mais informações → Executar assim mesmo**. O aviso aparece porque o arquivo não tem assinatura digital.

As sessões no iPhone não aparecem no Windows, e as fotos precisam ser JPG, PNG ou WebP. O resto é igual. Os passos abaixo são para o Mac.

### 1. Confira o que está instalado

Você precisa do **Git**, do **Node.js 24 ou mais recente** e do **pnpm**. Para conferir, pressione **⌘ + Espaço**, procure por **Terminal** e abra o aplicativo. Cole o bloco abaixo e pressione **Enter**.

```bash
git --version
node --version
pnpm --version
```

<details>
<summary><strong>Como instalo o que falta?</strong></summary>

1. **Git** — se o Mac oferecer as ferramentas de desenvolvimento, clique em **Instalar**. Se a janela não aparecer e o comando estiver faltando, rode `xcode-select --install`.
2. **Node.js** — [baixe a versão 24 ou mais recente](https://nodejs.org/pt-br/download) e siga as instruções do instalador para macOS.
3. **pnpm** — com o Node.js instalado, execute `npm install -g pnpm` no Terminal.

Abra o Terminal de novo e repita os três comandos para conferir as versões.

</details>

### 2. Baixe o projeto e instale as dependências

Execute este bloco só na primeira vez. Ele cria a pasta `~/social-farm` no seu Mac.

```bash
git clone https://github.com/gabrielbuzziv/social-farm.git ~/social-farm
cd ~/social-farm
pnpm install
```

### 3. Abra o painel

```bash
pnpm dev
```

Na primeira execução, aguarde o download do [yt-dlp](https://github.com/yt-dlp/yt-dlp), que lê os vídeos do TikTok. Quando o endereço aparecer no Terminal, abra **[http://127.0.0.1:4477](http://127.0.0.1:4477)** no navegador do Mac. Na tela **Visão geral**, você verá **Nova persona**.

Deixe o Terminal aberto. Para encerrar o painel, pressione **Control + C**. Nas próximas vezes, basta rodar estes dois comandos.

```bash
cd ~/social-farm
pnpm dev
```

## Primeiro aquecimento

1. Clique em **Nova persona**. Preencha **Nome** e informe o `@` ou o link de cada perfil que quiser acompanhar. Clique em **Criar persona**.
2. No celular, entre na conta e anote o horário de início. Procure um assunto do perfil e assista aos vídeos que interessam a você.
3. De volta ao painel, abra **Aquecimento** e clique em **Registrar** na linha da conta que usou.
4. Ajuste **Começou em**, preencha **Duração (min)** e anote qualquer aviso do aplicativo. Clique em **Registrar aquecimento**.

No exemplo, os **12 minutos no Instagram** da Lia são contados separadamente dos **45 minutos no TikTok**. Clique no nome dela na linha de cada conta para ver o histórico.

<picture>
  <source media="(max-width: 600px)" srcset="docs/imagens/aquecimento-compacto.png">
  <img src="docs/imagens/aquecimento.png" alt="Tela de Aquecimento com dados fictícios. Lia tem 1 dia de uso no Instagram e 3 no TikTok. Cada conta tem seu próprio botão Registrar.">
</picture>

## No Android

O aplicativo Android é o mesmo painel, com as mesmas telas e regras, e funciona sem o computador e sem internet. Nele você cadastra personas, contas e fotos, registra o aquecimento, acompanha a meta e agenda postagens. Os dados ficam no celular.

Em **Postagens**, escolha a conta, o vídeo, a legenda e o horário. Na hora, o celular avisa e abre o TikTok ou o Instagram com o vídeo carregado e a legenda copiada. Você confere a conta, cola a legenda e publica.

Para gerar o instalador, rode `pnpm android:apk` e abra o `app-debug.apk` no celular. Para levar os dados de um lado para o outro, use `pnpm copia` no computador e **Salvar cópia de segurança** ou **Restaurar cópia** no menu do aplicativo. Veja o [passo a passo](docs/android.md).

As métricas do TikTok e as sessões automáticas não existem no Android. As métricas já lidas no computador aparecem depois de restaurar a cópia.

## Sessões no iPhone

Para automatizar o aquecimento, você precisa de acesso ao [Codex](https://github.com/openai/codex) e de um iPhone em português com **iOS 27 ou mais recente**. Deixe as contas conectadas nos aplicativos que vai usar.

O Codex pode assistir a vídeos e curtir até cinco por conta. **Comentários exigem sua aprovação** em até 45 segundos. Sem resposta, a sugestão expira.

> TikTok e Instagram podem restringir contas que usam automação. Leia as regras de cada rede. Durante a sessão, o Codex envia à OpenAI o perfil da persona, as instruções e as leituras e capturas de tela do aplicativo.

Conecte o iPhone por cabo, desbloqueie a tela e abra outra aba do Terminal.

```bash
cd ~/social-farm
pnpm configurar
```

1. Confirme a instalação do Codex e do [iPhone CLI](https://github.com/HyunSeob/iphone-cli) se estiverem faltando. Entre na sua conta do Codex quando o navegador abrir.
2. Quando o iPhone pedir, toque em **Confiar**, digite o código e ative o **Modo de Desenvolvedor**. Se o assistente parar, siga a instrução na tela e repita `pnpm configurar` até aparecer **Tudo pronto**.
3. No painel, abra **Aquecimento → Iniciar sessão**. Selecione uma conta, ajuste **Minutos por conta** e descreva o tema em **Prompt de conteúdo**.
4. Clique em **Iniciar 1 sessão**. Deixe o iPhone desbloqueado e acompanhe a sessão pelo painel.

<details>
<summary><strong>Ver exemplo de uma sessão de 10 minutos</strong></summary>

<p align="center">
  <img src="docs/imagens/sessao-iphone.png" width="512" alt="Conta fictícia da Lia no TikTok selecionada, com Tempo fixo de 10 minutos e uma busca sobre aplicativos de estudo sem internet.">
</p>

</details>

Se você selecionar várias contas, a Farm segue a ordem de seleção, uma por vez. A fila continua mesmo se você fechar a aba ou o Terminal. Para interromper, clique em **Parar fila**. Veja [como resolver falhas e retomar a sessão](docs/iphone.md).

## Dúvidas frequentes

<details>
<summary><strong>Como adiciono outra conta à mesma persona?</strong></summary>

Em **Visão geral**, abra a persona e clique no **+** ao lado de **Contas**. Escolha a rede, informe o `@` ou o link do perfil e clique em **Ligar conta**.

</details>

<details>
<summary><strong>Quando uma conta fica aquecida?</strong></summary>

Por padrão, a meta é **7 dias diferentes com aquecimento e 100 minutos no total**. Duas sessões de 10 minutos no mesmo dia contam como 1 dia e 20 minutos. Para mudar a meta, abra **Aquecimento → Regra**. Se já aqueceu a conta antes de cadastrá-la, abra o histórico e clique em **Já está aquecida**.

A marca **Aquecida** vale só no painel. Você pode publicar antes de atingir a meta. O aquecimento não garante alcance nem evita bloqueios.

</details>

<details>
<summary><strong>O que significam “Esfriou” e “Com aviso”?</strong></summary>

- **Esfriou** indica que a conta passou mais de 7 dias sem atividade, pela regra padrão. A contagem recomeça na próxima sessão. No TikTok, publicações sincronizadas também contam como atividade.
- **Com aviso** indica que houve um aviso registrado nos últimos 3 dias. Confira a mensagem no aplicativo antes de continuar.

</details>

<details>
<summary><strong>Por que só aparecem métricas do TikTok?</strong></summary>

As duas redes têm histórico de aquecimento. Para seguidores e desempenho dos vídeos, a Farm lê apenas **perfis públicos do TikTok**, sem pedir sua senha.

Ao abrir o painel, a Farm consulta as contas de personas ativas se já passaram mais de 6 horas desde a última tentativa. Você também pode clicar em **Atualizar**. A primeira leitura traz até 150 vídeos. Depois, o painel normalmente atualiza os 60 mais recentes. Só há medições nos dias em que o painel lê a conta.

</details>

<details>
<summary><strong>Como interpretar os números dos vídeos?</strong></summary>

- **Período** filtra os vídeos pela data de publicação. Se você escolher **7 dias**, verá as visualizações acumuladas até a última leitura dos vídeos publicados nesses dias.
- **Mediana por vídeo** é o valor central das visualizações em ordem crescente. Um vídeo viral tem menos influência nesse número do que na média.
- **Engajamento** é a soma de curtidas, comentários, compartilhamentos e salvamentos dividida pelo total de visualizações.
- **Selo azul** compara o vídeo com a mediana da conta. Aparece a partir de 2× quando há pelo menos 5 vídeos para comparar.

</details>

<details>
<summary><strong>O painel não abriu. O que faço?</strong></summary>

- Se fechou o Terminal, abra-o e rode `cd ~/social-farm` e depois `pnpm dev`.
- Se o download do leitor do TikTok falhou, confira a conexão com o GitHub e rode `pnpm dev` de novo.
- Se a porta `4477` estiver em uso, veja se a [Social Farm já está aberta](http://127.0.0.1:4477).

</details>

## Privacidade

No Windows e no Mac, o painel só aceita conexões do próprio computador. No Android, o aplicativo não tem permissão de acesso à internet: o vídeo e a legenda só saem dele quando você toca em **Publicar**. Nenhum dos dois pede nem guarda senhas das redes ou credenciais do Codex.

Fora das [sessões no iPhone](#sessões-no-iphone), a Farm acessa o TikTok para ler perfis públicos e o GitHub para baixar o leitor de vídeos e atualizá-lo a cada 14 dias.

**Para fazer uma cópia de segurança**, pare a fila do iPhone, encerre o painel e copie a pasta `data/` inteira para um local seguro. Ela guarda as personas, fotos, métricas e o histórico. O Git ignora essa pasta. Você também pode rodar `pnpm copia`, que gera um `.zip` com as personas, as fotos e o histórico e serve no Windows, no Mac e no Android.

## Desenvolvimento

Para usar a versão compilada, encerre `pnpm dev` e rode `pnpm start`. O endereço é o mesmo.

[Guia de desenvolvimento](docs/desenvolvimento.md) · [Instruções para o Codex](AGENTS.md) · [Licença MIT](LICENSE)
