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
