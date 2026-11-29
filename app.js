const passageInput = document.querySelector('#passage-input');
const notesInput = document.querySelector('#notes-input');
const studyButton = document.querySelector('#study-button');
const sentenceList = document.querySelector('#sentence-list');
const sentenceCount = document.querySelector('#sentence-count');
const wordResult = document.querySelector('#word-result');
const passageStatus = document.querySelector('#passage-status');
const notesStatus = document.querySelector('#notes-status');
const essayInput = document.querySelector('#essay-input');
const targetLanguage = document.querySelector('#target-language');
const translateButton = document.querySelector('#translate-button');
const usePassageButton = document.querySelector('#use-passage-button');
const translationOutput = document.querySelector('#translation-output');
const translationStatus = document.querySelector('#translation-status');
const copyTranslationButton = document.querySelector('#copy-translation-button');
const documentInput = document.querySelector('#document-input');
const documentName = document.querySelector('#document-name');
const extractDocumentButton = document.querySelector('#extract-document-button');
const documentResult = document.querySelector('#document-result');
const useDocumentButton = document.querySelector('#use-document-button');

let selectedDocumentFile = null;
let extractedDocumentText = '';

const storageKeys = {
  passage: 'little-by-little:passage',
  notes: 'little-by-little:notes',
  essay: 'little-by-little:essay',
  translation: 'little-by-little:translation',
  targetLanguage: 'little-by-little:target-language',
};

passageInput.value = localStorage.getItem(storageKeys.passage) ?? '';
notesInput.value = localStorage.getItem(storageKeys.notes) ?? '';
essayInput.value = localStorage.getItem(storageKeys.essay) ?? '';
targetLanguage.value = localStorage.getItem(storageKeys.targetLanguage) ?? 'vi';
const savedTranslation = localStorage.getItem(storageKeys.translation);
if (savedTranslation) {
  translationOutput.textContent = savedTranslation;
  copyTranslationButton.disabled = false;
}
if (passageInput.value.trim()) renderSentences(passageInput.value);

essayInput.addEventListener('input', () => {
  localStorage.setItem(storageKeys.essay, essayInput.value);
  clearSavedTranslation('Essay changed. Translate again to update the result.');
});

targetLanguage.addEventListener('change', () => {
  clearSavedTranslation('Target language changed. Translate again to update the result.');
});

usePassageButton.addEventListener('click', () => {
  essayInput.value = passageInput.value;
  localStorage.setItem(storageKeys.essay, essayInput.value);
  clearSavedTranslation('Passage copied. Translate it when you’re ready.');
  essayInput.focus();
});

translateButton.addEventListener('click', translateEssay);

copyTranslationButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(translationOutput.textContent);
    translationStatus.textContent = 'Translation copied to clipboard.';
  } catch {
    translationStatus.textContent = 'Copy failed. Select the translation text and copy it manually.';
  }
});

documentInput.addEventListener('change', () => {
  selectedDocumentFile = documentInput.files?.[0] ?? null;
  extractedDocumentText = '';
  useDocumentButton.hidden = true;
  extractDocumentButton.disabled = !selectedDocumentFile;
  if (!selectedDocumentFile) {
    documentName.textContent = 'No file chosen · 15 MB maximum';
    showDocumentMessage('PDF and DOCX text is processed on your device. Scanned PDFs need selectable text; OCR is not included yet.');
    return;
  }
  documentName.textContent = `${selectedDocumentFile.name} · ${formatFileSize(selectedDocumentFile.size)}`;
  showDocumentMessage('Ready to extract. The document file will stay on your device.');
});

extractDocumentButton.addEventListener('click', extractDocument);

