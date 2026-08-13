const summaryList = document.getElementById('summaryList');
const summarizeBtn = document.getElementById('summarizeBtn');
const quizBtn = document.getElementById('quizBtn');
const timerBtn = document.getElementById('timerBtn');
const blockerBtn = document.getElementById('blockerBtn');
const explainBtn = document.getElementById('explainBtn');
const saveNotesBtn = document.getElementById('saveNotesBtn');
const saveHighlightsBtn = document.getElementById('saveHighlightsBtn');
const flashcardsBtn = document.getElementById('flashcardsBtn');
const copyBtn = document.getElementById('copyBtn');
const themeBtn = document.getElementById('themeBtn');
const settingsBtn = document.getElementById('settingsBtn');
const closeBtn = document.getElementById('closeBtn');
const settingsPanel = document.getElementById('settingsPanel');
const timerPanel = document.getElementById('timerPanel');
const blockerPanel = document.getElementById('blockerPanel');
const apiKeyInput = document.getElementById('apiKeyInput');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const blockerEnabled = document.getElementById('blockerEnabled');
const addWebsiteBtn = document.getElementById('addWebsiteBtn');
const websiteInput = document.getElementById('websiteInput');
const blockedList = document.getElementById('blockedList');
const timerDisplay = document.getElementById('timerDisplay');
const timerMode = document.getElementById('timerMode');
const notesList = document.getElementById('notesList');
const flashcardsList = document.getElementById('flashcardsList');
const notesCount = document.getElementById('notesCount');
const flashcardsCount = document.getElementById('flashcardsCount');

const DEFAULT_SUMMARY = [
  'Digital Electronics and Logic Design Tutorials',
  'Difference Between Static CMOS and Dynamic CMOS',
  'What is CMOS Fabrication (P-WELL Process)',
  'Getting Started with Communication Engineering',
  'Difference between Amplitude Modulation and Frequency Modulation'
];

let isProcessing = false;
let isDarkMode = false;
let timerInterval = null;
let timerSeconds = 25 * 60;
let timerModeText = 'Study time';
let isTimerRunning = false;
let quizQuestions = [];
let currentQuizIndex = 0;
let quizScore = 0;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatSummaryList(rawText) {
  if (!rawText) {
    return DEFAULT_SUMMARY;
  }

  const cleaned = rawText
    .split(/\n|\r|•|\-|\*/)
    .map((item) => item.replace(/^[\s\d.]+/, '').trim())
    .filter(Boolean)
    .slice(0, 8);

  return cleaned.length ? cleaned : DEFAULT_SUMMARY;
}

function renderSummary(rawText) {
  const items = formatSummaryList(rawText);
  summaryList.innerHTML = items
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join('');
}

function renderSavedLists() {
  chrome.storage.local.get(['savedNotes', 'savedHighlights', 'savedFlashcards'], (result) => {
    const notes = result.savedNotes || [];
    const highlights = result.savedHighlights || [];
    const flashcards = result.savedFlashcards || [];

    notesCount.textContent = String(notes.length);
    flashcardsCount.textContent = String(flashcards.length);

    notesList.innerHTML = notes.length
      ? notes.slice(0, 3).map((note) => `<li>${escapeHtml(note)}</li>`).join('')
      : '<li>No notes saved yet.</li>';

    flashcardsList.innerHTML = flashcards.length
      ? flashcards.slice(0, 3).map((card) => `<li><strong>${escapeHtml(card.front)}</strong><br>${escapeHtml(card.back)}</li>`).join('')
      : '<li>No flashcards yet.</li>';

    if (highlights.length) {
      const highlightsLine = highlights.slice(0, 3).map((item) => `<li>${escapeHtml(item)}</li>`).join('');
      summaryList.innerHTML = highlightsLine || summaryList.innerHTML;
    }
  });
}

