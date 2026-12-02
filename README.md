<p align="center"><img src="assets/logo.png" width="112" alt="UltraGMonitor" /></p>

<h1 align="center">UltraGMonitor</h1>

<p align="center">
  <strong>Monitor de hardware, FPS, relógio, clima, captura de tela e gravação de vídeo num app só, pro Windows.</strong><br />
  Leve, gratuito, de código aberto e feito pra ficar num canto da tela ou por cima do jogo sem atrapalhar.
</p>

<p align="center">
  <a href="../../releases"><img alt="Baixar o instalador" src="https://img.shields.io/badge/baixar-instalador-2ee6c5?style=for-the-badge&logo=windows&logoColor=white" /></a>
</p>

<p align="center">
  <img alt="Windows 10 e 11" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white" />
  <img alt="Linux beta" src="https://img.shields.io/badge/Linux-beta-FCC624?logo=linux&logoColor=black" />
  <img alt="Licença GPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-blue" />
  <img alt="Electron" src="https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white" />
  <img alt=".NET" src="https://img.shields.io/badge/.NET%20Framework-4.7.2-512BD4?logo=dotnet&logoColor=white" />
  <img alt="Idiomas" src="https://img.shields.io/badge/idiomas-PT%20%C2%B7%20EN%20%C2%B7%20ES-2ee6c5" />
</p>

<p align="center">
  <a href="#por-que-o-ultragmonitor-existe">Por que existe</a> ·
  <a href="#recursos">Recursos</a> ·
  <a href="#instalação">Instalação</a> ·
  <a href="#atalhos">Atalhos</a> ·
  <a href="#privacidade">Privacidade</a> ·
  <a href="#como-funciona">Como funciona</a> ·
  <a href="#rodando-a-partir-do-código">Código</a>
</p>

![UltraGMonitor nos estilos Card, Card em pé, Compacto, Lista e Barra](docs/images/hero.png)

## Por que o UltraGMonitor existe

Sou desenvolvedor e jogo no mesmo PC em que trabalho. Com o tempo, percebi que vivia abrindo um programa diferente pra cada coisa: um pra ver o FPS e saber se o jogo estava rodando liso, outro pra conferir o uso e a temperatura da CPU e da GPU, outro pra tirar um print e marcar o que importava, outro pra gravar a tela e mostrar um bug pro time. E eu ainda queria ter relógio, data e clima sempre à vista, sem precisar abrir nada.

Cada uma dessas ferramentas resolvia um pedaço do problema. Juntas, pesavam no sistema, lotavam a bandeja do Windows e nenhuma conversava com a outra.

O UltraGMonitor nasceu pra resolver isso: **um app só, leve e bonito, que reúne as necessidades do dia a dia de quem desenvolve e joga**, e que fica discreto num canto da tela até a hora em que você precisa dele. Entender como o jogo está rodando, acompanhar a saúde do PC, registrar um bug com print anotado ou vídeo: tudo no mesmo lugar, com o mesmo visual e os mesmos atalhos.

Se você também vive entre o código e o jogo, ou só quer entender de verdade como o seu PC está se comportando, ele foi feito pra você. E por ser código aberto, a comunidade pode ajudar a deixá-lo ainda melhor.

— **Paulo Azevedo**, criador do UltraGMonitor

## Destaques

- **FPS do jogo em foco**, com 1% low e frametime, medido sem injetar nada no jogo
- **CPU, GPU, RAM e SSD em tempo real**: uso, temperatura, clock, VRAM, consumo em watts e velocidade do disco
- **Relógio, data e clima** sempre à vista
- **Captura de tela com anotação**: seta, texto, desfoque, numeração e mais, no estilo das melhores ferramentas de print
- **Gravação de vídeo** de uma área da tela, com som do PC e microfone, pronta pra colar no chat
- **4 estilos** (Card, Compacto, Barra e Dock na barra de tarefas) e **3 arrumações** do Card
- **Personalização completa**: 16 fontes, 10 cores, tamanhos, transparência e fundo animado
- **Tema claro, escuro ou do sistema** e o app inteiro em **português, inglês e espanhol**
- **Sem conta, sem anúncio, sem telemetria**

