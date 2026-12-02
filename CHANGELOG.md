# Histórico de versões

## Em desenvolvimento

- Lateral das IAs só abre com o mouse parado na borda por cerca de 0,25 s, sem abrir ao usar a barra de rolagem de uma janela maximizada. Com a lateral recolhida, a checagem do mouse fica mais espaçada (100 ms em vez de 40 ms).
- Lateral das IAs sai de cena quando um jogo ou vídeo ocupa a tela inteira no mesmo monitor e volta recolhida ao sair da tela cheia.
- Consultas automáticas das IAs pausam com a tela bloqueada, o PC em suspensão ou o widget escondido, e fazem uma leitura nova ao voltar.
- Sessão vencida do Claude Code aparece como "Sessão vencida · abra o Claude Code para renovar", sem enviar o token vencido e sem parecer conta desconectada.
- Botão Consumido/Disponível alterna com um clique simples. O segundo clique de um duplo clique é ignorado.
- Previsão de fim da cota: quando o ritmo atual esgota a cota de 5 horas ou semanal antes da renovação, aparece "Neste ritmo, acaba às…".
- O Codex recebe a versão real do app, e os testes de leitura do Codex e da lateral passam também no Linux.
- O card de detalhes das IAs fecha ao retirar o mouse, inclusive após clicar nos controles. A lateral recolhida mostra uma faixa de 4 pixels na cor de destaque.
- Corrigida a abertura do card de consumo ao passar o mouse sobre uma IA na lateral. O card informa sua altura mesmo enquanto está escondido e reaparece ao voltar com o mouse.
- No modo Lateral, os detalhes mostram o nome e o logo da IA no topo, a cota do período e o tempo até a renovação. Quando uma consulta falha, um relógio no logo indica a leitura salva e os detalhes mostram o horário da última consulta bem-sucedida.
- Nos modos Mini e Lateral, o número e o símbolo de porcentagem ficam centralizados em um anel mais fino. Valores como 100% e 39,5% usam dígitos mais compactos para deixar espaço entre o texto e o anel.
- Corrigida a sobra preta da barra recolhida: a janela lateral agora tem fundo transparente e faixa na cor de destaque. A detecção do cursor funciona pelo app mesmo com outra janela em foco; abertura imediata, detalhes alinhados ao topo da barra e sem tooltip duplicado sobre o conteúdo.
- Barra lateral das IAs recolhe quando o mouse sai e reaparece ao passar sobre a borda. Entrar nos detalhes cancela o recolhimento; navegação pelo teclado mantém os controles acessíveis. Logos originais dos aplicativos substituem as siglas.
- Corrigida a descoberta do Codex instalado pela Microsoft Store, usando o registro do pacote em vez de listar a pasta protegida WindowsApps. O caminho é renovado quando a instalação muda. Entrar aproveita uma sessão já conectada e mostra progresso e falha nas configurações.
- Corrigido o percentual decimal do Mini para valores como 39,5% e 99,9% caberem dentro dos círculos, preservando a precisão e os alertas.
- Modo Lateral para as cotas, com borda esquerda ou direita, posição própria e círculos separados por período. Passar o mouse sobre uma IA abre seus detalhes ao lado sem tomar foco; sair recolhe após uma pequena espera. Clique ou Enter permite navegar pelos detalhes com teclado, e Escape recolhe quando o painel recebe o teclado. A barra e os detalhes usam janelas do tamanho do conteúdo, sem uma área invisível bloqueando os outros aplicativos.
- Painel separado das IAs reúne título, botão Consumido/Disponível e engrenagem na mesma linha. Removidos o nome do programa e o rodapé com Atualizar e horário da leitura; consulta automática e atualização manual nas configurações continuam disponíveis.
- Alertas das cotas deixam a porcentagem em negrito e mudam o fundo da barra ou do círculo para amarelo acima de 80% consumido e vermelho acima de 90%, mantendo o preenchimento na cor do serviço. Valem nos três estilos e no modo Disponível, sem alertas em leituras ausentes ou vencidas.
- Botão Consumido/Disponível no topo das cotas alterna com duplo clique, mantém a escolha salva e acompanha as configurações nos três estilos. Clique simples do mouse mantém o modo; Enter e Espaço permitem alternar pelo teclado.
- Cotas das IAs têm cores por serviço: Codex verde, Claude laranja e Gemini azul, incluindo rótulos e círculos do Mini. O grupo compartilhado Claude/GPT do Antigravity fica laranja, sem dividir sua cota. Porcentagens continuam sinalizando consumo alto.
- Barras das IAs ficam uma embaixo da outra por padrão, com opção Lado a lado nas configurações. Nome e grupo usam a largura do painel nos estilos Completo e Compacto. O painel separado recebe cliques, a engrenagem abre direto Uso das IAs e Ver outros limites expande as cotas. Configurações informam o intervalo automático de 2 minutos e a pausa mínima de 30 segundos entre consultas manuais.
- Uso das IAs tem aba própria nas configurações, com painel separado ou integrado ao Card e ao Compacto. O painel separado mantém posição própria, permite ajustar a largura e adapta a altura às cotas visíveis, preservando o estilo e a posição do monitoramento, incluindo a Dock.
- Estilos Completo, Compacto e Mini para as cotas. Mini mostra gráficos circulares separados de 5 horas e semanal, com percentuais. A escolha entre Consumido (padrão) e Disponível (100 menos o percentual usado) vale para os três estilos.
- Limites de 5 horas e semanal ficam sempre visíveis quando informados pelo serviço; Ver outros limites abre a visão completa, incluindo cotas específicas de modelos, sem somar percentuais. Leituras ausentes e vencidas não são mostradas como consumo zero.
- Serviços sem conta ou leitura de cotas ficam ocultos no painel; estado da conexão e login continuam na aba Uso das IAs. Sem nenhuma cota válida, a janela de IA fica escondida.
- Seção integrada das IAs tem rolagem dentro da área disponível do Card e do Compacto, para alcançar as cotas mesmo num widget pequeno.
- Consulta das sessões locais do Codex e Claude Code. Antigravity usa o CLI oficial agy para ler as cotas reais de Gemini e dos outros grupos, com janelas de 5 horas e semanal separadas e sem enviar mensagens para modelos. A leitura foi validada no Windows com a sessão já conectada do aplicativo. O servidor local continua como alternativa para versões antigas quando o CLI não está instalado. As configurações mostram o estado de cada conexão, sem guardar credenciais no UltraGMonitor.
- Widget mantém o ícone oficial e não cria um botão extra na barra de tarefas ao liberar cliques, abrir o menu rápido ou voltar da captura, inclusive na versão de teste.

