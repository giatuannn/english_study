# Little by little — English study

A small, static English study workspace divided into four focused pages:

- **Study** (`#study`): Paste a passage, listen to the passage or individual sentences, tap or search words for quick definitions + Cambridge Dictionary US links + pronunciation audio, save vocabulary to **Saved words**, and keep study notes.
- **Translate essay** (`#translate`): Translate English essays side-by-side and listen to the full essay out loud with adjustable speed.
- **Upload files** (`#upload`): Drag-and-drop or choose a PDF or DOCX to extract text in your browser and send it to Study or Translate.
- **Video link** (`#video`): Load a YouTube, Vimeo, or direct video link alongside its transcript or `.srt`/`.vtt` subtitle file and send the text to Study or Translate.

## Run it while learning

You can open `index.html` directly, or run a local HTTP server (recommended so YouTube embeds and PDF.js Web Workers work cleanly):

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. No build step or package installation is needed.

## Save and privacy

Your passage, saved words, notes, essay, translation, and video link/transcript are saved in the current browser using `localStorage`.

- **PDF & DOCX extraction** runs locally in your browser via PDF.js (`legacy` build with jsDelivr/unpkg fallback) and Mammoth; uploaded files are never sent to a server.
- **Word lookup** fetches quick definitions, phonetics, and pronunciation audio from the public Dictionary API (`api.dictionaryapi.dev`) and links directly to **Cambridge Dictionary US** (`dictionary.cambridge.org/us/`).
- **Audio** streams US English TTS MP3 audio for words, sentences, passages, and essays (with automatic fallback to browser `speechSynthesis` when offline and local voices are available).
- **Essay translation** sends text to the MyMemory translation API (anonymous limit: 5,000 characters/day, chunked below 500 bytes per request). Avoid translating private or sensitive text.

## Put it online

Deploy as a static site on GitHub Pages, Netlify, or Cloudflare Pages with the repository root as the publish directory and no build command.

## Current version limits

- Saved words, notes, and passages are stored only in the browser where they were entered.
- Automatic YouTube transcript fetching, scanned PDF OCR, and multi-device sync require a backend or later-phase libraries.
