// --- DOM References ---
const navLinks = [...document.querySelectorAll('[data-page-link]')];
const pageViews = [...document.querySelectorAll('.page-view[data-page]')];

const passageInput = document.querySelector('#passage-input');
const passageRate = document.querySelector('#passage-rate');
const listenPassageButton = document.querySelector('#listen-passage-button');
const passageStatus = document.querySelector('#passage-status');
const sendPassageTranslateButton = document.querySelector('#send-passage-translate-button');
const studyButton = document.querySelector('#study-button');

const sentenceList = document.querySelector('#sentence-list');
const sentenceCount = document.querySelector('#sentence-count');

const wordSearchForm = document.querySelector('#word-search-form');
const wordSearchInput = document.querySelector('#word-search-input');
const wordResult = document.querySelector('#word-result');

const savedWordCount = document.querySelector('#saved-word-count');
const savedWordsList = document.querySelector('#saved-words-list');
const clearSavedWordsButton = document.querySelector('#clear-saved-words-button');

const notesInput = document.querySelector('#notes-input');
const notesStatus = document.querySelector('#notes-status');

const essayInput = document.querySelector('#essay-input');
const essayRate = document.querySelector('#essay-rate');
const listenEssayButton = document.querySelector('#listen-essay-button');
const targetLanguage = document.querySelector('#target-language');
const translateButton = document.querySelector('#translate-button');
const studyEssayButton = document.querySelector('#study-essay-button');
const usePassageButton = document.querySelector('#use-passage-button');
const translationOutput = document.querySelector('#translation-output');
const translationStatus = document.querySelector('#translation-status');
const copyTranslationButton = document.querySelector('#copy-translation-button');

const documentDropzone = document.querySelector('#document-dropzone');
const documentInput = document.querySelector('#document-input');
const documentName = document.querySelector('#document-name');
const extractDocumentButton = document.querySelector('#extract-document-button');
const documentResult = document.querySelector('#document-result');
const documentPreviewWrap = document.querySelector('#document-preview-wrap');
const documentPreview = document.querySelector('#document-preview');
const useDocumentStudyButton = document.querySelector('#use-document-study-button');
const useDocumentTranslateButton = document.querySelector('#use-document-translate-button');
const useDocumentButton = document.querySelector('#use-document-button');

const videoForm = document.querySelector('#video-form');
const videoUrlInput = document.querySelector('#video-url-input');
const clearVideoButton = document.querySelector('#clear-video-button');
const videoStatus = document.querySelector('#video-status');
const videoPlayerBox = document.querySelector('#video-player-box');
const videoExternalWrap = document.querySelector('#video-external-wrap');
const videoExternalLink = document.querySelector('#video-external-link');
const subtitleFileInput = document.querySelector('#subtitle-file-input');
const videoTranscriptInput = document.querySelector('#video-transcript-input');
const videoTranscriptStatus = document.querySelector('#video-transcript-status');
const studyVideoTranscriptButton = document.querySelector('#study-video-transcript-button');
const translateVideoTranscriptButton = document.querySelector('#translate-video-transcript-button');

// --- State & Storage ---
const storageKeys = {
  passage: 'little-by-little:passage',
  notes: 'little-by-little:notes',
  essay: 'little-by-little:essay',
  translation: 'little-by-little:translation',
  targetLanguage: 'little-by-little:target-language',
  savedWords: 'little-by-little:saved-words',
  videoUrl: 'little-by-little:video-url',
  videoTranscript: 'little-by-little:video-transcript',
};

const validPages = new Set(['study', 'translate', 'upload', 'video']);
let selectedDocumentFile = null;
let extractedDocumentText = '';
let currentLookedUpWord = null;
let savedWords = loadSavedWords();

// Audio state (only one audio source plays at a time)
let audioSessionId = 0;
let activeAudioKey = null;
let activeAudioElement = null;
let activeAudioCleanup = null;
let activeAudioAbort = null;

// --- Page Navigation (Hash Router) ---
function getPageFromHash() {
  const page = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return validPages.has(page) ? page : 'study';
}

function showPage(page, { updateHash = false, scrollTop = false } = {}) {
  const target = validPages.has(page) ? page : 'study';
  stopAllAudio();
  for (const view of pageViews) {
    view.hidden = view.dataset.page !== target;
  }
  for (const link of navLinks) {
    if (link.dataset.pageLink === target) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  if (updateHash && window.location.hash !== `#${target}`) {
    window.location.hash = target;
  }
  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

window.addEventListener('hashchange', () => {
  showPage(getPageFromHash(), { scrollTop: true });
});

for (const link of navLinks) {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    showPage(link.dataset.pageLink, { updateHash: true, scrollTop: true });
  });
}