## 0.7.1 — 2026-11-28

### Correções

- Removida a função Lembrar posição por jogo, incluindo a opção nas configurações, o cadastro de executáveis e o acompanhamento de janelas pelo sensor.
- O widget mantém a posição escolhida manualmente ao abrir, minimizar ou trocar de jogo. Configurações antigas da função removida são ignoradas, preservando a posição manual e as preferências do FPS.
- O medidor de FPS continua funcionando. Prints seguem em Imagens\UGM_Image e vídeos em Vídeos\UGM_Video, direto nessas pastas.

### Downloads e compatibilidade

- **Windows 10/11, 64 bits:** `UltraGMonitor-Setup.exe`. Instale por cima da versão anterior para manter as configurações.
- **Ubuntu, Mint e derivados do Debian:** `UltraGMonitor-linux-amd64.deb`.
- **Outras distribuições Linux:** `UltraGMonitor-linux-x86_64.AppImage`.

Os executáveis do Windows continuam sem assinatura digital. O Linux continua em beta, com as limitações de FPS, Dock, atalhos no Wayland e áudio do PC.

[Todas as mudanças desde a 0.7.0](https://github.com/bypauloazevedo/UltraGMonitor/compare/v0.7.0...v0.7.1)

## 0.7.0 — 2026-11-28

### Correções e melhorias

- Prints ficam direto em Imagens\UGM_Image e gravações em Vídeos\UGM_Video, sem subpastas extras. Pastas escolhidas manualmente continuam sendo respeitadas.
- Compacto ganhou a opção Coluna: largura menor, nomes acima das leituras e hora, data e clima na mesma linha, preservando a fonte e os tamanhos escolhidos.
- Menu rápido acompanha a largura do painel e preserva a posição dos sensores ao abrir e fechar, com menos espaços no modo Coluna.
- Aparência mantém a prévia à esquerda e o Estilo à direita no topo, distribuindo as demais seções entre as colunas. Os controles mantêm seu lugar durante os ajustes contínuos.
- Versão de teste usa uma pasta única de preferências e recupera a configuração válida mais recente na primeira migração. As preferências são preservadas ao reabrir pelo menu Iniciar.
- Inicialização com o Windows da versão de teste aponta para a pasta do projeto, abrindo sempre o código atual sem uma janela de terminal.
- Pedido de administrador dos sensores aguarda a confirmação do Windows sem abrir pedidos repetidos enquanto a sessão está bloqueada. Cancelar a inicialização encerra o pedido pendente do app.
- Movimentos automáticos do Windows, como reposicionar janelas ao mudar a configuração dos monitores, não sobrescrevem o lugar salvo. Só um arraste manual grava uma posição nova.

- A opção experimental de posição por jogo desta versão foi retirada na 0.7.1.

### Downloads e compatibilidade

- **Windows 10/11, 64 bits:** `UltraGMonitor-Setup.exe`. Instale por cima da versão anterior para manter as configurações.
- **Ubuntu, Mint e derivados do Debian:** `UltraGMonitor-linux-amd64.deb`.
- **Outras distribuições Linux:** `UltraGMonitor-linux-x86_64.AppImage`.

Capturas antigas continuam nos locais anteriores; esta atualização muda o destino padrão dos novos arquivos. Os executáveis do Windows continuam sem assinatura digital. O Linux continua em beta, com as limitações de FPS, Dock, atalhos no Wayland e áudio do PC.

[Todas as mudanças desde a 0.6.0](https://github.com/bypauloazevedo/UltraGMonitor/compare/v0.6.0...v0.7.0)

## 0.6.0 — 2026-11-06

### Correções e melhorias

- Prévia ao vivo preserva sua tela ao redimensionar o widget, reorganizar as colunas ou trocar de aba. Os controles mantêm o foco e a prévia não pode alterar as dimensões da janela do widget.
- Win+Shift+S ganhou um ajudante próprio, separado dos sensores, com recuperação automática e estado do atalho nas configurações. Ctrl+Win+Shift+S também abre a captura quando a opção está ligada.
- A mesma sessão de captura permite selecionar uma área em qualquer monitor, preservando a escala e a imagem de cada tela. Esc encerra a sessão em todas as telas.
- A captura mostra uma única barra de ferramentas: começa na tela principal e acompanha a seleção em outro monitor, preservando o modo de print ou vídeo e os ajustes das ferramentas.
- Compacto mostra hora, data e clima no topo, antes dos monitoramentos.
- Monitoramentos do Compacto usam linha única, nomes maiores e uso junto da temperatura ou memória, com a fonte configurada para o Monitor. A largura acompanha os nomes do hardware.
- Últimos prints permite redimensionar e maximizar a janela, guarda tamanho e posição e adapta a grade ao espaço disponível.
- Comando `npm run atalho:teste` cria um executável no menu Iniciar ligado ao código atual do projeto, com o ícone oficial e sem depender de uma pasta interna do ambiente de desenvolvimento.
- Compacto preserva os nomes e valores completos e mantém os textos dos botões de estilo legíveis no menu de edição.
- Menu rápido recupera os cliques na setinha e no Pronto ao sair da captura, inclusive depois de vários cancelamentos seguidos. O menu aberto é preservado.
- Nova captura limpa a seleção anterior e aguarda o novo quadro antes de aparecer, evitando a piscada da área marcada no print anterior.
- Painel lateral continua visível ao tirar um print, inclusive quando ele faz parte da área capturada.
- Configurações recuperam o foco e os controles após copiar, salvar ou cancelar uma captura. Voltar às configurações encerra a seleção que estava por cima.
- Captura aguarda o carregamento da janela, libera os atalhos ao perder o foco e se recupera de falhas sem deixar o painel escondido ou uma janela bloqueando a tela.
- Falha na captura preserva o foco das configurações ao descartar as janelas temporárias, sem ativar o app sobre um jogo em primeiro plano.
- Widget preserva a janela ativa do app ao mudar sua interação para a captura; o retorno de foco durante a preparação não cancela a seleção antes de ela aparecer.
- Testes locais não abrem janelas visíveis por padrão. Verificações que usam a área de trabalho exigem ativação explícita.

### Downloads e compatibilidade

- **Windows 10/11, 64 bits:** `UltraGMonitor-Setup.exe`. Instale por cima da versão anterior para manter as configurações.
- **Ubuntu, Mint e derivados do Debian:** `UltraGMonitor-linux-amd64.deb`.
- **Outras distribuições Linux:** `UltraGMonitor-linux-x86_64.AppImage`.

Os executáveis do Windows ainda não têm assinatura digital. O Controle Inteligente de Aplicativos pode bloquear componentes do app; esta versão não desativa nem altera a proteção do Windows. O Linux continua em beta, com as limitações de FPS, Dock, atalhos no Wayland e áudio do PC.

[Todas as mudanças desde a 0.5.0](https://github.com/bypauloazevedo/UltraGMonitor/compare/v0.5.0...v0.6.0)

## 0.5.0 — 2026-11-05

### Novidades

- **Extrair texto de imagens:** reconhecimento offline em português, inglês e espanhol, com prévia editável. Dá pra copiar tudo ou só o trecho selecionado, sem enviar imagens pra um servidor e sem serviço pago.
- **Revisão do reconhecimento:** aviso de baixa confiança, tratamento de fundos ilustrados e uma leitura extra com contraste para revisar palavras incertas. Nomes e números reconhecidos recebem verificações antes de uma substituição.
- **Prévia ao vivo da aparência:** veja as leituras atuais do PC enquanto ajusta o widget e compare amostras das fontes antes de escolher.

### Melhorias

- Sensores mostram quando a leitura está carregando, interrompida ou desatualizada. A temperatura explica quando falta permissão, driver ou suporte do hardware.
- Reconexão dos sensores preserva a permissão de administrador quando ela já foi concedida.
- Gravação salva os blocos durante a captura. Se houver uma interrupção, mantém o arquivo parcial e identifica essa situação em Últimos prints.
- Avisos de áudio deixam claro quando o som do PC ou o microfone não está sendo gravado.
- Últimos prints carrega os arquivos sem bloquear a janela e reaproveita miniaturas já lidas.
- Widget ganhou ajustes de contraste, alertas de uso persistente e pausa das atualizações visuais quando fica escondido.
- Configurações usam gravação atômica, cópia de segurança e validação dos valores, com aviso quando não é possível salvar.

### Correções

- Configurações aguardam a tela carregar antes de aparecer, evitando a janela preta na abertura.
- Cursor de mover fica restrito à área que permite arrastar o widget, inclusive quando aparece Reiniciar sensores.
- Ferramentas da captura aparecem assim que ela abre. Copiar, salvar, fixar, extrair texto e gravar ficam disponíveis depois de selecionar a área.
- Prévia de texto libera os atalhos normais de edição e mantém o print ao voltar à captura.
- Cópia e salvamento de prints e vídeos confirmam o resultado e mostram mensagens diferentes quando só parte da operação funciona.

### Downloads

- **Windows 10/11, 64 bits:** `UltraGMonitor-Setup.exe`. Rode por cima da versão anterior para manter as configurações.
- **Ubuntu, Mint e derivados do Debian:** `UltraGMonitor-linux-amd64.deb`.
- **Outras distribuições Linux:** `UltraGMonitor-linux-x86_64.AppImage`. No Ubuntu 24.04 ou mais novo, prefira o `.deb`.

O Linux continua em beta, com limitações de atalhos no Wayland, áudio do PC e sem FPS ou Dock. Fontes desenhadas, letras pequenas ou borradas ainda podem causar erros no reconhecimento de texto; confira a prévia antes de copiar.

[Todas as mudanças desde a 0.4.0](https://github.com/bypauloazevedo/UltraGMonitor/compare/v0.4.0...v0.5.0)

## 0.4.0 — 2026-11-04

- Primeiros downloads para Linux em `.deb` e `.AppImage`.
- Janela Últimos prints com os 30 prints e vídeos mais recentes, cópia, arrastar e soltar, fixação e ações sobre os arquivos.
- Pastas de prints e vídeos configuráveis e opção de salvar automaticamente os prints copiados.
- Atalho opcional `Win+Shift+S` para abrir a captura do app no Windows.
- Opção de desligar o monitoramento e usar só captura e gravação.
- RAM do Windows corrigida para mostrar a memória física, sem somar o arquivo de paginação.

[Notas da 0.4.0](https://github.com/bypauloazevedo/UltraGMonitor/releases/tag/v0.4.0)

## 0.3.0 — 2026-11-02

- Instalação e atualização pelo winget.
- Ajustes de transparência das letras e das linhas do estilo Compacto.
- Melhorias no atalho de cópia da captura, na alça e na transparência do widget.

[Notas da 0.3.0](https://github.com/bypauloazevedo/UltraGMonitor/releases/tag/v0.3.0)

## 0.2.0 — 2026-11-01

- Aviso quando existe uma versão nova disponível.

[Notas da 0.2.0](https://github.com/bypauloazevedo/UltraGMonitor/releases/tag/v0.2.0)

## 0.1.0 — 2026-11-01

- Primeira versão pública do UltraGMonitor.

[Notas da 0.1.0](https://github.com/bypauloazevedo/UltraGMonitor/releases/tag/v0.1.0)