function extractQuizKeywords(text) {
  const stopWords = new Set(['the', 'this', 'that', 'with', 'from', 'into', 'about', 'your', 'what', 'when', 'where', 'which', 'there', 'their', 'these', 'those', 'have', 'been', 'will', 'while', 'after', 'before', 'during', 'under', 'over', 'more', 'most', 'than']);
  const words = (text || '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length >= 5 && !stopWords.has(word));

  return [...new Set(words)].slice(0, 6);
}

function buildQuizQuestions(text) {
  const cleanedText = (text || '').replace(/\s+/g, ' ').trim();
  const sentences = cleanedText ? cleanedText.split(/(?<=[.!?])\s+/).filter(Boolean) : [];
  const keywords = extractQuizKeywords(cleanedText);

  const baseQuestions = [
    {
      question: 'What is the main idea of this study material?',
      options: ['A summary of the main topic', 'A random opinion', 'An unrelated example', 'A joke about studying'],
      answerIndex: 0
    },
    {
      question: 'Why is this content worth reviewing?',
      options: ['It helps build understanding and recall', 'It is only for entertainment', 'It is not useful for learning', 'It replaces active practice'],
      answerIndex: 0
    },
    {
      question: 'What is the best way to use this information?',
      options: ['Review it, explain it, and test yourself', 'Avoid it completely', 'Read it once and forget it', 'Memorize without understanding'],
      answerIndex: 0
    },
    {
      question: 'Which study habit improves memory the most?',
      options: ['Active recall and self-testing', 'Skipping review sessions', 'Copying without thinking', 'Ignoring the key points'],
      answerIndex: 0
    },
    {
      question: 'What should you do after reading a topic?',
      options: ['Summarize the ideas and quiz yourself', 'Delete your notes', 'Ignore the examples', 'Stop learning immediately'],
      answerIndex: 0
    }
  ];

  if (!sentences.length && !keywords.length) {
    return baseQuestions;
  }

  const dynamicQuestions = keywords.map((keyword, index) => ({
    question: `Why is ${keyword} important in this study topic?`,
    options: [
      `It is a key concept that supports understanding`,
      `It does not relate to the topic`,
      `It should be ignored during revision`,
      `It only exists for decoration`
    ],
    answerIndex: 0,
    label: `Keyword ${index + 1}`
  }));

  return [...baseQuestions.slice(0, 3), ...dynamicQuestions.slice(0, 2)].slice(0, 5);
}

function renderQuizCard() {
  const currentQuestion = quizQuestions[currentQuizIndex];
  if (!currentQuestion) {
    summaryList.innerHTML = '<li class="loading-item">Quiz complete. Great work! 🎉</li>';
    return;
  }

  summaryList.innerHTML = `
    <div class="quiz-question">
      <div class="quiz-topbar">
        <p class="quiz-label">Question ${currentQuizIndex + 1} / ${quizQuestions.length}</p>
        <span class="quiz-score">Score: ${quizScore}/${quizQuestions.length}</span>
      </div>
      <h3>${escapeHtml(currentQuestion.question)}</h3>
      <div class="quiz-options">
        ${currentQuestion.options
          .map(
            (option, optionIndex) => `
              <button class="quiz-option" type="button" data-option-index="${optionIndex}" data-correct-index="${currentQuestion.answerIndex}">
                ${escapeHtml(option)}
              </button>
            `
          )
          .join('')}
      </div>
      <div class="quiz-answer hidden-answer">Correct answer: ${escapeHtml(currentQuestion.options[currentQuestion.answerIndex])}</div>
      <div class="quiz-nav">
        <button class="ghost-btn" type="button" id="prevQuizBtn" ${currentQuizIndex === 0 ? 'disabled' : ''}>Previous</button>
        <button class="primary-action" type="button" id="nextQuizBtn">${currentQuizIndex === quizQuestions.length - 1 ? 'Finish' : 'Next'}</button>
      </div>
    </div>
  `;

  const answerBox = summaryList.querySelector('.quiz-answer');
  const optionButtons = summaryList.querySelectorAll('.quiz-option');
  const nextButton = document.getElementById('nextQuizBtn');
  const prevButton = document.getElementById('prevQuizBtn');

  optionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const selectedIndex = Number(button.dataset.optionIndex);
      const correctIndex = Number(button.dataset.correctIndex);

      optionButtons.forEach((btn) => {
        btn.disabled = true;
        btn.classList.remove('correct', 'wrong');
      });

      if (selectedIndex === correctIndex) {
        button.classList.add('correct');
        quizScore += 1;
      } else {
        button.classList.add('wrong');
        const correctButton = Array.from(optionButtons)[correctIndex];
        if (correctButton) correctButton.classList.add('correct');
      }

      answerBox.classList.remove('hidden-answer');
      nextButton.disabled = false;
      const scoreNode = summaryList.querySelector('.quiz-score');
      if (scoreNode) scoreNode.textContent = `Score: ${quizScore}/${quizQuestions.length}`;
    });
  });

  prevButton.addEventListener('click', () => {
    if (currentQuizIndex > 0) {
      currentQuizIndex -= 1;
      renderQuizCard();
    }
  });

  nextButton.addEventListener('click', () => {
    if (currentQuizIndex < quizQuestions.length - 1) {
      currentQuizIndex += 1;
      renderQuizCard();
      return;
    }

    summaryList.innerHTML = `
      <div class="quiz-question">
        <p class="quiz-label">Quiz complete</p>
        <h3>You scored ${quizScore} out of ${quizQuestions.length}.</h3>
        <p class="quiz-score">Great effort! Review the missed questions and try again.</p>
        <div class="quiz-nav">
          <button class="primary-action" type="button" id="restartQuizBtn">Try again</button>
        </div>
      </div>
    `;
    document.getElementById('restartQuizBtn').addEventListener('click', () => {
      currentQuizIndex = 0;
      quizScore = 0;
      renderQuizCard();
    });
  });
}

