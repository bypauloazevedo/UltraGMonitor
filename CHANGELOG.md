# Histórico de versões

## Em desenvolvimento

- Prints ficam direto em Imagens\UltraGMonitor e gravações em Vídeos\UltraGMonitor, sem subpastas extras. Pastas escolhidas manualmente continuam sendo respeitadas.
- Inicialização com o Windows da versão de teste aponta para a pasta do projeto, abrindo sempre o código atual sem uma janela de terminal.
- A posição considera a janela que continua na frente em cada monitor. Dar foco a um app em outra tela não faz o widget voltar para um jogo que ainda está coberto pelo Obsidian ou por outro programa.
- Pedido de administrador dos sensores aguarda a confirmação do Windows sem abrir pedidos repetidos enquanto a sessão está bloqueada. Cancelar a inicialização encerra o pedido pendente do app.
- Posição por jogo usa somente os executáveis cadastrados em Adicionar jogo; atividade de FPS não cadastra programas automaticamente. Abrir outro programa na tela do jogo recupera o desktop, preservando o perfil quando o jogo continua na outra tela.
- Movimentos automáticos do Windows, como reposicionar janelas ao mudar a configuração dos monitores, não sobrescrevem o lugar do desktop ou dos jogos. Só um arraste manual grava uma posição nova.
- Jogos identificados em primeiro plano continuam acompanhados mesmo quando não aparecem na enumeração de janelas. Restaurar o jogo recupera seu perfil, e a janela identificada é verificada diretamente ao usar outro monitor ou minimizar.
- Posição por jogo acompanha as janelas cadastradas em todos os monitores. Usar outro app em outra tela mantém a posição do jogo; cobrir o jogo com outro programa na mesma tela, minimizar ou fechar suas janelas recupera a referência do desktop, mesmo se o FPS ainda mostrar o processo anterior.
- Versão de teste usa uma pasta única de preferências, independente de como o app foi aberto, e recupera a configuração válida mais recente na primeira migração. Posição do desktop, perfis e opção de lembrar não se perdem ao reabrir pelo menu Iniciar.
- Desligar a posição por jogo mantém o widget onde está e interrompe as trocas automáticas, preservando a referência anterior do desktop até o próximo movimento manual.
- Menu rápido acompanha a largura do painel e preserva a posição dos sensores ao abrir e fechar. Coluna tem menos espaços e reúne hora, data e clima numa linha.
- Aparência mantém a prévia à esquerda e o Estilo à direita no topo, distribuindo as demais seções entre as colunas para aproveitar os espaços livres. Os controles mantêm seu lugar durante os ajustes contínuos.
- Arrastar logo ao entrar ou sair de um jogo salva no contexto correto, preservando separadamente a posição da área de trabalho e a de cada jogo.
- Compacto ganhou a opção Coluna: largura menor, nomes acima das leituras e hora junto da data, preservando a fonte e os tamanhos escolhidos.
- Nova opção Lembrar posição por jogo no Windows, desligada por padrão. Guarda o lugar do widget por executável, espera 2 segundos ao trocar de jogo e recupera a posição normal ao minimizar ou fechar o jogo.
- Os executáveis dos jogos são cadastrados nas configurações. Posições ficam salvas entre aberturas do app, sem mudar o estilo ou tamanho global do widget.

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
