// Article extraction utilities
/**
 * Extract article content from page
 * @returns {Promise<string|null>}
 */
export async function extractArticle() {
  // Try multiple extraction methods
  const methods = [
    extractByArticleTag,
    extractByMetaTags,
    extractByContentSelectors,
    extractByReadability
  ];
  
  for (const method of methods) {
    try {
      const content = await method();
      if (content && content.length > 500) {
        return cleanText(content);
      }
    } catch (error) {
      console.warn('Extraction method failed:', error);
    }
  }
  
  return null;
}

/**
 * Extract by <article> tag
 */
function extractByArticleTag() {
  const article = document.querySelector('article');
  if (article) {
    return article.textContent || article.innerText;
  }
  return null;
}

/**
 * Extract by meta tags
 */
function extractByMetaTags() {
  // Try Open Graph description
  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc && ogDesc.content && ogDesc.content.length > 200) {
    return ogDesc.content;
  }
  
  // Try meta description
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc && metaDesc.content && metaDesc.content.length > 200) {
    return metaDesc.content;
  }
  
  return null;
}

/**
 * Extract by common content selectors
 */
function extractByContentSelectors() {
  const selectors = [
    '.post-content',
    '.entry-content',
    '.article-body',
    '.article-content',
    '.content',
    '.post-body',
    '[role="article"]',
    '.story-body',
    '.article-text',
    '.post-text'
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      const text = element.textContent || element.innerText;
      if (text && text.length > 500) {
        return text;
      }
    }
  }
  
  return null;
}

/**
 * Extract using readability algorithm (simplified)
 */
function extractByReadability() {
  // Find main content area by analyzing text density
  const paragraphs = Array.from(document.querySelectorAll('p'));
  
  if (paragraphs.length === 0) {
    return null;
  }
  
  // Filter paragraphs by length
  const contentParagraphs = paragraphs
    .map(p => p.textContent.trim())
    .filter(text => text.length > 100);
  
  if (contentParagraphs.length < 3) {
    return null;
  }
  
  // Join paragraphs
  return contentParagraphs.join('\n\n');
}

/**
 * Clean extracted text
 */
function cleanText(text) {
  if (!text) return '';
  
  return text
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/\n{3,}/g, '\n\n') // Max 2 newlines
    .trim();
}

/**
 * Get article title
 */
export function getArticleTitle() {
  // Try multiple sources
  const sources = [
    () => document.querySelector('h1')?.textContent,
    () => document.querySelector('title')?.textContent,
    () => document.querySelector('meta[property="og:title"]')?.content,
    () => document.querySelector('meta[name="twitter:title"]')?.content
  ];
  
  for (const source of sources) {
    try {
      const title = source();
      if (title && title.trim().length > 0) {
        return title.trim();
      }
    } catch (e) {
      // Continue
    }
  }
  
  return 'Untitled Article';
}

/**
 * Get article URL
 */
export function getArticleURL() {
  return window.location.href;
}

/**
 * Check if page is likely an article
 */
export function isArticlePage() {
  // Check for article indicators
  const indicators = [
    document.querySelector('article'),
    document.querySelector('[role="article"]'),
    document.querySelector('.article'),
    document.querySelector('.post'),
    document.querySelector('.entry')
  ];
  
  return indicators.some(el => el !== null);
}