// --- Initialization from localStorage ---
passageInput.value = localStorage.getItem(storageKeys.passage) ?? '';
notesInput.value = localStorage.getItem(storageKeys.notes) ?? '';
essayInput.value = localStorage.getItem(storageKeys.essay) ?? '';
targetLanguage.value = localStorage.getItem(storageKeys.targetLanguage) ?? 'vi';
videoUrlInput.value = localStorage.getItem(storageKeys.videoUrl) ?? '';
videoTranscriptInput.value = localStorage.getItem(storageKeys.videoTranscript) ?? '';

const savedTranslation = localStorage.getItem(storageKeys.translation);
if (savedTranslation) {
  translationOutput.textContent = savedTranslation;
  copyTranslationButton.disabled = false;
}
if (passageInput.value.trim()) renderSentences(passageInput.value);
if (videoUrlInput.value.trim()) loadVideoFromUrl(videoUrlInput.value, { silentSave: true });
renderSavedWords();
showPage(getPageFromHash());

// --- Unified Audio Controller ---
function stopAllAudio() {
  audioSessionId += 1;
  activeAudioKey = null;
  if (typeof activeAudioAbort === 'function') {
    const abort = activeAudioAbort;
    activeAudioAbort = null;
    abort();
  }
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.currentTime = 0;
    activeAudioElement = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (typeof activeAudioCleanup === 'function') {
    const cleanup = activeAudioCleanup;
    activeAudioCleanup = null;
    cleanup();
  }
}

function selectEnglishVoice() {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((voice) => /^en[-_]US$/i.test(voice.lang) && /natural|google|samantha|aria|jenny/i.test(voice.name)) ||
    voices.find((voice) => /^en[-_]US$/i.test(voice.lang)) ||
    voices.find((voice) => /^en/i.test(voice.lang)) ||
    null
  );
}