function showLoadingMessage(message) {
  summaryList.innerHTML = `<li class="loading-item">${escapeHtml(message)}</li>`;
}

function showErrorMessage() {
  summaryList.innerHTML = '<li class="loading-item error-item">Something went wrong. Please try again.</li>';
}

function getActivePageText() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab || !tab.id) {
        resolve('');
        return;
      }

      chrome.scripting.executeScript(
        {
          target: { tabId: tab.id },
          func: () => {
            const content = document.body ? document.body.innerText : '';
            return (content || '').replace(/\s+/g, ' ').trim();
          }
        },
        (results) => {
          const text = results && results[0] && results[0].result ? results[0].result : '';
          resolve(text);
        }
      );
    });
  });
}

async function runAction(mode) {
  if (isProcessing) {
    return;
  }

  isProcessing = true;
  showLoadingMessage(mode === 'summary' ? 'Studying your page... 📚' : mode === 'explain' ? 'Explaining in simple language... ✨' : 'Creating your questions... ✨');

  try {
    const text = await getActivePageText();
    if (mode === 'quiz') {
      quizQuestions = buildQuizQuestions(text);
      currentQuizIndex = 0;
      quizScore = 0;
      renderQuizCard();
      chrome.storage.local.set({ studyMateLastQuiz: JSON.stringify(quizQuestions) });
      return;
    }

    if (mode === 'explain') {
      const output = await generateStudyMateResponse({ text, mode: 'explain' });
      renderSummary(output);
      chrome.storage.local.set({ studyMateLastSummary: output });
      return;
    }

    const output = await generateStudyMateResponse({ text, mode: 'summary' });
    renderSummary(output);
    chrome.storage.local.set({ studyMateLastSummary: output });
  } catch (error) {
    console.error(error);
    showErrorMessage();
  } finally {
    isProcessing = false;
  }
}

async function saveNotes() {
  const text = (await getActivePageText()) || summaryList.innerText || '';
  chrome.storage.local.get(['savedNotes'], (result) => {
    const notes = result.savedNotes || [];
    const trimmed = text.trim();
    if (trimmed && !notes.includes(trimmed)) {
      notes.push(trimmed.slice(0, 220));
      chrome.storage.local.set({ savedNotes: notes }, renderSavedLists);
    }
  });
}

async function saveHighlights() {
  const text = Array.from(summaryList.querySelectorAll('li'))
    .map((node) => node.textContent.trim())
    .filter(Boolean)
    .join('\n');

  chrome.storage.local.get(['savedHighlights'], (result) => {
    const list = result.savedHighlights || [];
    const cleaned = text ? text.split(/\n+/).filter((item) => item.trim()) : [];
    const merged = [...list, ...cleaned].slice(-10);
    chrome.storage.local.set({ savedHighlights: merged }, renderSavedLists);
  });
}

