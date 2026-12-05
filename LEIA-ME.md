# Minha Parte

App para dividir a conta do restaurante: fotografe a nota, cada um marca o que consumiu e o app calcula quanto cada pessoa paga, já com a taxa de serviço. Também envia o resumo para o WhatsApp, com a chave Pix.

Roda inteiro no navegador do celular: não tem servidor, não precisa de conta e a foto da nota não sai do aparelho.

No ar em https://minhaparte.iasmim.dev (Firebase Hosting, projeto `minha-parte-0101`). Código em https://github.com/Kischi/minha-parte.

## Como colocar no ar (grátis)

O app é um site estático: basta publicar **todos os arquivos desta pasta juntos**, sem mudar nomes.

**Opção 1: Netlify Drop (mais fácil, sem cadastro técnico)**
1. Acesse https://app.netlify.com/drop
2. Arraste a pasta inteira `minha-parte` para a página.
3. Pronto: o Netlify gera um link. Dá para trocar o nome do site nas configurações.

**Opção 2: GitHub Pages**
1. Crie um repositório no GitHub e envie todos os arquivos desta pasta.
2. Em *Settings → Pages*, escolha a branch `main` e a pasta `/ (root)`.
3. O link fica `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

**Opção 3: Firebase Hosting (é onde o app está hoje)**
1. Instale as ferramentas: `npm install -g firebase-tools` e depois `firebase login`, com a conta Google dona do projeto.
2. Dentro da pasta `minha-parte`, rode `firebase deploy --only hosting`.

A pasta já traz o `firebase.json` (o que publicar e por quanto tempo cada arquivo fica em cache) e o `.firebaserc` (projeto `minha-parte-0101`). Para publicar em outro projeto, troque o nome no `.firebaserc`.

O Firestore (banco de dados) não é necessário: as contas ficam salvas no próprio celular. Ele só seria útil numa versão futura em que todos da mesa marcam a mesma conta, cada um no seu celular.

Importante: abrir o `index.html` direto do computador (dando dois cliques) não funciona para a leitura da foto. O app precisa estar num endereço `http(s)://`.

## Instalar como app no celular

- **iPhone (Safari):** botão de compartilhar → *Adicionar à Tela de Início*.
- **Android (Chrome):** menu ⋮ → *Adicionar à tela inicial* (ou *Instalar app*).

O ícone e o nome "Minha Parte" já vêm configurados.

## Funciona sem internet

O `sw.js` (service worker) guarda o app no aparelho na primeira visita. Depois disso ele abre mesmo sem sinal, o que ajuda dentro de restaurante.

- O leitor de notas (motor + modelos, cerca de 24 MB) é guardado na primeira leitura. Quando o app está instalado na tela de início, ele é baixado em segundo plano logo depois de abrir, para já estar pronto na hora da conta.
- Com internet, o app sempre busca a versão mais nova da tela; sem internet (ou se a rede demorar mais de 3 segundos), usa a cópia guardada.
- O leitor reserva (Tesseract) vem de fora e só fica guardado depois de ter sido usado uma vez.

## Publicar uma versão nova

1. Altere os arquivos e rode `firebase deploy --only hosting`.
2. Não precisa mexer no `sw.js` para mudanças no `index.html`: da próxima vez que alguém abrir o app com internet, já vem a versão nova.
3. Só se trocar o motor ou os modelos (`ort*`, `pp-*`, `por.wasm`): aumente o número em `MODELS` no `sw.js` (de `mp-models-v1` para `mp-models-v2`), para os aparelhos baixarem os arquivos novos.

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O app inteiro (telas, visual e lógica), em HTML, CSS e JavaScript |
| `manifest.webmanifest`, `icon-*.png` | Nome e ícone quando instalado na tela inicial |
| `icon.svg` | Desenho original do ícone; os PNGs são gerados a partir dele (não é publicado) |
| `sw.js` | Service worker: faz o app abrir sem internet e guarda o leitor de notas no aparelho |
| `firebase.json`, `.firebaserc` | Configuração do Firebase Hosting (não são publicados) |
| `ort.wasm.min.js`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm` | ONNX Runtime Web: o motor que roda o leitor de notas no navegador |
| `pp-det.wasm` | Modelo PaddleOCR PP-OCRv5 que encontra as linhas de texto na foto |
| `pp-rec.wasm` | Modelo PaddleOCR PP-OCRv5 latino que lê as letras (com acentos do português) |
| `pp-dict.txt` | Lista de caracteres do modelo latino |
| `por.wasm` | Dicionário de português do leitor reserva (Tesseract) |

Os modelos têm a extensão `.wasm` só para facilitar a hospedagem; por dentro são arquivos ONNX / traineddata normais.

## Como a leitura funciona

1. **PaddleOCR PP-OCRv5** (leitor principal) encontra e lê cada linha da nota no próprio celular.
2. O app junta nome e preço, entende quantidades ("7,99 X 3 = 23,97"), taxa de serviço, couvert e total.
3. Confere tudo: preço × quantidade = total de cada linha, e a soma contra o subtotal/total impresso. Quando bate, aparece **"✓ Confere com a nota"**.
4. Se a soma não fechar, o **Tesseract.js** (leitor reserva, baixado de cdn.jsdelivr.net) dá uma segunda opinião e o app fica com a leitura mais coerente.

No primeiro uso o celular baixa cerca de 24 MB (motor + modelos); depois ficam guardados no aparelho pelo service worker.

A opção de leitura pelo Claude só existe quando o app é aberto dentro do claude.ai; neste pacote ela fica desligada automaticamente, sem afetar nada.

## Dados e privacidade

As contas ficam salvas só no navegador de cada pessoa (localStorage). Nada é enviado para servidor.

## Licenças de terceiros

- PaddleOCR / modelos PP-OCRv5: Apache-2.0 (PaddlePaddle / Baidu)
- ONNX Runtime Web: MIT (Microsoft)
- Tesseract.js: Apache-2.0; dados de idioma tessdata: Apache-2.0
