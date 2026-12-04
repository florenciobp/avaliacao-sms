# Avaliação SMS BP 2.0 — BRASERV | Gerência de SMS

## Estado de homologação

Base de produção inspecionada em 04/12/2026: `73d6f6dc9e382288865fe630426a5b6c7796cc43`. O aplicativo, `/online/` e `/offline/` responderam HTTP 200. A rota online apresenta o acesso corporativo Apps Script. A rota offline encaminha para o aplicativo instalável no mesmo domínio. Resposta HTTP dos endereços públicos não certifica o login corporativo.

Na versão anterior, a interface começava vazia e falhas no carregamento do Service Worker podiam passar sem aviso. Essa lacuna foi corrigida na cópia de teste. A causa de cada ocorrência de tela preta em celulares reais continua por verificar. O código do Apps Script e a fonte de dados corporativa ficam fora deste repositório. A inspeção do editor confirmou rotinas de autenticação, validação e emissão de PDF. Foi criada uma cópia privada do código do Apps Script no Drive corporativo. A cópia cobre o código do projeto e não representa backup da base de dados, propriedades nem implantações.

## Arquitetura e fluxos

| Camada | Comportamento na cópia |
|---|---|
| Inicialização | Interface HTML original, com tela estática de abertura, tempo limite, nova tentativa, diagnóstico e acesso a página independente de recuperação. |
| Instalação e atualização | Manifest com identidade, escopo e caminhos preservados. Ícones dedicados para máscara e iOS. Cache de arquivos estáticos permitido por lista. Atualização por comando do usuário. |
| Sessão e armazenamento | E-mail e PIN validados pelo Apps Script. IndexedDB separado por conta, habilitado offline após vínculo verificado. Rascunhos e fila ficam no navegador. |
| Avaliação | Formulários, identificadores, etapas e opções originais. Atalho de vínculo da evidência ao requisito do Kit Ambiental. |
| Sincronização | Fila persistente com identificador estável, tentativa, erro e confirmação estruturada de recebimento. Execução em primeiro plano, no retorno da internet e sob solicitação. |
| Revisão | Regras e ações originais de autor e revisor chamam o Apps Script. |
| Relatórios | PDF integral pelo fluxo existente. Minuta PDF local com tópicos, requisitos, evidências, busca, situação, orientação, título, legendas, observações e prévia. |

```mermaid
flowchart TD
  A["Endereço do aplicativo"] --> B["Abertura e recuperação"]
  B --> C["Sessão e regional"]
  C --> D["Avaliação existente"]
  D --> E["Rascunho e fila local"]
  E --> F["Apps Script e base corporativa"]
  F --> G["Revisão e emissão"]
```

```mermaid
flowchart TD
  A["E-mail, PIN ou link pessoal"] --> B{"Validação Apps Script"}
  B -->|Confirmada| C["Perfil, permissões e regional"]
  C --> D["Conta vinculada ao IndexedDB"]
  B -->|Indisponível| E{"Vínculo anterior neste aparelho?"}
  E -->|Sim| D
  E -->|Não| F["Recuperar acesso quando conectado"]
```

```mermaid
flowchart TD
  A["Regional, unidade e formulário"] --> B["Preenchimento"]
  B --> C["Observações e evidências"]
  C --> D["Rascunho local"]
  D --> E["Validação e assinatura"]
  E --> F["Fila de envio"]
```

```mermaid
flowchart TD
  A["Fila persistente"] --> B["Sessão validada e envio com ID estável"]
  B --> C{"Servidor confirmou o ID?"}
  C -->|Sim| D["Atualizar registros e retirar da fila"]
  C -->|Não| E["Guardar erro e manter na fila"]
  E -->|Reconexão ou tentativa manual| B
```

```mermaid
flowchart TD
  A["Envio pelo autor"] --> B["Fluxo existente do Apps Script"]
  B --> C["Revisor e regional autorizados"]
  C --> D{"Decisão de revisão"}
  D -->|Validar| E["Emissão integral institucional"]
  D -->|Devolver| F["Correção pelo autor"]
  F --> A
```

```mermaid
flowchart TD
  A["Abrir avaliação autorizada"] --> B{"Tipo de PDF"}
  B -->|Integral| C["Emissão institucional existente"]
  B -->|Personalizado| D["Escolher requisitos, filtros e fotografias"]
  D --> E["Configurar e pré-visualizar"]
  E --> F["Baixar minuta PDF local"]
```