async function generateFlashcards() {
  const text = await getActivePageText();
  const sentences = (text || '').split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 6);
  const cards = sentences.map((sentence) => {
    const short = sentence.trim();
    return {
      front: short.length > 60 ? short.slice(0, 60) + '...' : short,
      back: short.length > 40 ? 'Key idea: ' + short : 'Understand the main concept behind this idea.'
    };
  });

  chrome.storage.local.get(['savedFlashcards'], (result) => {
    const stored = result.savedFlashcards || [];
    const merged = [...stored, ...cards].slice(-12);
    chrome.storage.local.set({ savedFlashcards: merged }, () => {
      renderSavedLists();
      flashcardsList.innerHTML = merged.slice(0, 3).map((card) => `<li><strong>${escapeHtml(card.front)}</strong><br>${escapeHtml(card.back)}</li>`).join('');
    });
  });
}

async function copySummary() {
  const text = Array.from(summaryList.querySelectorAll('li'))
    .map((node) => node.textContent.trim())
    .filter(Boolean)
    .join('\n');

  try {
    await navigator.clipboard.writeText(text || DEFAULT_SUMMARY.join('\n'));
    copyBtn.textContent = 'Copied';
    setTimeout(() => {
      copyBtn.textContent = 'Copy';
    }, 1200);
  } catch (error) {
    console.error(error);
    showErrorMessage();
  }
}

function getThemeToggleIcon(isDark) {
  if (isDark) {
    return `
      <svg class="header-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.8v2.2M12 19v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.8 12h2.2M19 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
        <circle cx="12" cy="12" r="4.1" />
      </svg>
    `;
  }

  return `
    <svg class="header-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.2 14.8A7.2 7.2 0 0 1 9.2 3.8a7.8 7.8 0 1 0 11 11Z" />
    </svg>
  `;
}

function applyTheme() {
  document.body.classList.toggle('theme-dark', isDarkMode);
  document.body.classList.toggle('theme-light', !isDarkMode);
  themeBtn.innerHTML = getThemeToggleIcon(isDarkMode);
  themeBtn.setAttribute('aria-label', isDarkMode ? 'Switch to light theme' : 'Switch to dark theme');
}

function loadTheme() {
  const stored = localStorage.getItem('studyMateTheme');
  isDarkMode = stored === 'dark';
  applyTheme();
}

function toggleTheme() {
  isDarkMode = !isDarkMode;
  localStorage.setItem('studyMateTheme', isDarkMode ? 'dark' : 'light');
  applyTheme();
}

function showOverlay(panel) {
  panel.classList.remove('hidden');
  panel.setAttribute('aria-hidden', 'false');
}

function hideOverlay(panel) {
  panel.classList.add('hidden');
  panel.setAttribute('aria-hidden', 'true');
}

function saveSettings() {
  const value = apiKeyInput.value.trim();
  chrome.storage.local.set({ geminiApiKey: value }, () => {
    if (value) {
      console.log('Gemini API key saved.');
    }
    hideOverlay(settingsPanel);
  });

  chrome.storage.local.set({ blockerEnabled: blockerEnabled.checked });
}

function renderBlockedList() {
  chrome.storage.local.get(['blockedSites'], (result) => {
    const sites = result.blockedSites || [];
    blockedList.innerHTML = sites.length
      ? sites
          .map(
            (site) => `
              <li>
                <span>${escapeHtml(site)}</span>
                <button class="remove-site" type="button" data-site="${escapeHtml(site)}">Remove</button>
              </li>
            `
          )
          .join('')
      : '<li><span>No blocked sites yet.</span></li>';

    blockedList.querySelectorAll('.remove-site').forEach((button) => {
      button.addEventListener('click', () => {
        const siteToRemove = button.getAttribute('data-site');
        chrome.storage.local.get(['blockedSites'], (saved) => {
          const sitesList = (saved.blockedSites || []).filter((site) => site !== siteToRemove);
          chrome.storage.local.set({ blockedSites: sitesList }, renderBlockedList);
          updateBlockerRules();
        });
      });
    });
  });
}

function addBlockedSite() {
  const value = websiteInput.value.trim();
  if (!value) {
    return;
  }

  chrome.storage.local.get(['blockedSites'], (result) => {
    const current = result.blockedSites || [];
    const normalized = value.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (!current.includes(normalized)) {
      current.push(normalized);
      chrome.storage.local.set({ blockedSites: current }, () => {
        websiteInput.value = '';
        renderBlockedList();
        updateBlockerRules();
      });
    }
  });
}