function splitSpeechChunks(text, maxChars = 180) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const rawSentences = normalized.match(/[^.!?\n]+(?:[.!?]+(?=\s|$)|$)/g) ?? [normalized];
  const chunks = [];

  for (const raw of rawSentences) {
    const sentence = raw.trim();
    if (!sentence || !/[\p{L}\p{N}]/u.test(sentence)) continue;
    if (sentence.length <= maxChars) {
      chunks.push(sentence);
      continue;
    }
    let current = '';
    for (const word of sentence.split(/\s+/)) {
      if ((current ? `${current} ${word}` : word).length > maxChars && current) {
        chunks.push(current);
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

function getTtsAudioUrls(chunk) {
  const encoded = encodeURIComponent(chunk);
  const urls = [
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&tl=en-US&client=gtx&q=${encoded}`,
    `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-US&client=tw-ob&q=${encoded}`,
  ];
  if (chunk.length <= 40) {
    urls.push(`https://dict.youdao.com/dictvoice?type=2&audio=${encoded}`);
  }
  return urls;
}

function playSingleAudioUrl(url, rate, session) {
  return new Promise((resolve, reject) => {
    if (session !== audioSessionId) {
      resolve('stopped');
      return;
    }

    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = url;
    audio.playbackRate = Number(rate) || 1;
    activeAudioElement = audio;

    let settled = false;
    const loadTimeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      audio.pause();
      if (activeAudioElement === audio) activeAudioElement = null;
      if (activeAudioAbort === abortPlayback) activeAudioAbort = null;
      reject(new Error('Audio timed out while loading.'));
    }, 10000);

    const finish = (outcome, error) => {
      if (settled) return;
      settled = true;
      clearTimeout(loadTimeoutId);
      audio.onloadedmetadata = null;
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      if (activeAudioElement === audio) activeAudioElement = null;
      if (activeAudioAbort === abortPlayback) activeAudioAbort = null;
      if (error) reject(error);
      else resolve(outcome);
    };

    const abortPlayback = () => {
      audio.pause();
      finish('stopped');
    };
    activeAudioAbort = abortPlayback;

    audio.onloadedmetadata = () => {
      audio.playbackRate = Number(rate) || 1;
    };
    audio.onplaying = () => {
      clearTimeout(loadTimeoutId);
    };
    audio.onended = () => finish('ended');
    audio.onerror = () => finish(null, new Error('Audio stream failed to load.'));

    audio.play().catch((error) => {
      if (session !== audioSessionId) {
        finish('stopped');
      } else {
        finish(null, error);
      }
    });
  });
}

function speakChunkWithBrowserVoice(chunk, rate, session) {
  return new Promise((resolve, reject) => {
    if (session !== audioSessionId) {
      resolve('stopped');
      return;
    }
    const voice = selectEnglishVoice();
    if (!('speechSynthesis' in window) || !voice) {
      reject(new Error('No browser speech voice is available.'));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = voice.lang || 'en-US';
    utterance.voice = voice;
    utterance.rate = Number(rate) || 1;
    utterance.onend = () => resolve('ended');
    utterance.onerror = (event) => {
      if (event.error === 'canceled' || event.error === 'interrupted') {
        resolve('stopped');
      } else {
        reject(new Error(`Browser speech failed (${event.error}).`));
      }
    };
    window.speechSynthesis.speak(utterance);
  });
}

async function speakText({ key, text, rate = 1, onStart, onProgress, onEnd, onError }) {
  if (activeAudioKey === key) {
    stopAllAudio();
    return false;
  }
  stopAllAudio();

  const chunks = splitSpeechChunks(text);
  if (!chunks.length) {
    onError?.('There is no readable text to play.');
    return false;
  }

  const session = audioSessionId;
  activeAudioKey = key;
  activeAudioCleanup = () => onEnd?.();
  onStart?.();

  try {
    for (let index = 0; index < chunks.length; index += 1) {
      if (session !== audioSessionId) return false;
      onProgress?.(index + 1, chunks.length);

      let played = false;
      const urls = getTtsAudioUrls(chunks[index]);
      for (const url of urls) {
        if (session !== audioSessionId) return false;
        try {
          const outcome = await playSingleAudioUrl(url, rate, session);
          if (outcome === 'stopped') return false;
          played = true;
          break;
        } catch {
          // Try the next audio provider.
        }
      }

      if (!played) {
        const outcome = await speakChunkWithBrowserVoice(chunks[index], rate, session);
        if (outcome === 'stopped') return false;
      }
    }

    if (session === audioSessionId) stopAllAudio();
    return true;
  } catch {
    if (session === audioSessionId) {
      stopAllAudio();
      onError?.('Could not play audio. Check your internet connection or browser sound settings.');
    }
    return false;
  }
}

function playWordAudio({ key, word, onStart, onEnd, onError }) {
  speakText({ key, text: word, rate: 0.95, onStart, onEnd, onError });
}

function setAudioButtonPlaying(button, playing, idleLabel, playingLabel = 'Stop') {
  button.classList.toggle('is-playing', playing);
  const icon = button.querySelector('.audio-icon');
  const textSpan = button.querySelector('span:last-child');
  if (icon) icon.textContent = playing ? '■' : '▶';
  if (textSpan) textSpan.textContent = playing ? playingLabel : idleLabel;
}

// --- Study Page: Passage, Sentences & Audio ---
let passageSaveTimer;
passageInput.addEventListener('input', () => {
  passageStatus.textContent = 'Saving…';
  clearTimeout(passageSaveTimer);
  passageSaveTimer = setTimeout(() => {
    localStorage.setItem(storageKeys.passage, passageInput.value);
    passageStatus.textContent = 'Saved in this browser.';
  }, 350);
});

listenPassageButton.addEventListener('click', () => {
  const text = passageInput.value.trim();
  if (!text) {
    passageInput.focus();
    passageStatus.textContent = 'Paste a passage first to listen to it.';
    return;
  }
  speakText({
    key: 'passage-audio',
    text,
    rate: passageRate.value,
    onStart: () => setAudioButtonPlaying(listenPassageButton, true, 'Listen'),
    onProgress: (current, total) => {
      passageStatus.textContent = total > 1
        ? `Listening to passage (${current} of ${total})…`
        : 'Listening to passage…';
    },
    onEnd: () => {
      setAudioButtonPlaying(listenPassageButton, false, 'Listen');
      if (passageStatus.textContent.startsWith('Listening')) {
        passageStatus.textContent = 'Saved in this browser.';
      }
    },
    onError: (message) => {
      passageStatus.textContent = message;
    },
  });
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

sendPassageTranslateButton.addEventListener('click', () => {
  const text = passageInput.value.trim();
  if (!text) {
    passageInput.focus();
    passageStatus.textContent = 'Paste a passage first before translating.';
    return;
  }
  loadEssayText(text, 'Passage loaded from Study. Translate it when you’re ready.');
  showPage('translate', { updateHash: true, scrollTop: true });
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
  const sentences = text.match(/[^.!?\n]+(?:[.!?]+(?=\s|$)|$)/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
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

    const speaker = document.createElement('button');
    speaker.type = 'button';
    speaker.className = 'sentence-audio-button';
    speaker.textContent = '▶';
    speaker.title = 'Listen to this sentence';
    speaker.setAttribute('aria-label', `Listen to sentence ${index + 1}`);
    speaker.addEventListener('click', () => {
      speakText({
        key: `sentence-${index}`,
        text: sentence,
        rate: passageRate.value,
        onStart: () => {
          row.classList.add('is-speaking');
          speaker.classList.add('is-playing');
          speaker.textContent = '■';
          speaker.setAttribute('aria-label', `Stop sentence ${index + 1}`);
        },
        onEnd: () => {
          row.classList.remove('is-speaking');
          speaker.classList.remove('is-playing');
          speaker.textContent = '▶';
          speaker.setAttribute('aria-label', `Listen to sentence ${index + 1}`);
        },
        onError: (message) => {
          passageStatus.textContent = message;
        },
      });
    });

    row.append(number, words, speaker);
    return row;
  }));
}

// --- Word Lookup, Cambridge Dictionary US & Saved Words ---
function getCambridgeUrl(word) {
  const slug = encodeURIComponent(word.trim().toLowerCase());
  return `https://dictionary.cambridge.org/us/dictionary/english/${slug}`;
}

function loadSavedWords() {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKeys.savedWords) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item) => item && typeof item.word === 'string') : [];
  } catch {
    return [];
  }
}

