# Curl para Ulanzi Studio

[![Available on Ulanzi Community Store](https://raw.githubusercontent.com/narlei/ulanzicommunitystore/main/docs/badges/ulanzi-community-store.svg)](https://ulanzicommunitystore.narlei.com)

Plugin para o **Ulanzi Studio** (Ulanzi Deck D200 e compatíveis) que executa comandos **curl** quando você aperta o botão. Serve para qualquer webhook ou API HTTP: Voice Monkey (Alexa), Home Assistant, IFTTT, Node-RED, n8n, Discord...

O botão mostra o resultado: enviando… · ✓ OK / código HTTP · ✗ motivo do erro (HTTP 401, SEM CONEXÃO, TIMEOUT...).

## Botões

- **Executar curl** — um comando por botão.
- **Curl múltiplo** — até três comandos no mesmo botão: **1 clique**, **2 cliques** e **segurar**. Ótimo para liga/desliga num botão só. A resposta mostra também qual gesto foi reconhecido.
  - *Segurar* dispara assim que passa o tempo configurado (0,3 s a 1,5 s), sem precisar soltar.
  - Só existe espera pelo segundo clique se houver comando de 2 cliques; sem ele, o clique dispara na hora.
  - Se a versão do Ulanzi Studio não enviar os eventos de tecla, o botão funciona como 1 clique.

## Configuração de cada botão

| Campo | O que faz |
|---|---|
| **Título** | Texto no botão |
| **Comando** (ou **1 clique / 2 cliques / segurar**) | Um comando curl completo ou só a URL. Pode colar com várias linhas e aspas (formatos bash, cmd e PowerShell, inclusive o "Copy as cURL" do navegador) |
| **Ícone** | 16 ícones prontos (lâmpada, tomada, TV, casa, música, sino...) em 9 cores, ou uma imagem do seu computador |
| **Tempo limite** | Quanto esperar a resposta (padrão 20 s) |
| **Testar** | Executa o comando na hora e mostra o código HTTP e a resposta |

Exemplo com o Voice Monkey:
```
curl "https://api-v2.voicemonkey.io/trigger?token=SEU_TOKEN&device=luz-sala"
```

O comando é executado direto pelo `curl.exe` do Windows, **sem passar pelo cmd ou PowerShell**: variáveis, pipes e redirecionamentos não funcionam, só as opções do próprio curl. O comando fica salvo só no seu computador, e o log do plugin (`curl-plugin.log`) registra apenas o título, o host e o resultado, nunca o comando (que pode ter tokens).

## Requisitos

- Windows 10/11 (o `curl.exe` já vem com o Windows)
- Ulanzi Studio 2.1.4 ou mais novo

## Instalação

Pela [Ulanzi Community Store](https://ulanzicommunitystore.narlei.com), ou manualmente:

1. Baixe o `br.com.meyrx.ulanzi.curl.ulanziPlugin.zip` da [última release](https://github.com/joaomeira/pluginCurlUlanzi/releases/latest).
2. Extraia a pasta `br.com.meyrx.ulanzi.curl.ulanziPlugin` (com esse nome exato) para:
   ```
   %APPDATA%\Ulanzi\UlanziDeck\Plugins   ```
3. Feche o Ulanzi Studio pela bandeja do Windows e abra de novo.
4. Arraste o botão **Executar curl** da categoria **Curl** para o seu deck.

O zip da release já vem com as dependências. Se usar o código direto do repositório, rode `npm install` dentro de `br.com.meyrx.ulanzi.curl.ulanziPlugin`.

## Desenvolvimento

O plugin fica em `br.com.meyrx.ulanzi.curl.ulanziPlugin/`:

- `plugin/app.js` — serviço principal (eventos do Ulanzi e desenho dos botões)
- `plugin/curl.js` — lê o comando colado e executa o curl
- `plugin/icons.js` — ícones e estados em SVG
- `property-inspector/request/` e `multi/` — telas de configuração (código comum em `common.js` / `common.css`)

Teste sem o Ulanzi real (precisa de Node.js e `npm install` dentro de `br.com.meyrx.ulanzi.curl.ulanziPlugin/`):
```
node dev/mock.mjs
```
Sobe um servidor HTTP e um Ulanzi falsos, aperta os botões em vários cenários e confere os resultados. Os SVGs de cada etapa vão para `dev/shots/`.

Para instalar a versão do repositório no seu Ulanzi Studio:
```
powershell -ExecutionPolicy Bypass -File dev\deploy.ps1
```
Depois reinicie o Ulanzi Studio.

`node dev/store-images.mjs` gera as imagens da loja em `resources/`.

### Publicar uma versão nova

Suba o `Version` no `manifest.json` e faça push na `main`. O GitHub Actions cria a release `vX.Y.Z` com o zip, e a loja pega a atualização sozinha.

## Créditos

- `plugin/ulanzi-api/` e `libs/` são cópias do [UlanziDeck Plugin SDK](https://github.com/UlanziTechnology/UlanziDeckPlugin-SDK), licenciado sob Apache 2.0 (licença incluída nessas pastas).
- [ws](https://github.com/websockets/ws) (MIT).
