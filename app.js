const passageInput = document.querySelector('#passage-input');
const notesInput = document.querySelector('#notes-input');
const studyButton = document.querySelector('#study-button');
const sentenceList = document.querySelector('#sentence-list');
const sentenceCount = document.querySelector('#sentence-count');
const wordResult = document.querySelector('#word-result');
const passageStatus = document.querySelector('#passage-status');
const notesStatus = document.querySelector('#notes-status');

const storageKeys = {
  passage: 'little-by-little:passage',
  notes: 'little-by-little:notes',
};

passageInput.value = localStorage.getItem(storageKeys.passage) ?? '';
notesInput.value = localStorage.getItem(storageKeys.notes) ?? '';
if (passageInput.value.trim()) renderSentences(passageInput.value);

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