function persistSavedWords() {
  localStorage.setItem(storageKeys.savedWords, JSON.stringify(savedWords));
}

function isWordSaved(word) {
  const normalized = word.trim().toLowerCase();
  return savedWords.some((item) => item.word.toLowerCase() === normalized);
}

function toggleSaveWord(entry) {
  if (!entry?.word) return;
  const normalized = entry.word.trim().toLowerCase();
  const existingIndex = savedWords.findIndex((item) => item.word.toLowerCase() === normalized);
  if (existingIndex >= 0) {
    savedWords.splice(existingIndex, 1);
  } else {
    savedWords.unshift({
      word: entry.word,
      phonetic: entry.phonetic || '',
      partOfSpeech: entry.partOfSpeech || '',
      definition: entry.definition || '',
      example: entry.example || '',
      audio: entry.audio || '',
      cambridgeUrl: entry.cambridgeUrl || getCambridgeUrl(entry.word),
      savedAt: Date.now(),
    });
  }
  persistSavedWords();
  renderSavedWords();
  if (currentLookedUpWord && currentLookedUpWord.word.toLowerCase() === normalized) {
    renderWordEntry(currentLookedUpWord);
  }
}

function renderSavedWords() {
  savedWordCount.textContent = String(savedWords.length);
  clearSavedWordsButton.hidden = savedWords.length === 0;

  if (!savedWords.length) {
    const empty = document.createElement('p');
    empty.className = 'muted saved-words-empty';
    empty.textContent = 'Save words from Word lookup to review them anytime.';
    savedWordsList.replaceChildren(empty);
    return;
  }

  savedWordsList.replaceChildren(...savedWords.map((item) => {
    const row = document.createElement('div');
    row.className = 'saved-word-item';

    const mainButton = document.createElement('button');
    mainButton.type = 'button';
    mainButton.className = 'saved-word-main';
    mainButton.addEventListener('click', () => {
      currentLookedUpWord = item;
      wordSearchInput.value = item.word;
      renderWordEntry(item);
    });

    const title = document.createElement('div');
    title.className = 'saved-word-title';
    const strong = document.createElement('strong');
    strong.textContent = item.word;
    title.append(strong);
    if (item.partOfSpeech) {
      const pos = document.createElement('span');
      pos.className = 'saved-word-pos';
      pos.textContent = item.partOfSpeech;
      title.append(pos);
    }
    mainButton.append(title);

    if (item.definition) {
      const def = document.createElement('p');
      def.className = 'saved-word-def';
      def.textContent = item.definition;
      mainButton.append(def);
    }

    const controls = document.createElement('div');
    controls.className = 'saved-word-controls';

    const listenBtn = document.createElement('button');
    listenBtn.type = 'button';
    listenBtn.className = 'icon-button';
    listenBtn.textContent = '▶';
    listenBtn.title = `Listen to ${item.word}`;
    listenBtn.setAttribute('aria-label', `Listen to ${item.word}`);
    listenBtn.addEventListener('click', () => {
      playWordAudio({
        key: `saved-word-${item.word.toLowerCase()}`,
        word: item.word,
        audioUrl: item.audio,
        onStart: () => {
          listenBtn.classList.add('is-playing');
          listenBtn.textContent = '■';
        },
        onEnd: () => {
          listenBtn.classList.remove('is-playing');
          listenBtn.textContent = '▶';
        },
      });
    });

    const cambridgeLink = document.createElement('a');
    cambridgeLink.className = 'icon-button';
    cambridgeLink.href = item.cambridgeUrl || getCambridgeUrl(item.word);
    cambridgeLink.target = '_blank';
    cambridgeLink.rel = 'noopener noreferrer';
    cambridgeLink.textContent = '↗';
    cambridgeLink.title = `Open ${item.word} on Cambridge Dictionary US`;
    cambridgeLink.setAttribute('aria-label', `Open ${item.word} on Cambridge Dictionary US`);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'icon-button danger';
    removeBtn.textContent = '×';
    removeBtn.title = `Remove ${item.word}`;
    removeBtn.setAttribute('aria-label', `Remove ${item.word}`);
    removeBtn.addEventListener('click', () => toggleSaveWord(item));

    controls.append(listenBtn, cambridgeLink, removeBtn);
    row.append(mainButton, controls);
    return row;
  }));
}