useDocumentButton.addEventListener('click', () => {
  if (!extractedDocumentText) return;
  passageInput.value = extractedDocumentText;
  essayInput.value = extractedDocumentText;
  localStorage.setItem(storageKeys.passage, extractedDocumentText);
  localStorage.setItem(storageKeys.essay, extractedDocumentText);
  renderSentences(extractedDocumentText);
  passageStatus.textContent = 'Document text loaded and saved in this browser.';
  clearSavedTranslation('Document text loaded. Translate it when you’re ready.');
  document.querySelector('#passage-heading').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

let passageSaveTimer;
passageInput.addEventListener('input', () => {
  passageStatus.textContent = 'Saving…';
  clearTimeout(passageSaveTimer);
  passageSaveTimer = setTimeout(() => {
    localStorage.setItem(storageKeys.passage, passageInput.value);
    passageStatus.textContent = 'Saved in this browser.';
  }, 350);
});

studyButton.addEventListener('click', () => {
  const text = passageInput.value.trim();
  if (!text) {
    passageInput.focus();
    passageStatus.textContent = 'Paste a passage first, then we can study it.';
    return;
  }
  localStorage.setItem(storageKeys.passage, passageInput.value);
  passageStatus.textContent = 'Saved in this browser.';
  renderSentences(text);
  sentenceList.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

let notesSaveTimer;
notesInput.addEventListener('input', () => {
  notesStatus.textContent = 'Saving…';
  clearTimeout(notesSaveTimer);
  notesSaveTimer = setTimeout(() => {
    localStorage.setItem(storageKeys.notes, notesInput.value);
    notesStatus.textContent = 'Saved in this browser.';
  }, 350);
});

function renderSentences(text) {
  const sentences = text.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
  sentenceCount.textContent = String(sentences.length);
  if (!sentences.length) {
    sentenceList.innerHTML = '<div class="empty-state"><span aria-hidden="true">✳</span><p>We couldn’t find a sentence in that passage.</p></div>';
    return;
  }

  sentenceList.replaceChildren(...sentences.map((sentence, index) => {
    const row = document.createElement('article');
    row.className = 'sentence-item';
    const number = document.createElement('span');
    number.className = 'sentence-number';
    number.textContent = String(index + 1);
    number.setAttribute('aria-label', `Sentence ${index + 1}`);
    const words = document.createElement('div');
    words.className = 'sentence-text';
    for (const part of sentence.split(/(\s+)/)) {
      if (/^\s+$/.test(part)) {
        words.append(document.createTextNode(part));
      } else if (part) {
        const word = document.createElement('button');
        word.type = 'button';
        word.className = 'word-button';
        word.textContent = part;
        word.setAttribute('aria-label', `Look up ${part}`);
        word.addEventListener('click', () => lookUpWord(part));
        words.append(word);
      }
    }
    row.append(number, words);
    return row;
  }));
}

function clearSavedTranslation(message) {
  localStorage.removeItem(storageKeys.translation);
  localStorage.removeItem(storageKeys.targetLanguage);
  translationOutput.replaceChildren(Object.assign(document.createElement('p'), {
    className: 'output-placeholder',
    textContent: 'Your translation will appear here.',
  }));
  copyTranslationButton.disabled = true;
  translationStatus.textContent = message;
}

function formatFileSize(size) {
  return size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function showDocumentMessage(message, kind = 'muted') {
  const paragraph = document.createElement('p');
  paragraph.className = kind;
  paragraph.textContent = message;
  documentResult.replaceChildren(paragraph);
}

function getDocumentExtension(file) {
  const match = file.name.toLowerCase().match(/\.([^.]+)$/);
  if (match) return match[1];
  if (file.type === 'application/pdf') return 'pdf';
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  return '';
}

async function loadMammoth() {
  if (window.mammoth?.extractRawText) return window.mammoth;
  const sources = [
    'https://cdn.jsdelivr.net/npm/mammoth@1.13.0/mammoth.browser.min.js',
    'https://unpkg.com/mammoth@1.13.0/mammoth.browser.min.js',
  ];
  let lastError;

  for (const src of sources) {
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(new Error('Could not load the DOCX reader. Check your internet connection and try again.'));
        };
        document.head.append(script);
      });
      if (window.mammoth?.extractRawText) return window.mammoth;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error('The DOCX reader did not start. Please try again later.');
}

async function extractDocxText(file) {
  const buffer = await file.arrayBuffer();
  const header = new Uint8Array(buffer.slice(0, 4));
  const isZip = header[0] === 0x50 && header[1] === 0x4b;
  if (!isZip) {
    throw new Error('This file does not appear to be a valid DOCX document. If it is an older .doc file, save it as .docx first.');
  }

  const mammoth = await loadMammoth();
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    return result.value;
  } catch (error) {
    const message = error?.message || '';
    if (/central directory|zip|corrupted|word\/document\.xml/i.test(message)) {
      throw new Error('This DOCX file could not be read. Make sure it is a valid, unencrypted .docx document.');
    }
    throw error;
  }
}

async function extractDocument() {
  if (!selectedDocumentFile) return;
  const file = selectedDocumentFile;
  const extension = getDocumentExtension(file);
  if (extension === 'doc') {
    showDocumentMessage('Legacy .doc files are not supported. Save the file as .docx and try again.', 'document-error');
    return;
  }
  if (!['pdf', 'docx'].includes(extension)) {
    showDocumentMessage('Choose a PDF or DOCX file.', 'document-error');
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showDocumentMessage('This file is over the 15 MB limit. Choose a smaller document.', 'document-error');
    return;
  }
  if (file.size === 0) {
    showDocumentMessage('This file is empty. Choose another document.', 'document-error');
    return;
  }

  extractDocumentButton.disabled = true;
  useDocumentButton.hidden = true;
  showDocumentMessage('Reading your document in this browser…');
  try {
    const rawText = extension === 'docx'
      ? await extractDocxText(file)
      : await extractPdfText(file);

    const text = rawText.replace(/\u0000/g, '').trim();
    if (!text) {
      throw new Error(extension === 'pdf'
        ? 'No selectable text was found. This may be a scanned PDF; OCR is not included yet.'
        : 'No text was found in this DOCX file.');
    }
    if (text.length > 100000) {
      throw new Error('This document contains over 100,000 characters. Upload a shorter document or paste one section at a time.');
    }

    extractedDocumentText = text;
    showDocumentMessage(`Text extracted from ${file.name} · ${text.length.toLocaleString()} characters. You can now send it to sentence study and translation.`, 'document-success');
    useDocumentButton.hidden = false;
  } catch (error) {
    extractedDocumentText = '';
    showDocumentMessage(error.message || 'Could not read this file. Make sure it is a valid PDF or DOCX.', 'document-error');
  } finally {
    extractDocumentButton.disabled = false;
  }
}

function extractPageText(items) {
  let result = '';
  let previous = null;

  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const text = item.str;
    if (previous && text) {
      const prevY = previous.transform?.[5];
      const currY = item.transform?.[5];
      const fontHeight = Math.abs(item.transform?.[3] || item.height || 12);
      const sameLine = typeof prevY === 'number' && typeof currY === 'number'
        ? Math.abs(currY - prevY) <= fontHeight * 0.5
        : true;

      if (!sameLine && !result.endsWith('\n')) {
        result += '\n';
      } else if (sameLine && !result.endsWith('\n') && !/\s$/.test(result) && !/^\s/.test(text)) {
        const prevEndX = (previous.transform?.[4] ?? 0) + (previous.width ?? 0);
        const currX = item.transform?.[4] ?? prevEndX;
        if (currX - prevEndX > fontHeight * 0.15) {
          result += ' ';
        }
      }
    }
    result += text;
    if (item.hasEOL && !result.endsWith('\n')) {
      result += '\n';
    }
    if (text) previous = item;
  }

  return result
    .replace(/\uFB00/g, 'ff')
    .replace(/\uFB01/g, 'fi')
    .replace(/\uFB02/g, 'fl')
    .replace(/\uFB03/g, 'ffi')
    .replace(/\uFB04/g, 'ffl')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractPdfText(file) {
  const fileBytes = new Uint8Array(await file.arrayBuffer());
  const readers = [
    {
      name: 'PDF.js 6',
      module: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.mjs',
      worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/pdf.worker.mjs',
      cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/cmaps/',
      standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/standard_fonts/',
    },
    {
      name: 'PDF.js CDN backup',
      module: 'https://unpkg.com/pdfjs-dist@6.5.438/legacy/build/pdf.mjs',
      worker: 'https://unpkg.com/pdfjs-dist@6.5.438/legacy/build/pdf.worker.mjs',
      cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
      standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/standard_fonts/',
    },
    {
      name: 'PDF.js 5 fallback',
      module: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/legacy/build/pdf.mjs',
      worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/legacy/build/pdf.worker.mjs',
      cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/cmaps/',
      standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.149/standard_fonts/',
    },
  ];
  let lastError;

  for (let readerIndex = 0; readerIndex < readers.length; readerIndex += 1) {
    const reader = readers[readerIndex];
    let loadingTask;
    let pdf;
    try {
      showDocumentMessage(`Loading ${reader.name} (${readerIndex + 1} of ${readers.length})…`);
      // Clear any cached fake worker from a previous PDF.js version before importing another build.
      delete globalThis.pdfjsWorker;
      const pdfjs = await import(reader.module);
      pdfjs.GlobalWorkerOptions.workerSrc = reader.worker;
      loadingTask = pdfjs.getDocument({
        data: fileBytes.slice(),
        cMapUrl: reader.cMapUrl,
        cMapPacked: true,
        standardFontDataUrl: reader.standardFontDataUrl,
      });
      pdf = await loadingTask.promise;
      if (pdf.numPages > 250) throw new Error('This PDF has more than 250 pages. Choose a shorter document.');

      const pages = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        showDocumentMessage(`Reading PDF page ${pageNumber} of ${pdf.numPages}…`);
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const pageText = extractPageText(content.items);
        if (pageText) pages.push(pageText);
      }
      return pages.join('\n\n');
    } catch (error) {
      if (error?.name === 'PasswordException') {
        throw new Error('This PDF is password-protected. Unlock it first and try again.');
      }
      if (error?.name === 'InvalidPDFException' || error?.name === 'MissingPDFException' || error?.name === 'FormatError') {
        throw new Error('This file does not appear to be a valid PDF document.');
      }
      if (error?.message?.includes('more than 250 pages')) {
        throw error;
      }
      lastError = error;
    } finally {
      if (typeof loadingTask?.destroy === 'function') {
        await loadingTask.destroy().catch(() => {});
      } else if (typeof pdf?.destroy === 'function') {
        await pdf.destroy().catch(() => {});
      }
    }
  }

  throw new Error(`PDF reader could not open this file: ${lastError?.message || 'loading failed'}. Check your connection and try again.`);
}

function splitTranslationChunks(text, maxBytes = 430) {
  const encoder = new TextEncoder();
  const bytes = (value) => encoder.encode(value).length;
  const chunks = [];
  let current = '';
  const flush = () => {
    if (current) chunks.push(current);
    current = '';
  };
  const appendPiece = (piece) => {
    if (bytes(current + piece) > maxBytes) flush();
    if (bytes(piece) <= maxBytes) {
      current += piece;
      return;
    }
    // Keep even unusually long unbroken strings below the provider's request limit.
    let fragment = '';
    for (const character of piece) {
      if (bytes(fragment + character) > maxBytes) {
        current += fragment;
        flush();
        fragment = '';
      }
      fragment += character;
    }
    current += fragment;
  };

  const sentences = text.match(/[^.!?]+(?:[.!?]+(?:\s+|$)|$)/gu) ?? [text];
  for (const sentence of sentences) {
    if (bytes(sentence) <= maxBytes) {
      appendPiece(sentence);
      continue;
    }
    flush();
    const words = sentence.match(/\S+\s*/gu) ?? [sentence];
    for (const word of words) appendPiece(word);
  }
  flush();
  return chunks;
}

async function translateEssay() {
  const essay = essayInput.value.trim();
  if (!essay) {
    essayInput.focus();
    translationStatus.textContent = 'Paste an essay first, then translate it.';
    return;
  }

  const chunks = splitTranslationChunks(essay);
  const language = targetLanguage.value;
  const languageName = targetLanguage.options[targetLanguage.selectedIndex].text;
  translationOutput.textContent = '';
  copyTranslationButton.disabled = true;
  translateButton.disabled = true;
  document.querySelector('.translate-card').classList.add('is-translating');
  let translated = '';

  try {
    for (let index = 0; index < chunks.length; index += 1) {
      translationStatus.textContent = `Translating part ${index + 1} of ${chunks.length}…`;
      const parameters = new URLSearchParams({ q: chunks[index], langpair: `en|${language}` });
      const response = await fetch(`https://api.mymemory.translated.net/get?${parameters}`);
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error('The translation service returned an unreadable response. Please try again later.');
      }
      if (!response.ok || Number(result.responseStatus) !== 200) {
        throw new Error(result.responseDetails || 'The translation service could not translate this essay. Please try again later.');
      }
      const translatedChunk = result.responseData?.translatedText;
      if (typeof translatedChunk !== 'string' || !translatedChunk) {
        throw new Error('The translation service returned an empty result. Please try again.');
      }
      translated += translatedChunk;
      translationOutput.textContent = translated;
    }

    localStorage.setItem(storageKeys.essay, essayInput.value);
    localStorage.setItem(storageKeys.translation, translated);
    localStorage.setItem(storageKeys.targetLanguage, language);
    copyTranslationButton.disabled = !translated;
    translationStatus.textContent = `Translation to ${languageName} complete. Saved in this browser.`;
  } catch (error) {
    translationStatus.textContent = translated
      ? `Translation stopped early: ${error.message} The partial result is shown above.`
      : `Could not translate: ${error.message}`;
    copyTranslationButton.disabled = !translated;
  } finally {
    translateButton.disabled = false;
    document.querySelector('.translate-card').classList.remove('is-translating');
  }
}