## Recursos

### Monitoramento em tempo real

| | O que mostra |
|---|---|
| **CPU** | Uso, clock real (o mesmo número do Gerenciador de Tarefas), núcleo mais usado, temperatura e consumo em watts* |
| **GPU** | Uso, temperatura, VRAM usada e total, consumo em watts |
| **RAM** | Uso em porcentagem e em GB |
| **SSD / HD** | Atividade, velocidade de leitura e escrita e temperatura. Você escolhe qual disco aparece |

<sub>* Temperatura e watts da CPU precisam do driver PawnIO, que o instalador já instala.</sub>

- **Cores de alerta:** CPU, GPU e SSD usam a temperatura pra sinalizar atenção; uso alto durante um jogo não fica vermelho sozinho. A RAM avisa a partir de 90% e fica vermelha a partir de 97%, quando o uso persiste por 3 segundos. As temperaturas têm limites próprios pra CPU, GPU e SSD.
- **Estado dos sensores:** destrave o widget pra ver se está carregando, sem permissão, com leitura interrompida ou com algum sensor indisponível. Dados antigos deixam de aparecer como se ainda fossem atuais.
- **Nome do hardware do seu jeito:** só "CPU" e "GPU", o nome (i7-12700F, RTX 4060 Ti) ou só o modelo (12700F, 4060 Ti).

### FPS do jogo

