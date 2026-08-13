function getStoredApiKey() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['geminiApiKey'], (result) => {
      resolve((result.geminiApiKey || '').trim());
    });
  });
}

function fallbackSummary(text) {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return '• No page text available yet.\n• Open a webpage and try again.';
  }

  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 6);
  const ideas = sentences.length ? sentences : [cleaned];

  const keywordMatches = cleaned.toLowerCase().match(/\b[a-z]{5,}\b/g) || [];
  const uniqueKeywords = [...new Set(keywordMatches)].slice(0, 5);

  const lines = ideas.map((sentence) => `• ${sentence.trim()}`);
  if (uniqueKeywords.length) {
    lines.push('', 'Key ideas:', ...uniqueKeywords.map((word) => `• ${word}`));
  }

  return lines.join('\n');
}

function fallbackExplain(text) {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return '• No selected text available.\n• Select content on the page and try again.';
  }

  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] || cleaned;
  return [
    'Simple explanation:',
    `• This idea is mainly about ${firstSentence.slice(0, 90)}.`,
    '• In simpler words, the topic explains a key concept and why it matters.',
    '• Try to connect it to a real example so it becomes easier to remember.'
  ].join('\n');
}

function fallbackQuiz(text) {
  const cleaned = (text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return '1. What page are you studying right now?\n2. What is the main idea from this page?\n3. Can you explain one important detail in your own words?';
  }

  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 5);
  const topic = sentences[0]?.trim() || 'This topic';

  return [
    '1. What is the main idea of this page?',
    `2. Why is ${topic.toLowerCase()} important to learn?`,
    '3. Which detail from the page stands out the most?',
    '4. Can you explain the concept in your own words?',
    '5. What would you review again before an exam?',
    '6. Which question would you ask a classmate about this topic?'
  ].join('\n');
}

async function generateStudyMateResponse({ text, mode }) {
  const safeText = (text || '').trim();
  if (!safeText) {
    return mode === 'quiz' ? fallbackQuiz('') : fallbackSummary('');
  }

  const apiKey = await getStoredApiKey();
  const prompt =
    mode === 'quiz'
      ? `Generate 6 concise multiple-choice-style quiz questions for a student based on this study material. Keep the language simple and educational. Include answers in a clear format. Study material:\n\n${safeText}`
      : mode === 'explain'
        ? `Explain the following study material in very simple language for a student. Keep it short, easy to understand, and helpful for revision. Study material:\n\n${safeText}`
        : `Summarize this study material in simple student-friendly language with short bullet points. Focus on main ideas and key concepts only. Study material:\n\n${safeText}`;

  if (!apiKey) {
    if (mode === 'quiz') return fallbackQuiz(safeText);
    if (mode === 'explain') return fallbackExplain(safeText);
    return fallbackSummary(safeText);
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 700
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = await response.json();
    const generated = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text)
      .join('\n')
      .trim();

    if (generated) {
      return generated.replace(/^```(?:text|markdown)?\n?|\n?```$/g, '').trim();
    }
  } catch (error) {
    console.warn('Falling back to local generation.', error);
  }

  if (mode === 'quiz') return fallbackQuiz(safeText);
  if (mode === 'explain') return fallbackExplain(safeText);
  return fallbackSummary(safeText);
}