## Instalação, recuperação e relatórios

- **Android.** Acessar a aplicação pelo Chrome ou Samsung Internet. Usar o botão **Instalar** se aparecer ou a opção de instalação no menu do navegador. A apresentação varia por navegador e aparelho.
- **iPhone e iPad.** Abrir pelo Safari, tocar em **Compartilhar**, escolher **Adicionar à Tela de Início** e, quando disponível, ativar **Abrir como app web**. Abrir pela tela inicial e fazer a preparação online com a própria conta. O armazenamento do aplicativo pode ser separado do Safari.
- **Atualização e recuperação.** Abrir **Aplicativo e diagnóstico**, consultar pendências e versão e usar **Tentar novamente** ou **Atualizar**. A página independente `recovery.html` também oferece a rota corporativa online. Manter o dispositivo conectado até o recebimento confirmar.
- **Desinstalação.** Consultar fila, sincronizar e aguardar confirmação. Remover pelo sistema operacional. No iPhone ou iPad, manter pressionado o ícone e verificar **Remover app** ou **Apagar marcador**. A ausência desse comando pode depender das restrições de Tempo de Uso ou gestão do aparelho. Nunca limpar dados do site com registros pendentes.
- **Minuta do Kit Ambiental.** Abrir a avaliação original, escolher **PDF personalizado**, selecionar **Meio Ambiente · Kit Ambiental** e marcar os requisitos e fotos pertinentes. Conferir a prévia e baixar. Fotos antigas sem vínculo inequívoco continuam disponíveis no histórico, mas ficam fora de recortes por requisito. A avaliação integral conserva seu status e seu fluxo de emissão.
- **Administração.** A versão de teste usa a configuração administrativa já existente. Novos controles de dispositivos, convites, modelos e auditoria dependem do backend de homologação.

## Segurança e condições para ativação

O Service Worker permite cache apenas dos recursos estáticos listados. A sessão não é registrada no diagnóstico e o código não adiciona PINs nem segredos ao repositório. O Apps Script continua responsável por confirmar permissões e retornos. A leitura do código encontrou proteção do PIN por HMAC, limitação de tentativas por conta e registro de confirmações por identificador de envio. É preciso validar em uma cópia isolada o escopo por conta e operação dessas confirmações, a revogação, os controles por regional e a idempotência efetiva quando há interrupção após gravar.

Dados legados da base local `avsms_off` foram preservados em sua base original. O sistema não os atribui automaticamente a uma conta. É necessária uma migração validada por titularidade antes de implantar em aparelhos com pendências legadas. Uma sessão offline previamente validada pode perder validade no servidor enquanto o aparelho estiver desconectado. IndexedDB pode ser removido pelo sistema operacional.

Ainda faltam avaliação direcionada autorizada, emissão oficial personalizada e sua trilha de auditoria, filtros e editor ampliados, indicadores baseados na metodologia oficial, configurações reutilizáveis, área administrativa nova e homologação com base corporativa isolada. O recorte local omite percentuais globais e é identificado como minuta, inclusive quando a avaliação original está validada.

## Matriz de testes

| Cenário | Resultado |
|---|---|
| Resposta HTTP das três URLs existentes | Aprovado. Resposta HTTP 200; login real fora desse teste. |
| Tela inicial, cadastro de cache, volta offline e link pessoal com dados de teste | Aprovado em Chromium automatizado. |
| Autenticação simulada e consulta do registro fictício | Aprovado em Chromium automatizado. |
| Recorte do Kit Ambiental, seleção de um requisito e fotografia vinculada, filtro de não conformidade e prévia | Aprovado em testes automatizados com dados fictícios. |
| PDF gerado com foto selecionada e identificação de minuta parcial, origem, versão e aprovação | Aprovado com extração de texto do arquivo PDF. |
| Exclusão de tópicos alheios ao recorte e preservação do registro de origem | Aprovado nos testes automatizados. |
| Fila mantém a mesma chave após retorno incompleto e remove o item após confirmação | Aprovado com backend simulado em Chromium. |
| Motor oficial integral, revisão, permissões reais, idempotência e confirmação após interrupção no servidor | Não executado com backend de homologação. |
| Diretivas completas de composição, modelos, auditoria, compartilhamento, impressão e volume de fotos | Não executado. Vários recursos ainda pendentes. |
| PDF offline em dispositivo físico, instalação, atualização e desinstalação assistida | Não executado em dispositivos físicos. |
| WebKit automatizado | Não executado. Ambiente sem bibliotecas de sistema requeridas. |

