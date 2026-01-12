// AI-powered article summarization
import { loadModel, isModelLoaded } from './model-loader.js';

let modelCache = null;

/**
 * Summarize text
 * @param {string} text - Text to summarize
 * @param {string} format - Summary format (bullets, paragraph, qa, talking_points)
 * @param {string} length - Summary length (short, medium, long)
 * @returns {Promise<string>}
 */
export async function summarizeText(text, format = 'bullets', length = 'medium') {
  if (!text || text.length < 100) {
    return 'Text is too short to summarize.';
  }
  
  // Calculate target length
  const targetLength = calculateTargetLength(text.length, length);
  
  try {
    // Check if AI is available
    if (!isModelLoaded()) {
      // Fallback to extractive summarization
      return summarizeExtractive(text, format, targetLength);
    }
    
    // Load model if needed
    const model = await loadModel();
    modelCache = model;
    
    // Build prompt based on format
    const prompt = buildSummaryPrompt(text, format, targetLength);
    
    // Generate summary
    const result = await model(prompt, {
      max_new_tokens: targetLength,
      temperature: 0.5, // Lower for more factual summaries
      top_p: 0.9,
      do_sample: true
    });
    
    let summary = result[0].generated_text;
    
    // Extract just the summary part
    if (summary.includes(prompt)) {
      summary = summary.substring(summary.indexOf(prompt) + prompt.length).trim();
    }
    
    // Clean up
    summary = summary.split('\n\n')[0].trim();
    
    // Format based on requested format
    if (format === 'bullets') {
      summary = formatAsBullets(summary);
    } else if (format === 'qa') {
      summary = formatAsQA(summary);
    } else if (format === 'talking_points') {
      summary = await formatAsTalkingPoints(summary, text);
    }
    
    // If result is empty or too short, use extractive
    if (summary.length === 0 || summary.length < text.length * 0.05) {
      return summarizeExtractive(text, format, targetLength);
    }
    
    return summary;
  } catch (error) {
    console.error('AI summarization error:', error);
    // Fallback to extractive
    return summarizeExtractive(text, format, targetLength);
  }
}

/**
 * Calculate target summary length
 */
function calculateTargetLength(originalLength, length) {
  const ratios = {
    short: 0.1,   // 10% of original
    medium: 0.2,  // 20% of original
    long: 0.3     // 30% of original
  };
  
  const ratio = ratios[length] || ratios.medium;
  return Math.min(Math.max(Math.round(originalLength * ratio), 50), 500);
}

/**
 * Build summary prompt
 */
function buildSummaryPrompt(text, format, targetLength) {
  const formatInstructions = {
    bullets: 'Summarize the following text as bullet points. Be concise and capture the main ideas.',
    paragraph: 'Summarize the following text in a coherent paragraph. Be concise and capture the main ideas.',
    qa: 'Summarize the following text as question and answer pairs. Create 3-5 Q&A pairs covering the main points.',
    talking_points: 'Summarize the following text as talking points. Each point should be discussion-ready with context.',
    quotes: 'Extract the most important quotes or key statements from the following text.',
    timeline: 'Summarize the following text as a chronological timeline of events.',
    facts: 'Extract just the key facts, numbers, and statistics from the following text.'
  };
  
  const instruction = formatInstructions[format] || formatInstructions.bullets;
  const preview = text.substring(0, 3000); // Limit input for model
  
  return `${instruction}\n\nText: "${preview}"\n\nSummary (approximately ${targetLength} words):`;
}

/**
 * Extractive summarization (fallback)
 */
function summarizeExtractive(text, format, targetLength) {
  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
  
  if (sentences.length === 0) {
    return text.substring(0, targetLength);
  }
  
  // Simple extractive: take first N sentences
  const numSentences = Math.ceil(sentences.length * 0.2); // 20% of sentences
  const selected = sentences.slice(0, numSentences);
  
  if (format === 'bullets') {
    return selected.map(s => `• ${s.trim()}`).join('\n');
  } else if (format === 'paragraph') {
    return selected.join(' ').trim();
  } else {
    return selected.join(' ').trim();
  }
}

/**
 * Format as bullet points
 */
function formatAsBullets(text) {
  // If already has bullets, return as is
  if (text.includes('•') || text.includes('-')) {
    return text;
  }
  
  // Split by sentences or newlines
  const points = text.split(/[.!?]\s+/).filter(p => p.trim().length > 10);
  
  return points.map(p => `• ${p.trim()}`).join('\n');
}

/**
 * Format as Q&A
 */
function formatAsQA(text) {
  // Simple Q&A generation from sentences
  const sentences = text.split(/[.!?]\s+/).filter(s => s.trim().length > 20);
  
  if (sentences.length === 0) {
    return `Q: What is this about?\nA: ${text.substring(0, 200)}`;
  }
  
  const qaPairs = [];
  for (let i = 0; i < Math.min(5, sentences.length); i++) {
    const answer = sentences[i].trim();
    const question = `What is the ${i + 1 === 1 ? 'main' : 'next'} point?`;
    qaPairs.push(`Q: ${question}\nA: ${answer}`);
  }
  
  return qaPairs.join('\n\n');
}

/**
 * Format as talking points
 */
async function formatAsTalkingPoints(summary, originalText) {
  // Extract main points
  const points = summary.split(/[.!?]\s+/).filter(p => p.trim().length > 20);
  
  const talkingPoints = points.slice(0, 5).map((point, index) => {
    return `Talking Point ${index + 1}: ${point.trim()}\n  - Context: Key information from the article\n  - Discussion Starter: "What do you think about this?"`;
  });
  
  return talkingPoints.join('\n\n');
}

/**
 * Check if AI is available
 */
export async function isAIAvailable() {
  try {
    return isModelLoaded() || await loadModel() !== null;
  } catch (error) {
    return false;
  }
}

