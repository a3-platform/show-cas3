# Zdroje a licencie, vianočný film A3

Film `dist/show-cas3.mp4` má 44s a 1920 × 1080. Archívne zábery pochádzajú z troch filmov Prelinger Archives na Internet Archive. Všetky tri majú v metadátach archívu licenciu Public Domain Mark (http://creativecommons.org/licenses/publicdomain/). Prelinger na https://www.panix.com/~footage/prelarch.html píše, že túto licenciu má len časť filmov, preto som filmy bez nej, napríklad New York Is a Christmas Wonderland alebo vianočné domáce filmy, nepoužil.

| Súbor | Film | Zdroj | Licencia |
|---|---|---|---|
| `archiv/raw/PlayInTheSno.mpeg` | Play in the Snow (1945), Encyclopaedia Britannica Films | https://archive.org/details/PlayInTheSno | Public Domain Mark |
| `archiv/raw/PatheNew1950.mpeg` | Pathe News Christmas with Their Cameramen and Crews 'Round the World (1950) | https://archive.org/details/PatheNew1950 | Public Domain Mark |
| `archiv/raw/OnGuard1956.mp4` | On Guard! The Story of SAGE (asi 1956), IBM | https://archive.org/details/OnGuard1956 | Public Domain Mark |

Zábery, vstupné body a časy vo filme sú v `film/zostav.py` (zoznam `SHOTS`). Titulky a logo Warner Pathe ani logo IBM v použitých úsekoch nie sú.

Hudbu `zvuk/hudba_vianoce.mp3` vygeneroval 08.12.2026 skript `zvuk/generuj.py` cez ElevenLabs `music_v1` v účte CHZB. Použitie sa riadi podmienkami ElevenLabs.

Animácia A3 (`src/vianoce.js`, `src/a3-release.js`) je vlastné dielo CHZB. Písma Sora, IBM Plex Sans a IBM Plex Mono majú licenciu SIL Open Font License 1.1.