### Casos de PDF solicitados

| Nº | Cenário | Resultado |
|---:|---|---|
| 1 | Emissão integral pelo modelo institucional | Não executado. |
| 2 | Recorte exclusivo do Kit Ambiental | Aprovado com dados fictícios. |
| 3 | Seleção de um requisito | Aprovado em teste automatizado do PDF. |
| 4 | Seleção de múltiplos tópicos | Não executado. |
| 5 | Exclusão de tópicos alheios | Aprovado por comparação da saída. |
| 6 | Filtro de não conformidades | Aprovado em Chromium. |
| 7 | Filtro de conformidades | Não executado. |
| 8 | Filtro de pendências | Não executado. |
| 9 | Seleção de foto específica | Aprovado em teste automatizado. |
| 10 | Alteração de título pela interface | Não executado. |
| 11 | Reordenação das seções | Não executado. Recurso pendente. |
| 12 | Alteração de fotos por página | Não executado na interface. O exemplo usa duas por página. |
| 13 | Emissão resumida | Não executado. |
| 14 | Emissão detalhada | Aprovado para a minuta com requisitos, observações e fotografias. |
| 15 | Prévia antes de emitir | Aprovado em Chromium. |
| 16 | Indicadores parciais com metodologia institucional | Não executado. Recurso pendente. |
| 17 | Indicadores globais da emissão integral | Não executado. |
| 18 | Identificação de abrangência parcial | Aprovado no PDF de teste. |
| 19 | Preservação da avaliação de origem | Aprovado em teste de não mutação. |
| 20 | Emissão no Android | Não executado em aparelho físico. |
| 21 | Emissão no iPhone | Não executado em aparelho físico. |
| 22 | Emissão offline após abrir o registro | Aprovado em Chromium com dados fictícios. Reabertura em aparelhos físicos ainda pendente. |
| 23 | Compartilhamento do arquivo | Não executado. |
| 24 | Impressão | Não executado. |
| 25 | Reutilização de modelo salvo | Não executado. Recurso pendente. |
| 26 | Controle de acesso na emissão oficial | Não executado no servidor. |
| 27 | Identificação de documento não oficial | Aprovado para a minuta, inclusive a partir de avaliação validada. |
| 28 | Recuperação de configuração de emissão anterior | Não executado. Recurso pendente. |
| 29 | Grandes volumes de fotografias | Não executado. |
| 30 | Rastreabilidade do PDF | Origem, versão e status aprovados no teste. Registro oficial de emissão pendente. |

O exemplo do Kit Ambiental usa avaliação e imagens demonstrativas. O modelo integral continua na ação original de emissão institucional. A saída dessa ação depende do backend.

### Compatibilidade

| Plataforma | Situação |
|---|---|
| Chromium em Linux | Interação web e cache testados por automação. |
| Chrome/Edge desktop físicos, Samsung Chrome/Samsung Internet, Motorola, Xiaomi/Redmi, POCO, Realme, ASUS | Não homologados em aparelho físico. |
| Safari no iPhone e no iPad | Não homologados em aparelho físico. |

## Controle de versão e rollback

Antes de publicar em produção, confirmar a fila legada por titularidade, vincular ambiente Apps Script de teste e realizar a homologação física e corporativa. O diretório de produção deve continuar vindo da branch `main` até a aprovação. Backup Git anterior à evolução verificado no commit-base e na referência local `backup/avaliacao-sms-pre-2-0`. Esse backup cobre o repositório, enquanto o Apps Script e os dados corporativos exigem backup independente por administrador autorizado.

Em homologação, reverter apenas os commits da branch de teste se houver regressão. Após eventual publicação aprovada, reverter os commits da versão sem reescrever histórico, incrementar o nome do cache e verificar a ativação do Service Worker. Manter IndexedDB e pendências intactos. Se houver alteração futura de backend, voltar à versão de implantação previamente identificada preservando a mesma URL quando aplicável e verificar uma avaliação fictícia ponta a ponta antes de retomar uso normal.

## Arquivos

`index.html`, `manifest.webmanifest`, `sw.js`, `recovery.html`, dois ícones maskable, `modules/boot.js`, `modules/reports.js`, jsPDF e licença MIT, testes em `tests/`.