- FPS, **1% low** e **frametime** do jogo que está em foco, com o nome do jogo numa etiqueta em cima do quadro.
- Medido pelo [PresentMon](https://github.com/GameTechDev/PresentMon), da Intel, que lê os eventos do próprio Windows. Nada é injetado no jogo e nenhum arquivo dele é tocado.
- Sem jogo rodando, o FPS sai de cena. Quando o jogo abre, ele volta sozinho com uma transição suave.
- O número muda de cor quando a queda persiste por 3 segundos: amarelo em 50 FPS ou menos, vermelho em 30 ou menos.
- Liga e desliga com um atalho, sem abrir nada.

### Relógio, data e clima

- Relógio com ou sem segundos, em 24h ou AM/PM, com dia da semana e data no idioma escolhido.
- Clima da sua cidade: temperatura atual, se está chovendo, chance de chuva no dia e a máxima e a mínima. Os dados vêm do [Open-Meteo](https://open-meteo.com/), sem cadastro e sem chave.

### Uso das IAs (em desenvolvimento)

Disponível no código em desenvolvimento; ainda não faz parte do instalador publicado da versão 0.7.1.

Na aba **Configurações > Uso das IAs**, ligue **Mostrar uso das IAs** e escolha quais serviços acompanhar: **Codex**, **Claude** e **Antigravity**.

- **Painel separado:** janela com posição própria e largura ajustável, sem mudar o estilo nem a posição do monitoramento. A altura acompanha automaticamente as cotas visíveis.
- **Junto dos sensores:** seção integrada ao **Card** e ao **Compacto**, mantendo as barrinhas dos sensores. Quando faltar espaço, role dentro da seção das IAs para alcançar as outras cotas.
- **Lateral:** fica recolhida numa faixa de **4 pixels** na borda esquerda ou direita, sem fundo preto ao lado. Deixe o mouse parado sobre a borda por um instante (cerca de 0,25 s) para revelar a barra, mesmo com outro aplicativo em foco; passar rápido pela borda, como ao usar a barra de rolagem de uma janela maximizada, não abre nada. Com um jogo ou vídeo em tela cheia na mesma tela, a faixa sai de cena e volta quando a tela cheia termina. Ela mostra logos dos aplicativos e círculos separados por período; passe sobre uma IA para abrir seus detalhes, alinhados ao topo da barra. Ao voltar dos detalhes para a engrenagem, fica só a lateral. Ao tirar o mouse dos dois, o card fecha e a barra recolhe mesmo depois de clicar em um botão. Clique ou Enter leva o teclado aos detalhes; Escape recolhe quando o painel está com foco. A engrenagem continua acessível na barra aberta. Arraste pela alça para mudar a altura ou levar a outra tela; a posição do painel normal fica guardada separadamente. O modo lateral mantém círculos na barra e mostra os detalhes completos ao expandir.
- **Barra** e **Dock** sempre usam o painel separado.

O uso das IAs tem três estilos: **Completo**, com barras e tempo para renovar; **Compacto**, com barras menores e menos detalhes; e **Mini**, com gráficos circulares separados para **5 horas** e **semanal**, cada um com seu percentual. Passe o mouse sobre uma cota para ver quando ela renova.

As barras ficam **uma embaixo da outra** por padrão. Em **Posição das barras**, você pode escolher **Lado a lado** para os estilos Completo e Compacto. O nome do serviço e o grupo usam a largura do painel, sem uma coluna estreita para o texto. O painel separado tem uma linha no topo com **Uso das IAs**, o botão **Consumido/Disponível** e a engrenagem, sem nome do programa nem rodapé de atualização. Arraste pelo título para mover a janela. A engrenagem abre direto a aba **Uso das IAs**; **Ver outros limites** expande o painel para mostrar as outras cotas.

As cotas usam cores diferentes: **Codex em verde**, **Claude em laranja** e **Gemini em azul**, nas barras, círculos e rótulos, inclusive com consumo zero. Dentro do Antigravity, o grupo compartilhado **Claude and GPT models** fica laranja e continua como uma cota conjunta. Acima de **80% consumido**, a porcentagem fica em negrito e amarela, junto com o fundo da barra ou do círculo; acima de **90%**, ficam vermelhos. O preenchimento mantém a cor do serviço. Os alertas seguem o consumo mesmo no modo Disponível e não aparecem em leituras ausentes ou vencidas.

Em **Valor mostrado**, escolha **Consumido** (padrão) ou **Disponível**, que mostra 100 menos o percentual usado. Essa escolha vale para os três estilos: com 40% consumido, o modo Disponível mostra 60%.

Você também pode clicar no botão **Consumido ou Disponível**, no topo das cotas, para alternar entre os dois. A escolha fica salva e sincronizada com as configurações; com o botão focado, Enter ou Espaço também alternam.

Os limites de **5 horas** e **semanal** ficam visíveis quando o serviço os informa. **Ver outros limites** abre a visão completa, incluindo cotas por modelo, como Fable. Cada percentual pertence à sua cota; eles não são somados. Leituras ausentes ou vencidas não viram consumo zero.

Quando o ritmo de uso desde o início da janela indica que a cota de 5 horas ou semanal vai acabar antes da renovação, aparece uma previsão como **Neste ritmo, acaba às 17:20**, nos estilos Completo e nos detalhes da Lateral. No Mini, ela aparece ao passar o mouse. A previsão só começa depois de 10% da janela, para não reagir a um pico no começo.

Serviços sem conta conectada ou sem leitura de cotas ficam ocultos no painel; o estado da conexão e as opções de login continuam na aba **Uso das IAs**. Se nenhum serviço tiver uma cota válida, a janela de IA fica escondida.

As conexões usam as sessões locais dos aplicativos:

- **Codex:** precisa estar instalado e com a conta conectada. A instalação pela Microsoft Store é localizada pelo registro do pacote, inclusive quando WindowsApps não permite listar as pastas; atualizações renovam o caminho automaticamente. A consulta usa o `app-server` local e mostra apenas os limites retornados; uma conta pode informar só a cota semanal. **Entrar** aproveita o login existente ou inicia a entrada quando necessário.
- **Claude:** precisa do **Claude Code** instalado e com login local. A sessão do Claude Code vence em algumas horas e só ele a renova; se ela vencer com o Claude Code fechado, o estado mostra **Sessão vencida · abra o Claude Code para renovar**. A leitura usa um endereço de uso da Anthropic que não faz parte da API pública e pode mudar sem aviso. O botão **Entrar**, disponível para Codex e Claude, inicia o login da ferramenta pelo navegador, sem enviar prompts. Se o login não abrir, conclua `codex login` ou `claude auth login` no terminal e use **Atualizar limites**.
- **Antigravity:** a leitura usa o CLI oficial **agy**, instalado e conectado à conta. Instale pela [página do Antigravity](https://antigravity.google/docs/getting-started?tab=cli) e use **Atualizar limites**. O programa executa apenas `agy --print /usage --output-format json`, sem enviar mensagens para modelos, e recebe as cotas da própria ferramenta. A leitura foi validada com o agy 1.5.20 no Windows, que reconheceu a sessão já conectada do aplicativo neste PC. As cotas de **Gemini Models** ficam no resumo; **Ver outros limites** também mostra **Claude and GPT models** e outros grupos retornados, separados. Em versões antigas que disponibilizam a consulta, o servidor local continua como alternativa quando o CLI não está instalado.

A consulta atualiza os metadados de uso em segundo plano. Não é preciso comprar créditos de API para mostrar as cotas da conta.

A leitura automática é feita a cada **2 minutos** enquanto a função está ligada. Ela pausa com a tela bloqueada, com o PC em suspensão e com o widget escondido, e faz uma leitura nova assim que você volta. **Atualizar limites**, nas configurações, também permite consultar antes, com intervalo mínimo de **30 segundos** entre consultas. Se uma consulta já estiver em andamento, os pedidos usam essa mesma consulta.

### Quatro estilos

![Estilos Card, Compacto, Barra e Dock](docs/images/estilos.png)

- **Card:** o painel completo, com tudo em destaque.
- **Compacto:** uma lista enxuta, ótima pra deixar por cima do jogo.
- **Barra:** tudo numa linha só, pra encostar na borda da tela.
- **Dock:** encaixado na barra de tarefas do Windows. É só arrastar o widget até ela.

### Três jeitos de arrumar o Card

![Card em Grade, Lista e Em pé](docs/images/arrumacao.png)

- **Grade:** dois quadros por linha. Se sobrar um sozinho, ele ocupa a linha inteira.
- **Lista:** um item embaixo do outro, com mais espaço pros detalhes.
- **Em pé:** estreito e comprido, perfeito pra lateral do monitor.

### Captura de tela

![Captura de tela com seta, texto, retângulo, desfoque e numeração](docs/images/captura.png)

- Abre com um atalho (**Print Screen** por padrão). É só arrastar pra escolher a área e ajustar pelas bordas.
- **10 ferramentas:** lápis, linha, seta, retângulo, retângulo cheio, círculo, marcador, texto, desfoque (pra esconder senha, chave e dado pessoal) e numeração de passos.
- 5 cores e espessura ajustável, com desfazer e refazer.
- **Copiar** com `Ctrl+C`, **salvar** com `Ctrl+S` ou **fixar na tela**, como uma janelinha que fica por cima de tudo.
- **Extrair texto:** selecione uma área com texto e abra uma prévia editável antes de copiar. Dá pra copiar tudo ou só o trecho selecionado. O reconhecimento funciona offline em português, inglês e espanhol, sem cadastro ou serviço pago. Letras pequenas, borradas ou com pouco contraste podem sair erradas; o app avisa pra revisar.
- Todo print copiado também vira um arquivo PNG na pasta de prints, pra você achar depois.
- **Últimos prints:** uma janelinha com os prints e vídeos mais recentes. Clique pra copiar de novo, arraste pra soltar direto no chat ou no e-mail, ou use o botão direito pra fixar, abrir, mostrar na pasta ou mandar pra lixeira.
- No Windows, dá pra usar o **`Win+Shift+S`** ou **`Ctrl+Win+Shift+S`** pra abrir a captura do UltraGMonitor no lugar da Ferramenta de Captura (opcional, na aba Atalhos). O atalho tem um ajudante próprio, funciona mesmo com os sensores parados e mostra seu estado nas configurações.
- A seleção abre em todos os monitores: escolha a área na tela que quiser. A barra de ferramentas começa só na tela principal e acompanha a seleção em outra tela, mantendo o modo de print ou vídeo e os ajustes escolhidos. Cada monitor mantém sua escala, inclusive com resoluções e tamanhos de texto diferentes. Esc fecha a captura em todas as telas.
- Por padrão, prints vão direto pra `Imagens\UGM_Image` e gravações pra `Vídeos\UGM_Video`, sem subpastas extras. Dá pra trocar cada pasta na aba Captura.

### Gravação de vídeo

![Gravando uma área da tela: escolher a área, ligar o microfone, gravar, parar e colar](docs/images/gravacao.gif)

- Escolha a área e grave com o **som do PC** e o **microfone**, ligando e desligando cada um na hora.
- Uma barra flutuante mostra o tempo e deixa pausar, continuar e parar.
- O vídeo vai pra pasta de vídeos em MP4 e **já fica copiado**: é só dar `Ctrl+V` no chat, no e-mail ou na issue.
- Os blocos de vídeo são gravados no disco durante a captura. Se houver uma interrupção, o arquivo `.partial.mp4` ou `.partial.webm` fica preservado e identificado em Últimos prints; a reprodução do arquivo parcial pode estar incompleta. O formato WebM é usado quando o MP4 não está disponível.
- O app avisa se não conseguiu captar o áudio do PC ou o microfone e diferencia vídeo salvo de vídeo copiado.

### Personalização

![O mesmo Card com cores e fontes diferentes](docs/images/cores.png)

- **16 fontes** e **10 cores de destaque**.
- **Prévia ao vivo** na aba Aparência, com as leituras atuais do PC. As fontes mostram exemplos de hora, porcentagem e temperatura; use **Ver todas as fontes** para expandir a lista.
- Tamanho de cada parte: relógio, espessura do relógio, data, clima e números.
- **Transparência do fundo**, que dá pra ajustar também direto na barra de edição do widget, sem abrir as configurações.
- **Fundo animado** com GIF, WebP, imagem ou vídeo (no Card e no Compacto).
- Cada estilo guarda o próprio tamanho.
- Você escolhe o que aparece: relógio, data, clima, FPS, CPU, GPU, RAM e SSD.
- Quer só a captura? Desligue o **Monitoramento**: o widget some e o app fica quietinho na bandeja, só com captura e gravação.

### Feito pra ficar por cima do jogo

- Funciona por cima de jogos em janela ou em tela cheia sem borda.
- O clique atravessa o widget, então ele nunca rouba o foco do jogo.
- Opcional: fica quase invisível quando você deixa o mouse parado em cima, pra ver o que está embaixo.
- Arraste pra qualquer canto de qualquer monitor e redimensione puxando o canto.

### Configurações

<table>
  <tr>
    <td><img src="docs/images/configuracoes.png" alt="Configurações no tema escuro, aba Aparência" /></td>
    <td><img src="docs/images/configuracoes-claro.png" alt="Configurações no tema claro, aba Sistema" /></td>
  </tr>
</table>

- Organizadas em abas: **Sistema, Captura, Conteúdo, Atalhos e Aparência**.
- **Tema** escuro, claro ou o mesmo do Windows.
- **Português, inglês e espanhol.** O idioma muda o app inteiro: widget, captura, bandeja, avisos e até o nome dos arquivos salvos.
- Todos os atalhos são configuráveis, e o app avisa se outro programa já usa a tecla.
- Avisa quando sai versão nova, com um botão pra baixar.

## Instalação

1. Baixe o `UltraGMonitor-Setup.exe` na página [Releases](../../releases).
2. Rode o instalador. Ele instala o app, o driver PawnIO (temperatura da CPU) e configura o UltraGMonitor pra abrir junto com o Windows.
3. Pronto: o widget aparece no canto da tela e o ícone fica na bandeja.

**Requisitos:** Windows 10 ou 11, 64 bits.

### Atualizando

Quando sai uma versão nova, o UltraGMonitor avisa com uma notificação do Windows e um item na bandeja. É só baixar o instalador novo e rodar por cima: não precisa desinstalar, e as suas configurações continuam do jeito que estavam.

> **Aviso do Windows:** o instalador ainda não tem assinatura digital. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo**. Com o Smart App Control ligado, o Windows bloqueia instaladores sem assinatura. A assinatura digital está nos planos.

### Permissão de administrador

O FPS e as temperaturas da CPU e do SSD precisam de admin. O app só pede quando você liga o FPS ou marca **Pedir admin ao abrir**, na aba Sistema. Sem admin, todo o resto funciona normalmente.

### Linux (beta)

Na página [Releases](../../releases) tem duas opções pra Linux, 64 bits:

- **`.deb`** pra Ubuntu, Linux Mint, Pop!_OS e outros derivados do Debian:
  ```bash
  sudo apt install ./UltraGMonitor-linux-amd64.deb
  ```
- **`.AppImage`** pra qualquer distribuição: dê permissão de execução e abra. No Ubuntu 24.04 ou mais novo, prefira o `.deb`, porque o sistema bloqueia o AppImage de apps Electron.

O que funciona no Linux: CPU (uso, clock, temperatura e consumo quando o sistema libera), GPU NVIDIA (com o driver da NVIDIA instalado) e AMD, RAM, discos, relógio, clima, captura de tela, últimos prints e gravação de vídeo. Nada disso precisa de driver extra.

O que ainda não tem:

- **FPS:** o PresentMon só existe no Windows. Está nos planos.
- **Dock na barra de tarefas** e **`Win+Shift+S`**: são coisas do Windows.
- **Som do PC na gravação:** pode não funcionar em todas as distribuições. O microfone funciona.

Funciona melhor em sessões **X11**, como o padrão do Linux Mint. No **Wayland**, como o padrão do Ubuntu:

- os atalhos do app só funcionam com ele em foco. Crie um atalho do sistema em Configurações → Teclado → Atalhos personalizados com o comando `ultragmonitor --capture`. Também valem `--record` e `--history`;
- se a `Print Screen` já for do sistema, troque o atalho do app ou desligue o do sistema.

No GNOME, o ícone na bandeja precisa da extensão **AppIndicator**, que já vem no Ubuntu.

## Atalhos

Todos podem ser trocados na aba **Atalhos**.

| Atalho padrão | Ação |
|---|---|
| `Print Screen` | Abrir a captura de tela |
| sem atalho | Gravar vídeo (defina o seu, ou use o botão de vídeo na captura) |
| sem atalho | Abrir os últimos prints (defina o seu, ou use a bandeja ou o botão na captura) |
| `Ctrl+Shift+H` | Destravar e travar o widget pra mover, redimensionar e trocar o estilo |
| `Ctrl+Shift+F` | Ligar e desligar o FPS |
| `Ctrl+Shift+O` | Mostrar e esconder o widget |

Dentro da captura:

| Tecla | Ação |
|---|---|
| `Ctrl+C` | Copiar o print |
| `Ctrl+S` | Salvar o print |
| `Ctrl+Z` / `Ctrl+Y` | Desfazer / refazer |
| `Enter` | Começar a gravar (no modo vídeo) |
| `Esc` | Cancelar |

## Privacidade

- Sem conta no UltraGMonitor, sem anúncio e sem telemetria.
- O clima usa o Open-Meteo. A busca por versão nova consulta o GitHub uma vez por dia e pode ser desligada na aba Sistema.
- Ao ligar **Uso das IAs**, o app também consulta os limites dos serviços selecionados usando as sessões locais: o Claude é consultado direto em `api.anthropic.com`, com o token do Claude Code; o Codex e o Antigravity são consultados pelas próprias ferramentas instaladas (`codex app-server` e `agy`), que falam com os servidores delas. Não envia prompts, não salva credenciais no UltraGMonitor e não repassa tokens para as telas.
- Prints e vídeos ficam só no seu computador.
- A extração de texto roda no próprio computador, com os arquivos de reconhecimento incluídos no app. Nenhuma imagem ou texto é enviado pra um servidor.
- As configurações ficam num arquivo local, na pasta de dados do app (`%APPDATA%\UltraGMonitor`).

## Como funciona

```mermaid
flowchart LR
    LHM["LibreHardwareMonitor<br/>e contadores do Windows"] --> Sensor
    PM["PresentMon<br/>(FPS)"] --> Sensor
    Sensor["Ajudante em C#"] -- "named pipe" --> App["Electron"]
    Meteo["Open-Meteo<br/>(clima)"] --> App
    App --> Widget["Widget"]
    App --> Captura["Captura e gravação"]
    App --> Config["Configurações"]
```

- **Electron** cuida das janelas, do visual, das configurações, da captura e da gravação.
- Um **ajudante em C#** (`sensor/`) lê os sensores com a LibreHardwareMonitorLib, os contadores de CPU e de disco do Windows, o FPS pelo PresentMon e tira o print da tela. Ele manda tudo pro Electron por um named pipe, uma linha de JSON por leitura.
- O ajudante só roda como admin quando precisa: pra ler o FPS e as temperaturas.
- No **Linux**, não tem ajudante: o próprio app lê o `/proc` e o `/sys` do sistema e, se tiver placa NVIDIA, o `nvidia-smi`.

### Estrutura do projeto

```
src/main/        processo principal: janelas, bandeja, atalhos, captura, gravação, clima e os sensores do Linux
src/preload/     ponte segura entre as telas e o processo principal
src/renderer/    as telas: widget, configurações, captura, gravação, últimos prints e avisos
sensor/          ajudante em C# que lê os sensores, o FPS e tira o print no Windows
keyboard/        ajudante independente do atalho de captura do Windows
scripts/         baixar dependências, compilar o ajudante, gerar ícones e o instalador
resources/       PresentMon, PawnIO e scripts do instalador
assets/          logo e ícones
```

## Rodando a partir do código

Precisa de **Node.js 20+** e do **.NET SDK 8+**.

```bash
npm install
npm run setup
npm start
```

O `npm run setup` baixa o PresentMon e o PawnIO e compila o ajudante em C#.

O ajudante do atalho de captura é compilado com `npm run build:keyboard`, incluído no setup e no instalador do Windows. Ele roda separado dos sensores e não precisa inicializar a leitura de hardware.

No Windows, `npm run atalho:teste` cria **UltraGMonitor (Teste)** no menu Iniciar. O executável abre o Electron diretamente nesta pasta do projeto: depois de salvar alterações no app, feche e abra pelo atalho para carregar o código novo, sem gerar outro instalador. Se mudar a pasta do projeto, rode o comando de novo. Alterações no ajudante em C# ainda precisam de `npm run build:sensor`.

`npm test` verifica os caminhos de sensores, permissões, RAM, captura, gravação, cotas das IAs e recuperação das configurações. `npm run test:ui` verifica as telas e grava um vídeo de teste com pausa, retomada e reprodução, sem abrir janelas visíveis. Os testes que abrem configurações e captura na área de trabalho só rodam na automação ou quando habilitados com `npm run test:ui -- --com-janelas`; não use essa opção durante jogos ou outras atividades. No Linux sem ambiente gráfico, use `xvfb-run -a npm run test:ui`.

Para testar **Uso das IAs** manualmente, abra o app pelo código ou pelo atalho de teste:

1. Ligue o recurso na aba **Uso das IAs**, selecione os serviços, confira o estado da conexão e use **Atualizar limites**. Serviços sem cotas devem continuar só na configuração; sem nenhuma cota válida, o painel fica escondido.
2. Alterne entre **Painel separado** e **Junto dos sensores** e confira **Completo**, **Compacto** e **Mini**. Troque **Consumido** por **Disponível** e confira os percentuais. Abra **Ver outros limites** quando disponível e teste a rolagem num Card ou Compacto pequeno.
3. No painel separado, ajuste a largura e a posição e reabra o app para conferir se foram mantidas. A altura deve acompanhar as cotas visíveis, inclusive ao abrir e fechar os outros limites.

A leitura real do Codex foi validada pelo `app-server` numa conta que informou somente a cota semanal; os testes de interface usam dados de teste para conferir também os demais limites e estados.

No Linux, basta o Node.js: rode `npm install` e `npm start`. Lá os sensores são lidos direto pelo app, sem o ajudante em C#.

Pra gerar o instalador:

```bash
npm run dist
```

No Windows sai o instalador `.exe`; no Linux, o `.AppImage` e o `.deb`. Tudo vai pra `dist/`. Pra regenerar os ícones depois de mexer em `assets/logo.svg` ou `assets/logo-mark.svg`, rode `npm run icons`.

### Publicando uma versão

As mudanças de cada versão ficam no [changelog](CHANGELOG.md). Atualize a versão do app e essa lista antes de criar a tag.

Ao criar uma tag `v*` (por exemplo, `v0.7.1`), o GitHub Actions testa e gera os instaladores do Windows e do Linux. A publicação só acontece quando os dois terminam, usando as notas da versão no changelog.

## Contribuindo

Contribuições são muito bem-vindas.

- **Encontrou um bug ou tem uma ideia?** Abra uma [issue](../../issues) contando a versão do Windows, o modelo da CPU e da GPU e o que aconteceu.
- **Quer traduzir pra outro idioma?** Os textos ficam em `src/renderer/shared/i18n.js`. Cada idioma é um dicionário que parte do texto em português.
- **Quer mexer no código?** Faça um fork, crie um branch e abra um pull request explicando o que mudou e por quê.

## Licença

Código sob a [GNU GPL v3.0](LICENSE). Você pode usar, estudar, modificar e redistribuir, desde que versões modificadas continuem abertas sob a mesma licença e mantenham o crédito ao autor original.

Copyright (C) 2026 Paulo Azevedo

## Nome e logo

O nome **UltraGMonitor** e o logo são de Paulo Azevedo e **não** estão cobertos pela GPL. Cópias e versões modificadas precisam usar outro nome e outro logo, e não podem se apresentar como o UltraGMonitor oficial.

## Créditos

- [LibreHardwareMonitor](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor) (MPL-2.0): leitura dos sensores
- [PresentMon](https://github.com/GameTechDev/PresentMon) (MIT), da Intel: medição de FPS
- [PawnIO](https://pawnio.eu/): driver de acesso ao hardware
- [Open-Meteo](https://open-meteo.com/): dados do clima
- [Electron](https://www.electronjs.org/): base do app
- [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0): reconhecimento de texto offline
- Fontes do [Google Fonts](https://fonts.google.com/) via [Fontsource](https://fontsource.org/)

---

<p align="center">Feito por <a href="https://github.com/bypauloazevedo">Paulo Azevedo</a>, pra quem vive entre o código e o jogo.</p>