function updateBlockerRules() {
  chrome.storage.local.get(['blockedSites', 'blockerEnabled'], (result) => {
    const sites = result.blockedSites || [];
    const enabled = result.blockerEnabled !== false;

    if (!enabled || !sites.length) {
      chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: sites.map((_, index) => index + 1) });
      return;
    }

    const rules = sites.map((site, index) => ({
      id: index + 1,
      priority: 1,
      action: {
        type: 'block'
      },
      condition: {
        urlFilter: `||${site}^`
      }
    }));

    chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: sites.map((_, index) => index + 1), addRules: rules });
  });
}

function startTimer() {
  if (isTimerRunning) {
    return;
  }

  isTimerRunning = true;

  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds -= 1;
    } else {
      clearInterval(timerInterval);
      isTimerRunning = false;
      timerModeText = timerModeText === 'Study time' ? 'Break time' : 'Study time';
      timerMode.textContent = timerModeText;
      timerSeconds = timerModeText === 'Study time' ? 25 * 60 : 5 * 60;
      updateTimerDisplay();
      return;
    }

    updateTimerDisplay();
  }, 1000);
}

function pauseTimer() {
  isTimerRunning = false;
  clearInterval(timerInterval);
}

function resetTimer() {
  pauseTimer();
  timerSeconds = 25 * 60;
  timerModeText = 'Study time';
  timerMode.textContent = timerModeText;
  updateTimerDisplay();
}

function updateTimerDisplay() {
  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  timerDisplay.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

summarizeBtn.addEventListener('click', () => runAction('summary'));
quizBtn.addEventListener('click', () => runAction('quiz'));
explainBtn.addEventListener('click', () => runAction('explain'));
saveNotesBtn.addEventListener('click', saveNotes);
saveHighlightsBtn.addEventListener('click', saveHighlights);
flashcardsBtn.addEventListener('click', generateFlashcards);
copyBtn.addEventListener('click', copySummary);

settingsBtn.addEventListener('click', () => {
  chrome.storage.local.get(['geminiApiKey'], (result) => {
    apiKeyInput.value = result.geminiApiKey || '';
    showOverlay(settingsPanel);
  });
});

closeBtn.addEventListener('click', () => window.close());

document.querySelectorAll('.close-layer').forEach((button) => {
  button.addEventListener('click', () => {
    const target = button.getAttribute('data-close');
    if (target === 'settings') hideOverlay(settingsPanel);
    if (target === 'timer') hideOverlay(timerPanel);
    if (target === 'blocker') hideOverlay(blockerPanel);
  });
});

themeBtn.addEventListener('click', toggleTheme);

saveSettingsBtn.addEventListener('click', saveSettings);

blockerBtn.addEventListener('click', () => {
  renderBlockedList();
  showOverlay(blockerPanel);
});

addWebsiteBtn.addEventListener('click', addBlockedSite);

chrome.storage.local.get(['blockerEnabled'], (result) => {
  blockerEnabled.checked = result.blockerEnabled !== false;
  updateBlockerRules();
});

chrome.storage.local.get(['studyMateLastSummary', 'studyMateLastQuiz'], (result) => {
  if (result.studyMateLastQuiz) {
    try {
      const quiz = JSON.parse(result.studyMateLastQuiz);
      if (Array.isArray(quiz) && quiz.length) {
        quizQuestions = quiz;
        currentQuizIndex = 0;
        quizScore = 0;
        renderQuizCard();
        return;
      }
    } catch (error) {
      console.error(error);
    }
  }

  if (result.studyMateLastSummary) {
    renderSummary(result.studyMateLastSummary);
  } else {
    renderSummary(DEFAULT_SUMMARY.join('\n'));
  }
});

loadTheme();
updateTimerDisplay();

window.addEventListener('load', () => {
  renderSummary(DEFAULT_SUMMARY.join('\n'));
});

timerBtn.addEventListener('click', () => {
  updateTimerDisplay();
  timerMode.textContent = timerModeText;
  showOverlay(timerPanel);
});

document.getElementById('startTimerBtn').addEventListener('click', startTimer);
document.getElementById('pauseTimerBtn').addEventListener('click', pauseTimer);
document.getElementById('resetTimerBtn').addEventListener('click', resetTimer);