clearSavedWordsButton.addEventListener('click', () => {
  savedWords = [];
  persistSavedWords();
  renderSavedWords();
  if (currentLookedUpWord) renderWordEntry(currentLookedUpWord);
});

wordSearchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = wordSearchInput.value.trim();
  if (!query) {
    wordSearchInput.focus();
    return;
  }
  lookUpWord(query);
});

function pickBestPhonetic(entry) {
  const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
  const usAudio = phonetics.find((item) => typeof item.audio === 'string' && /-us\.mp3/i.test(item.audio));
  const anyAudio = phonetics.find((item) => typeof item.audio === 'string' && item.audio.trim());
  const bestWithAudio = usAudio || anyAudio;
  const text = bestWithAudio?.text || entry.phonetic || phonetics.find((item) => item.text)?.text || '';
  return {
    phonetic: text,
    audio: bestWithAudio?.audio || '',
  };
}

function renderWordEntry(data) {
  wordResult.replaceChildren();
  const card = document.createElement('div');
  card.className = 'word-entry';

  const headerRow = document.createElement('div');
  headerRow.className = 'word-header-row';
  const title = document.createElement('h3');
  title.textContent = data.word;
  headerRow.append(title);
  card.append(headerRow);

  if (data.partOfSpeech || data.phonetic) {
    const meta = document.createElement('div');
    meta.className = 'word-meta';
    if (data.partOfSpeech) {
      const part = document.createElement('span');
      part.className = 'part';
      part.textContent = data.partOfSpeech;
      meta.append(part);
    }
    if (data.phonetic) {
      const phonetic = document.createElement('span');
      phonetic.className = 'word-phonetic';
      phonetic.textContent = data.phonetic;
      meta.append(phonetic);
    }
    card.append(meta);
  }

  if (data.errorNote) {
    const note = document.createElement('p');
    note.className = 'lookup-error';
    note.textContent = data.errorNote;
    card.append(note);
  }
  if (data.definition) {
    const description = document.createElement('p');
    description.className = 'definition';
    description.textContent = data.definition;
    card.append(description);
  }
  if (data.example) {
    const example = document.createElement('p');
    example.className = 'example';
    example.textContent = `“${data.example}”`;
    card.append(example);
  }

  const actions = document.createElement('div');
  actions.className = 'word-actions';

  const listenButton = document.createElement('button');
  listenButton.type = 'button';
  listenButton.className = 'word-action-button';
  listenButton.textContent = '▶ Listen';
  listenButton.addEventListener('click', () => {
    playWordAudio({
      key: `lookup-word-${data.word.toLowerCase()}`,
      word: data.word,
      audioUrl: data.audio,
      onStart: () => {
        listenButton.classList.add('is-playing');
        listenButton.textContent = '■ Stop';
      },
      onEnd: () => {
        listenButton.classList.remove('is-playing');
        listenButton.textContent = '▶ Listen';
      },
    });
  });

  const saved = isWordSaved(data.word);
  const saveButton = document.createElement('button');
  saveButton.type = 'button';
  saveButton.className = `word-action-button${saved ? ' is-saved' : ''}`;
  saveButton.textContent = saved ? '✓ Saved' : '+ Save word';
  saveButton.addEventListener('click', () => toggleSaveWord(data));

  const cambridgeLink = document.createElement('a');
  cambridgeLink.className = 'word-action-button';
  cambridgeLink.href = data.cambridgeUrl || getCambridgeUrl(data.word);
  cambridgeLink.target = '_blank';
  cambridgeLink.rel = 'noopener noreferrer';
  cambridgeLink.textContent = 'Cambridge US ↗';

  actions.append(listenButton, saveButton, cambridgeLink);
  card.append(actions);
  wordResult.append(card);
}

