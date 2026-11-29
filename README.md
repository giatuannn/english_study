# Little by little — English study

A small, static English study workspace. It lets you upload a PDF or DOCX, paste a passage, split text into sentences, look up a word, translate an English essay, and keep notes.

## Run it while learning

Open `index.html` in a browser. The first version uses plain HTML for the page, CSS for its appearance, and JavaScript for the interactive features. It does not need a build step or package installation.

## Save and privacy

The passage, essay, translation, and notes are saved in the current browser using `localStorage`. They stay on that device and browser; they are not synced to an account. PDF and DOCX extraction happens in the browser using PDF.js and Mammoth; the original file is not uploaded. PDF.js tries jsDelivr, unpkg, and a compatibility build as a fallback. Mammoth is loaded from jsDelivr when a DOCX is extracted. Word definitions are requested from the public Dictionary API when a word is selected. Essay text is sent to the MyMemory translation API when you request a translation. Its anonymous tier currently allows 5,000 characters per day, and each request is limited to 500 bytes; the app splits longer essays into smaller requests. Avoid translating private or sensitive text.

## Put it online

This project is a static website, so it can be deployed by connecting this repository to a static hosting service such as GitHub Pages, Netlify, or Cloudflare Pages. Set the published folder to the repository root. No build command is needed. The site becomes public at the host's URL; you can connect a custom domain later.

## Current version limits

- Notes and passages are stored only in the browser where they were entered.
- Dictionary lookup requires an internet connection and an available response from the public API.
- Scanned PDF OCR, accounts, and video transcript import are planned for later phases.
