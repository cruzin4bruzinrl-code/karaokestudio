# KaraokeStudio

Karaoke-app (PWA) som tar bort sången ur vilken låt som helst och lägger texten i takt. Allt körs i webbläsaren och sparas på telefonen.

## Gränssnitt
`immersiv.js` och `immersiv.css` är det nya gränssnittet med tre utseenden: Rösterna, Textarket och Banden. Motorn ligger i `index.html`. Det gamla gränssnittet finns kvar under Mer.

## AI-modeller
Hämtas en gång från Hugging Face: Kim Vocal 2 (sång, på grafikkort), UVR-MDX-NET 9703 (sång, på processor), UVR KARA 2 (huvudsång/kör), Whisper base (textsynk).

## Driftsätt gratis på Cloudflare Pages
1. dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git → välj `karaokestudio`.
2. Build command: tomt. Build output directory: `/`. Spara och deploya.

Varje ny push uppdaterar appen automatiskt.

Typsnitt: Archivo, Caveat, Familjen Grotesk och Barlow Condensed (SIL Open Font License, se `fonts/`).

Ordlistor i `lex/` (de 40 000 vanligaste orden per språk, för autokorrigering): [FrequencyWords](https://github.com/hermitdave/FrequencyWords) av Hermit Dave, CC BY-SA 4.0, byggda på OpenSubtitles.