async function lookUpWord(rawWord) {
  const word = rawWord.replace(/^[^\p{L}'’-]+|[^\p{L}'’-]+$/gu, '').trim();
  if (!word) return;
  wordSearchInput.value = word;
  wordResult.innerHTML = '<p class="muted">Looking that up…</p>';

  const cambridgeUrl = getCambridgeUrl(word);
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (!response.ok) {
      throw new Error('No quick definition was found here. Open Cambridge US for full meanings and examples.');
    }
    const entries = await response.json();
    const entry = entries[0];
    const meaning = entry.meanings?.[0];
    const definition = meaning?.definitions?.[0];
    const { phonetic, audio } = pickBestPhonetic(entry);

    currentLookedUpWord = {
      word: entry.word ?? word,
      phonetic,
      audio,
      partOfSpeech: meaning?.partOfSpeech || '',
      definition: definition?.definition || '',
      example: definition?.example || '',
      cambridgeUrl,
    };
    renderWordEntry(currentLookedUpWord);
  } catch (error) {
    currentLookedUpWord = {
      word,
      phonetic: '',
      audio: '',
      partOfSpeech: '',
      definition: '',
      example: '',
      cambridgeUrl,
      errorNote: error.message || 'Could not load quick definition. Try Cambridge US below.',
    };
    renderWordEntry(currentLookedUpWord);
  }
}

// --- Translate Essay Page ---
function loadEssayText(text, message) {
  essayInput.value = text;
  localStorage.setItem(storageKeys.essay, text);
  clearSavedTranslation(message);
}

function loadPassageText(text, message) {
  passageInput.value = text;
  localStorage.setItem(storageKeys.passage, text);
  renderSentences(text);
  passageStatus.textContent = message;
}

essayInput.addEventListener('input', () => {
  localStorage.setItem(storageKeys.essay, essayInput.value);
  clearSavedTranslation('Essay changed. Translate again to update the result.');
});

targetLanguage.addEventListener('change', () => {
  clearSavedTranslation('Target language changed. Translate again to update the result.');
});

usePassageButton.addEventListener('click', () => {
  if (!passageInput.value.trim()) {
    translationStatus.textContent = 'There is no Study passage yet. Paste one on the Study page first.';
    return;
  }
  loadEssayText(passageInput.value, 'Passage copied from Study. Translate it when you’re ready.');
  essayInput.focus();
});

studyEssayButton.addEventListener('click', () => {
  const text = essayInput.value.trim();
  if (!text) {
    essayInput.focus();
    translationStatus.textContent = 'Paste an essay first to study its sentences.';
    return;
  }
  loadPassageText(text, 'Essay loaded from Translate and saved in this browser.');
  showPage('study', { updateHash: true, scrollTop: true });
});

listenEssayButton.addEventListener('click', () => {
  const text = essayInput.value.trim();
  if (!text) {
    essayInput.focus();
    translationStatus.textContent = 'Paste an essay first to listen to it.';
    return;
  }
  speakText({
    key: 'essay-audio',
    text,
    rate: essayRate.value,
    onStart: () => setAudioButtonPlaying(listenEssayButton, true, 'Listen to essay'),
    onProgress: (current, total) => {
      translationStatus.textContent = total > 1
        ? `Listening to essay (${current} of ${total})…`
        : 'Listening to essay…';
    },
    onEnd: () => {
      setAudioButtonPlaying(listenEssayButton, false, 'Listen to essay');
      if (translationStatus.textContent.startsWith('Listening')) {
        translationStatus.textContent = 'Finished reading essay.';
      }
    },
    onError: (message) => {
      translationStatus.textContent = message;
    },
  });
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

// --- Upload Files Page (PDF & DOCX Extraction) ---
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

function setSelectedDocumentFile(file) {
  selectedDocumentFile = file ?? null;
  extractedDocumentText = '';
  documentPreview.value = '';
  documentPreviewWrap.hidden = true;
  extractDocumentButton.disabled = !selectedDocumentFile;
  if (!selectedDocumentFile) {
    documentName.textContent = 'No file chosen · 15 MB maximum';
    showDocumentMessage('PDF and DOCX text is processed on your device. Scanned PDFs need selectable text; OCR is not included yet.');
    return;
  }
  documentName.textContent = `${selectedDocumentFile.name} · ${formatFileSize(selectedDocumentFile.size)}`;
  showDocumentMessage('Ready to extract. The document file will stay on your device.');
}

documentInput.addEventListener('change', () => {
  setSelectedDocumentFile(documentInput.files?.[0] ?? null);
});

['dragenter', 'dragover'].forEach((eventName) => {
  documentDropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    documentDropzone.classList.add('is-dragging');
  });
});

