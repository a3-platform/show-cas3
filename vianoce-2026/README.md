# Vianoce 2026

Zdroj vianočných videí pre prihlasovaciu obrazovku A3.

Release v3 je archívny film (44s). Zimné zábery z rokov 1945 a 1950 vystrieda operátor SAGE z roku 1956, v jeho obrazovke sa rozsvieti A3 a film skončí pozdravom. Release v2 je samotná animácia A3 s darčekmi a snehom (32s).

| Súbor | Čo robí |
|---|---|
| `src/vianoce.js` | vianočná animácia A3 (sneh, darčeky, hviezda, pozdrav), stavia na `src/a3-release.js` z login animácie |
| `render.mjs` | animácia v2 do `dist/show-cas3.mp4` |
| `film/zostav.py`, `film/film.js`, `film/render.mjs` | archívny film v3 |
| `zvuk/generuj.py` | hudba cez ElevenLabs |
| `zdroje.md` | archívne filmy a licencie |

Archívne filmy (`archiv/raw/`) ani médiá v repe nie sú. Odkazy na ne sú v `zdroje.md`, hotové videá sú v releases.

Postup pre v3: `npm i playwright-core`, stiahnuť filmy podľa `zdroje.md` do `archiv/raw/`, potom `python film/zostav.py prep`, `python zvuk/generuj.py`, `node film/render.mjs` a `python film/zostav.py mux`. Treba ffmpeg a Chromium headless shell od Playwright.