async function lookUpWord(rawWord) {
  const word = rawWord.replace(/^[^\p{L}'’-]+|[^\p{L}'’-]+$/gu, '');
  if (!word) return;
  wordResult.innerHTML = '<p class="muted">Looking that up…</p>';
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (!response.ok) throw new Error('No definition was found. Check your connection or try another word.');
    const entries = await response.json();
    const entry = entries[0];
    const meaning = entry.meanings?.[0];
    const definition = meaning?.definitions?.[0];
    wordResult.replaceChildren();
    const card = document.createElement('div');
    card.className = 'word-entry';
    const title = document.createElement('h3');
    title.textContent = entry.word ?? word;
    card.append(title);
    if (meaning?.partOfSpeech) {
      const part = document.createElement('span');
      part.className = 'part';
      part.textContent = meaning.partOfSpeech;
      card.append(part);
    }
    if (definition?.definition) {
      const description = document.createElement('p');
      description.className = 'definition';
      description.textContent = definition.definition;
      card.append(description);
    }
    if (definition?.example) {
      const example = document.createElement('p');
      example.className = 'example';
      example.textContent = `“${definition.example}”`;
      card.append(example);
    }
    wordResult.append(card);
  } catch (error) {
    wordResult.innerHTML = '';
    const message = document.createElement('p');
    message.className = 'lookup-error';
    message.textContent = error.message || 'Could not look up that word. Please try again.';
    wordResult.append(message);
  }
}