['dragleave', 'drop'].forEach((eventName) => {
  documentDropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    documentDropzone.classList.remove('is-dragging');
  });
});

documentDropzone.addEventListener('drop', (event) => {
  const file = event.dataTransfer?.files?.[0];
  if (file) setSelectedDocumentFile(file);
});

extractDocumentButton.addEventListener('click', extractDocument);

useDocumentStudyButton.addEventListener('click', () => {
  if (!extractedDocumentText) return;
  loadPassageText(extractedDocumentText, 'Document text loaded and saved in this browser.');
  showPage('study', { updateHash: true, scrollTop: true });
});

useDocumentTranslateButton.addEventListener('click', () => {
  if (!extractedDocumentText) return;
  loadEssayText(extractedDocumentText, 'Document text loaded. Translate it when you’re ready.');
  showPage('translate', { updateHash: true, scrollTop: true });
});

useDocumentButton.addEventListener('click', () => {
  if (!extractedDocumentText) return;
  loadPassageText(extractedDocumentText, 'Document text loaded and saved in this browser.');
  loadEssayText(extractedDocumentText, 'Document text loaded. Translate it when you’re ready.');
  showPage('study', { updateHash: true, scrollTop: true });
});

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
  documentPreviewWrap.hidden = true;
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
    documentPreview.value = text;
    documentPreviewWrap.hidden = false;
    showDocumentMessage(`Text extracted from ${file.name} · ${text.length.toLocaleString()} characters. Choose where to send it below.`, 'document-success');
  } catch (error) {
    extractedDocumentText = '';
    documentPreview.value = '';
    documentPreviewWrap.hidden = true;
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

// --- Video Link Page ---
function setVideoStatus(message, kind = '') {
  videoStatus.className = `muted video-status${kind ? ` ${kind}` : ''}`;
  videoStatus.textContent = message;
}

function parseVideoUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) return null;

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

  // YouTube
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0];
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return {
        provider: 'YouTube',
        kind: 'iframe',
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`,
        externalUrl: parsed.href,
      };
    }
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    let id = parsed.searchParams.get('v');
    if (!id) {
      const segments = parsed.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live'].includes(segments[0]) && segments[1]) {
        id = segments[1];
      }
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return {
        provider: 'YouTube',
        kind: 'iframe',
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0`,
        externalUrl: parsed.href,
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/\/(?:video\/)?(\d+)/);
    if (match) {
      return {
        provider: 'Vimeo',
        kind: 'iframe',
        embedUrl: `https://player.vimeo.com/video/${match[1]}`,
        externalUrl: parsed.href,
      };
    }
  }

  // Direct HTML5 video file
  if (/\.(mp4|webm|ogg|m4v)(\?.*)?$/i.test(parsed.pathname)) {
    return {
      provider: 'Direct video',
      kind: 'video',
      embedUrl: parsed.href,
      externalUrl: parsed.href,
    };
  }

  return null;
}

function renderVideoPlaceholder() {
  videoPlayerBox.innerHTML = '<div class="video-placeholder"><span aria-hidden="true">▶</span><p>Your video player will appear here.</p></div>';
  videoExternalWrap.hidden = true;
}

