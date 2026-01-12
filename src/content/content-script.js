// Content script for Make It Sound Like I Read It
import { extractArticle, getArticleTitle, isArticlePage } from '../utils/article-extractor.js';
import { getConfig } from '../utils/storage.js';

const browserAPI = typeof chrome !== 'undefined' && chrome.runtime ? chrome : browser;

// State
let articleContent = null;
let articleTitle = null;

/**
 * Initialize article detection
 */
async function initializeArticleDetection() {
  // Wait for page to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', detectArticle);
  } else {
    detectArticle();
  }
}

/**
 * Detect and extract article
 */
async function detectArticle() {
  try {
    // Check if this is likely an article page
    if (!isArticlePage()) {
      return;
    }
    
    // Extract article content
    articleContent = await extractArticle();
    articleTitle = getArticleTitle();
    
    if (articleContent && articleContent.length > 500) {
      // Show summarize button
      showSummarizeButton();
      
      // Auto-summarize if enabled
      const config = await getConfig();
      if (config.autoSummarize) {
        summarizeArticle();
      }
    }
  } catch (error) {
    console.error('Error detecting article:', error);
  }
}

/**
 * Show summarize button
 */
function showSummarizeButton() {
  // Remove existing button
  const existing = document.getElementById('summary-btn');
  if (existing) {
    existing.remove();
  }
  
  // Create button
  const button = document.createElement('button');
  button.id = 'summary-btn';
  button.className = 'summary-button';
  button.innerHTML = '📝 Summarize Article';
  button.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10000;
    padding: 12px 20px;
    background: #ffc107;
    color: #000;
    border: none;
    border-radius: 8px;
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    transition: all 0.2s;
  `;
  
  button.addEventListener('mouseenter', () => {
    button.style.background = '#ffb300';
  });
  
  button.addEventListener('mouseleave', () => {
    button.style.background = '#ffc107';
  });
  
  button.addEventListener('click', () => {
    summarizeArticle();
  });
  
  document.body.appendChild(button);
}

// Store extracted content and summaries for format switching
let extractedContent = null;
let generatedSummaries = {}; // Store summaries by format

/**
 * Summarize article
 */
async function summarizeArticle() {
  if (!articleContent) {
    // Show extraction progress
    showExtractionProgress();
    articleContent = await extractArticle();
    hideExtractionProgress();
  }
  
  if (!articleContent || articleContent.length < 500) {
    showMessage('No article content found on this page', 'error');
    return;
  }
  
  extractedContent = articleContent;
  
  try {
    // Show loading state
    const button = document.getElementById('summary-btn');
    if (button) {
      button.disabled = true;
      button.innerHTML = '⏳ Summarizing...';
    }
    
    // Show progress overlay
    const progressOverlay = showProgressOverlay();
    
    // Send to background for summarization
    const response = await browserAPI.runtime.sendMessage({
      action: 'summarizeArticle',
      text: articleContent,
      title: articleTitle,
      url: window.location.href,
      format: 'bullets' // Default format
    });
    
    // Hide progress
    hideProgressOverlay(progressOverlay);
    
    if (button) {
      button.disabled = false;
      button.innerHTML = '📝 Summarize Article';
    }
    
    if (response.success && response.summary) {
      // Store summary
      generatedSummaries['bullets'] = response.summary;
      generatedSummaries['originalText'] = articleContent;
      
      showSummaryOverlay(response.summary, 'bullets', true);
    } else {
      showMessage('Failed to summarize article', 'error');
    }
  } catch (error) {
    console.error('Error summarizing article:', error);
    showMessage('Failed to summarize article', 'error');
    const button = document.getElementById('summary-btn');
    if (button) {
      button.disabled = false;
      button.innerHTML = '📝 Summarize Article';
    }
  }
}

/**
 * Show extraction progress
 */
function showExtractionProgress() {
  const progress = document.createElement('div');
  progress.id = 'extraction-progress';
  progress.style.cssText = `
    position: fixed;
    top: 80px;
    right: 20px;
    z-index: 10000;
    padding: 12px 20px;
    background: #3b82f6;
    color: white;
    border-radius: 8px;
    font-size: 14px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  `;
  progress.textContent = '📄 Extracting article content...';
  document.body.appendChild(progress);
}

/**
 * Hide extraction progress
 */
function hideExtractionProgress() {
  const progress = document.getElementById('extraction-progress');
  if (progress) {
    progress.remove();
  }
}

/**
 * Show progress overlay
 */
function showProgressOverlay() {
  const overlay = document.createElement('div');
  overlay.id = 'summary-progress-overlay';
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.7);
    z-index: 10002;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 20px;
  `;
  
  const spinner = document.createElement('div');
  spinner.style.cssText = `
    width: 50px;
    height: 50px;
    border: 4px solid rgba(255,255,255,0.3);
    border-top: 4px solid #ffc107;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  `;
  
  const style = document.createElement('style');
  style.textContent = `
    @keyframes spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
  
  const text = document.createElement('div');
  text.style.cssText = `
    color: white;
    font-size: 16px;
    font-weight: 500;
  `;
  text.textContent = 'Summarizing article...';
  
  const progressBar = document.createElement('div');
  progressBar.style.cssText = `
    width: 300px;
    height: 4px;
    background: rgba(255,255,255,0.3);
    border-radius: 2px;
    overflow: hidden;
  `;
  
  const progressFill = document.createElement('div');
  progressFill.id = 'progress-fill';
  progressFill.style.cssText = `
    height: 100%;
    background: #ffc107;
    width: 0%;
    transition: width 0.3s ease;
  `;
  progressBar.appendChild(progressFill);
  
  overlay.appendChild(spinner);
  overlay.appendChild(text);
  overlay.appendChild(progressBar);
  document.body.appendChild(overlay);
  
  // Simulate progress
  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.random() * 15;
    if (progress > 90) progress = 90;
    progressFill.style.width = `${progress}%`;
  }, 300);
  
  overlay.dataset.interval = interval;
  
  return overlay;
}

/**
 * Hide progress overlay
 */
function hideProgressOverlay(overlay) {
  if (overlay) {
    if (overlay.dataset.interval) {
      clearInterval(overlay.dataset.interval);
    }
    const progressFill = overlay.querySelector('#progress-fill');
    if (progressFill) {
      progressFill.style.width = '100%';
    }
    setTimeout(() => {
      overlay.remove();
    }, 300);
  }
}

/**
 * Show summary overlay with format switching
 */
function showSummaryOverlay(summary, format, canSwitchFormats = false) {
  // Remove existing overlay
  const existing = document.getElementById('summary-overlay');
  if (existing) {
    existing.remove();
  }
  
  // Create overlay
  const overlay = document.createElement('div');
  overlay.id = 'summary-overlay';
  overlay.className = 'summary-overlay';
  
  overlay.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0,0,0,0.5);
    z-index: 10001;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  `;
  
  const content = document.createElement('div');
  content.style.cssText = `
    background: white;
    border-radius: 12px;
    padding: 24px;
    max-width: 800px;
    max-height: 85vh;
    overflow-y: auto;
    box-shadow: 0 8px 24px rgba(0,0,0,0.2);
  `;
  
  // Format selector if can switch
  const formatSelector = canSwitchFormats ? `
    <div style="margin-bottom: 16px; padding: 12px; background: #f8f9fa; border-radius: 6px;">
      <label style="font-size: 12px; font-weight: 600; color: #666; margin-bottom: 8px; display: block;">Quick Format Switch:</label>
      <div style="display: flex; gap: 8px; flex-wrap: wrap;">
        <button class="format-btn" data-format="bullets" style="padding: 6px 12px; background: ${format === 'bullets' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Bullets</button>
        <button class="format-btn" data-format="paragraph" style="padding: 6px 12px; background: ${format === 'paragraph' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Paragraph</button>
        <button class="format-btn" data-format="qa" style="padding: 6px 12px; background: ${format === 'qa' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Q&A</button>
        <button class="format-btn" data-format="talking_points" style="padding: 6px 12px; background: ${format === 'talking_points' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Talking Points</button>
        <button class="format-btn" data-format="quotes" style="padding: 6px 12px; background: ${format === 'quotes' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Quotes</button>
        <button class="format-btn" data-format="facts" style="padding: 6px 12px; background: ${format === 'facts' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Facts</button>
      </div>
      <div style="margin-top: 8px; font-size: 11px; color: #999; font-style: italic;">💡 Switch formats instantly without re-processing</div>
    </div>
  ` : '';
  
  content.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
      <h2 style="margin: 0; font-size: 20px;">Article Summary</h2>
      <button id="close-summary" style="background: none; border: none; font-size: 24px; cursor: pointer; color: #999; padding: 4px; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 4px; transition: background 0.2s;">×</button>
    </div>
    ${formatSelector}
    <div style="margin-bottom: 12px; font-size: 12px; color: #666;">
      <span id="current-format-label" style="font-weight: 600;">Format: ${format.charAt(0).toUpperCase() + format.slice(1).replace('_', ' ')}</span>
      <span id="format-loading" style="display: none; margin-left: 8px; color: #ffc107;">⏳ Generating...</span>
    </div>
    <div id="summary-content" style="line-height: 1.6; white-space: pre-wrap; font-size: 14px; padding: 16px; background: #f8f9fa; border-radius: 6px; border: 1px solid #e0e0e0; min-height: 100px; max-height: 400px; overflow-y: auto;">${escapeHtml(summary)}</div>
    <div style="margin-top: 16px; display: flex; gap: 8px; flex-wrap: wrap;">
      <button id="copy-summary" style="padding: 8px 16px; background: #ffc107; border: none; border-radius: 4px; cursor: pointer; font-weight: 500; color: #000;">Copy</button>
      <button id="export-summary" style="padding: 8px 16px; background: #e0e0e0; border: none; border-radius: 4px; cursor: pointer; font-weight: 500;">Export</button>
    </div>
  `;
  
  overlay.appendChild(content);
  document.body.appendChild(overlay);
  
  // Store current format
  overlay.dataset.currentFormat = format;
  
  // Close button
  content.querySelector('#close-summary').addEventListener('click', () => {
    overlay.remove();
  });
  
  content.querySelector('#close-summary').addEventListener('mouseenter', function() {
    this.style.background = '#f0f0f0';
  });
  
  content.querySelector('#close-summary').addEventListener('mouseleave', function() {
    this.style.background = 'transparent';
  });
  
  // Format switching buttons
  if (canSwitchFormats) {
    content.querySelectorAll('.format-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const newFormat = btn.dataset.format;
        if (newFormat === format) return; // Already showing this format
        
        // Show loading
        const loadingEl = content.querySelector('#format-loading');
        const contentEl = content.querySelector('#summary-content');
        loadingEl.style.display = 'inline';
        contentEl.style.opacity = '0.5';
        
        // Check if we already have this format
        if (generatedSummaries[newFormat]) {
          // Switch instantly
          contentEl.textContent = generatedSummaries[newFormat];
          contentEl.style.opacity = '1';
          loadingEl.style.display = 'none';
          
          // Update active button
          content.querySelectorAll('.format-btn').forEach(b => {
            b.style.background = b.dataset.format === newFormat ? '#ffc107' : '#e0e0e0';
          });
          
          overlay.dataset.currentFormat = newFormat;
          const formatLabel = content.querySelector('#current-format-label');
          formatLabel.textContent = `Format: ${newFormat.charAt(0).toUpperCase() + newFormat.slice(1).replace('_', ' ')}`;
        } else {
          // Generate new format
          try {
            const response = await browserAPI.runtime.sendMessage({
              action: 'summarizeText',
              text: generatedSummaries['originalText'] || extractedContent,
              format: newFormat,
              length: 'medium'
            });
            
            if (response.success && response.summary) {
              generatedSummaries[newFormat] = response.summary;
              contentEl.textContent = response.summary;
              contentEl.style.opacity = '1';
              loadingEl.style.display = 'none';
              
              // Update active button
              content.querySelectorAll('.format-btn').forEach(b => {
                b.style.background = b.dataset.format === newFormat ? '#ffc107' : '#e0e0e0';
              });
              
              overlay.dataset.currentFormat = newFormat;
              const formatLabel = content.querySelector('#current-format-label');
              formatLabel.textContent = `Format: ${newFormat.charAt(0).toUpperCase() + newFormat.slice(1).replace('_', ' ')}`;
            }
          } catch (error) {
            console.error('Error switching format:', error);
            loadingEl.style.display = 'none';
            contentEl.style.opacity = '1';
            showMessage('Failed to switch format', 'error');
          }
        }
      });
    });
  }
  
  // Copy button
  content.querySelector('#copy-summary').addEventListener('click', () => {
    const currentSummary = content.querySelector('#summary-content').textContent;
    navigator.clipboard.writeText(currentSummary).then(() => {
      const btn = content.querySelector('#copy-summary');
      btn.textContent = 'Copied!';
      setTimeout(() => {
        btn.textContent = 'Copy';
      }, 2000);
    });
  });
  
  // Export button
  content.querySelector('#export-summary').addEventListener('click', () => {
    const currentSummary = content.querySelector('#summary-content').textContent;
    const blob = new Blob([currentSummary], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `summary-${overlay.dataset.currentFormat}-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  });
  
  // Close on Escape
  const escapeHandler = (e) => {
    if (e.key === 'Escape') {
      overlay.remove();
      document.removeEventListener('keydown', escapeHandler);
    }
  };
  document.addEventListener('keydown', escapeHandler);
  
  // Close on outside click
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.remove();
    }
  });
}

/**
 * Show message
 */
function showMessage(message, type = 'info') {
  const msgDiv = document.createElement('div');
  msgDiv.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#3b82f6'};
    color: white;
    border-radius: 8px;
    z-index: 10002;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    font-size: 14px;
  `;
  msgDiv.textContent = message;
  document.body.appendChild(msgDiv);
  
  setTimeout(() => {
    msgDiv.remove();
  }, 3000);
}

/**
 * Escape HTML
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Handle messages from background
browserAPI.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'summarizeCurrentPage') {
    summarizeArticle().then(() => {
      sendResponse({ success: true });
    });
    return true;
  }
});

// Initialize
initializeArticleDetection();

// Re-detect on dynamic content
const observer = new MutationObserver(() => {
  if (!articleContent && isArticlePage()) {
    detectArticle();
  }
});

observer.observe(document.body, {
  childList: true,
  subtree: true
});
