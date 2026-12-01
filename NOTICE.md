# Avisos de terceiros

O Questlist usa dados e obras de terceiros sob as licenças abaixo. Fonte nova: confira a licença antes e registre aqui e no `DECISIONS.md` (V6 §0).

## Base de exercícios (`data/exercicios/`, tabela `exercises`)

### exercises-dataset, de Hasan Emir Yıldırım

<https://github.com/hasaneyldrm/exercises-dataset> — usados: nome, parte do corpo, músculo-alvo, sinergistas, equipamento e instruções (inglês e espanhol). **Não** usamos as imagens nem as animações, que são © Gym visual (<https://gymvisual.com/>) e têm licença própria.

```
MIT License

Copyright (c) 2026 Hasan Emir Yıldırım

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### free-exercise-db, de yuhonas

<https://github.com/yuhonas/free-exercise-db> — Unlicense (domínio público). Usados os dados técnicos (nível, mecânica, força, músculos, categoria) e, desde 24/10/2026, **as fotos** (duas por exercício, posição inicial e final), reduzidas e servidas pelo Questlist (bucket `exercise-photos`, `scripts/exercicios/fotos.mjs`). A ressalva sobre a origem (V6 §14.1) continua registrada; o dono decidiu usar as fotos pela licença (D247). As instruções dela continuam de fora; onde não havia instrução livre, os passos foram escritos pelo nosso modelo local.

### Traduções

Os nomes em português e espanhol e as instruções em português foram escritos para o Questlist (uma parte pelo modelo local Qwen, na máquina do dono, o resto pelo Claude), reescrevendo o sentido, não traduzindo frase a frase. Os exercícios que vieram sem instruções ganharam passos curtos escritos do zero nos três idiomas.

## Mapa muscular (`src/lib/gym/body-paths.json`)

### MuscleMap, de Melih Colpan

<https://github.com/melihcolpan/MuscleMap> — usados os contornos do corpo (frente e costas, figuras masculina e feminina) em SVG, convertidos por `scripts/musclemap/gerar.mjs`, só os músculos principais e as partes do corpo que não são músculo; o desenho é nosso, com as cores do tema.

```
MIT License

Copyright (c) 2026 Melih Colpan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Código QR (`src/lib/qr.ts`)

### qrcode-generator, de Kazuhiko Arase

<https://github.com/kazuhikoarase/qrcode-generator> — biblioteca (pacote npm) que monta o QR do link das automações (CT4) no próprio aparelho. Licença MIT. "QR Code" é marca registrada da DENSO WAVE INCORPORATED.

```
Copyright (c) 2009 Kazuhiko Arase

URL: http://www.d-project.com/

Licensed under the MIT license:
  http://www.opensource.org/licenses/mit-license.php
```

## Previsão do tempo e busca de cidade (ESCOPO_V18, Edge Function `weather`)

### Open-Meteo

<https://open-meteo.com/> — previsão do tempo pela API pública (uso gratuito, não comercial; ver o V18-2 no `docs/PENDENTES.md` antes de cobrar plano ou exibir anúncio). Dados sob a licença **Creative Commons Attribution 4.0 International (CC-BY 4.0)**, <https://creativecommons.org/licenses/by/4.0/>. A atribuição aparece no rodapé da previsão ("Dados: Open-Meteo.com", com link) e no artigo `30-clima` da Ajuda.

### GeoNames

<https://www.geonames.org/> — a busca de cidade do Open-Meteo (Geocoding API) usa os dados do GeoNames, sob a licença **CC-BY 4.0**. A atribuição aparece na busca de cidade e na previsão ("Busca de cidade: GeoNames") e na Ajuda.