function loadVideoFromUrl(rawUrl, { silentSave = false } = {}) {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    renderVideoPlaceholder();
    setVideoStatus('Paste a video link first.', 'video-error');
    return;
  }

  const info = parseVideoUrl(trimmed);
  if (!info) {
    renderVideoPlaceholder();
    setVideoStatus('Unsupported link. Paste a YouTube, Vimeo, or direct .mp4 / .webm URL.', 'video-error');
    return;
  }

  videoPlayerBox.replaceChildren();
  if (info.kind === 'iframe') {
    const iframe = document.createElement('iframe');
    iframe.src = info.embedUrl;
    iframe.title = `${info.provider} video player`;
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    videoPlayerBox.append(iframe);
  } else {
    const video = document.createElement('video');
    video.src = info.embedUrl;
    video.controls = true;
    video.playsInline = true;
    videoPlayerBox.append(video);
  }

  videoExternalLink.href = info.externalUrl;
  videoExternalWrap.hidden = false;

  if (!silentSave) {
    localStorage.setItem(storageKeys.videoUrl, trimmed);
  }
  const fileNote = window.location.protocol === 'file:' && info.provider === 'YouTube'
    ? ' (If YouTube blocks embeds on file://, run via localhost or click “Open original video”.)'
    : '';
  setVideoStatus(`${info.provider} video loaded.${fileNote}`, 'video-success');
}

function parseSubtitleText(raw) {
  const lines = raw
    .replace(/\r\n?/g, '\n')
    .replace(/^\uFEFF/, '')
    .split('\n');
  const cleaned = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^WEBVTT/i.test(trimmed) || /^NOTE\b/i.test(trimmed) || /^STYLE\b/i.test(trimmed)) continue;
    if (/^\d+$/.test(trimmed)) continue;
    if (/^\d{1,2}:\d{2}(?::\d{2})?[.,]\d{3}\s*-->/.test(trimmed)) continue;
    if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(trimmed)) continue;
    const text = trimmed.replace(/<[^>]+>/g, '').trim();
    if (text && cleaned[cleaned.length - 1] !== text) {
      cleaned.push(text);
    }
  }
  return cleaned.join(' ').replace(/\s{2,}/g, ' ').trim();
}

videoForm.addEventListener('submit', (event) => {
  event.preventDefault();
  loadVideoFromUrl(videoUrlInput.value);
});

clearVideoButton.addEventListener('click', () => {
  videoUrlInput.value = '';
  localStorage.removeItem(storageKeys.videoUrl);
  renderVideoPlaceholder();
  setVideoStatus('Video cleared. Paste another link anytime.');
});

let videoTranscriptSaveTimer;
videoTranscriptInput.addEventListener('input', () => {
  clearTimeout(videoTranscriptSaveTimer);
  videoTranscriptSaveTimer = setTimeout(() => {
    localStorage.setItem(storageKeys.videoTranscript, videoTranscriptInput.value);
  }, 350);
});

subtitleFileInput.addEventListener('change', async () => {
  const file = subtitleFileInput.files?.[0];
  if (!file) return;
  try {
    const raw = await file.text();
    const isSubtitle = /\.(srt|vtt)$/i.test(file.name) || /^WEBVTT/i.test(raw.trim());
    const text = isSubtitle ? parseSubtitleText(raw) : raw.trim();
    if (!text) {
      videoTranscriptStatus.textContent = 'No readable text was found in that file.';
      return;
    }
    videoTranscriptInput.value = text;
    localStorage.setItem(storageKeys.videoTranscript, text);
    videoTranscriptStatus.textContent = `Imported ${file.name} · ${text.length.toLocaleString()} characters.`;
  } catch {
    videoTranscriptStatus.textContent = 'Could not read that subtitle file.';
  } finally {
    subtitleFileInput.value = '';
  }
});

studyVideoTranscriptButton.addEventListener('click', () => {
  const raw = videoTranscriptInput.value.trim();
  if (!raw) {
    videoTranscriptInput.focus();
    videoTranscriptStatus.textContent = 'Paste a transcript or import a .srt / .vtt file first.';
    return;
  }
  const cleaned = /^\d{1,2}:\d{2}/m.test(raw) ? parseSubtitleText(raw) : raw;
  loadPassageText(cleaned, 'Video transcript loaded and saved in this browser.');
  showPage('study', { updateHash: true, scrollTop: true });
});

translateVideoTranscriptButton.addEventListener('click', () => {
  const raw = videoTranscriptInput.value.trim();
  if (!raw) {
    videoTranscriptInput.focus();
    videoTranscriptStatus.textContent = 'Paste a transcript or import a .srt / .vtt file first.';
    return;
  }
  const cleaned = /^\d{1,2}:\d{2}/m.test(raw) ? parseSubtitleText(raw) : raw;
  loadEssayText(cleaned, 'Video transcript loaded. Translate it when you’re ready.');
  showPage('translate', { updateHash: true, scrollTop: true });
});
