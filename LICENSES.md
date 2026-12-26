# Llicències

La [llicència MIT](LICENSE) val **només** per al codi i els dibuixos del projecte. Tota la resta té la seva.

| Què | On | Llicència | Ús comercial |
|---|---|---|---|
| Codi i dibuixos | tot el que no surt més avall | MIT | Sí |
| Àudios de Matxa-TTS | `audio/lloros/{neus,ramon,biel,remei}` | Condicions de Matxa-TTS v2 | **No** |
| Àudios de Piper en català | `audio/lloros/{montse,cisco}`, `audio/fx/xivarri-bucle.mp3` | CC BY-SA 3.0 ES | Vegeu la nota |
| La sala feta amb Piper (103 àudios) | `audio/cor` i `audio/public`, els que a `tools/tria.json` tenen `motor` `cant` o `es` | CC BY-SA 3.0 ES; cinc respostes en castellà, CC0 (davefx) i CC BY 3.0 (sharvard) | Vegeu la nota |
| La sala feta amb Matxa-TTS (36 àudios) | els que hi tenen `motor` `matxa` | Condicions de Matxa-TTS v2 | **No** |
| Frases en castellà | repartides entre els lloros i la sala | CC0 (davefx) i CC BY 3.0 (sharvard) | La del grup on són |
| Efectes | la resta d'`audio/fx` | Fets per ordinador amb `tools/efectes.py`, sense gravacions: MIT | Sí |
| Lletra Alfa Slab One | `fonts/` | [SIL OFL 1.1](fonts/OFL.txt) | Sí, no per separat |
| Dites | `data/dites.json` | Tradició popular | Vegeu més avall |

**Per fer-ho fàcil: no feu servir cap àudio d'aquest repositori amb finalitats comercials.**

## Veus

Totes són sintètiques. Els personatges són inventats i no imiten cap persona real.

- **Matxa-TTS v2** (`BSC-LT/matxa-tts-v2-ca-multiaccent-graphemes`), © 2025 AI Institute, Barcelona Supercomputing Center (projecte ILENIA). [Llicència](https://huggingface.co/BSC-LT/matxa-tts-v2-ca-multiaccent-graphemes/blob/main/LICENSE.md): només usos acadèmics, de recerca i sense ànim de lucre; no reclama drets sobre el resultat, però en prohibeix, entre altres coses, l'ús per discriminar o per fer-se passar per algú. L'ús comercial s'ha de pactar amb els artistes de veu: bsc-lt@bsc.es i lafrescaproduccions@gmail.com. El model no és en aquest repositori. Inclou el vocoder [alVoCat](https://huggingface.co/projecte-aina/alvocat-vocos-22khz), © 2024 Language Technologies Unit, Barcelona Supercomputing Center, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.ca).
- **Piper, `upc_ona` i `upc_pau`** (`rhasspy/piper-voices`, models amb llicència MIT), entrenades amb els corpus FestCat (Antonio Bonafonte, Sergio Oller i altres) de la Universitat Politècnica de Catalunya, [CC BY-SA 3.0 ES](https://creativecommons.org/licenses/by-sa/3.0/es/deed.ca). Canvis: to, ritme, eco i nivell.
- **Piper, `davefx`**: dades de `OHF-Voice/voice-datasets`, CC0.
- **Piper, `sharvard`**: Vincent Aubanel, María Luisa García Lecumberri i Martin Cooke, *The Sharvard Corpus*, [Edinburgh DataShare](https://datashare.ed.ac.uk/handle/10283/574), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/deed.ca). Canvis: to, ritme i nivell.
- **Model de partida** d'`upc_ona` (medium) i `sharvard`: entrenat amb [Hi-Fi TTS](https://www.openslr.org/109/) (Bakhturina i altres, 2021; veu de Cori Samuel), CC BY 4.0.

Nota: CC BY-SA és la llicència dels corpus, i no està clar que l'àudio que fa un model entrenat amb aquests corpus n'hereti les condicions. Per prudència, citem sempre l'origen i els de la Montse, l'avi Cisco i el xivarri es comparteixen igual. A la sala cada àudio és fet amb un sol motor, i una prova ho vigila.

## Dites

Són tradició popular i no en reclamem cap dret. Cada una porta a `data/dites.json` les pàgines on s'ha llegit; la llista és a [Crèdits](https://remena-lloro.cmos486.es/credits/). D'aquelles pàgines només se n'han recollit les dites i les respostes, no els articles, que són dels seus autors.
