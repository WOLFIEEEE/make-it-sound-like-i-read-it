// Popup UI logic for Make It Sound Like I Read It
const browserAPI = typeof chrome !== 'undefined' && chrome.runtime ? chrome : browser;

// State
let summaryHistory = [];

// Store summaries for format switching
let currentSummaries = {};
let currentOriginalText = '';

// Summarize text
async function summarizeText() {
  const text = document.getElementById('summarize-input').value.trim();
  const format = document.getElementById('format-select').value;
  const length = document.getElementById('length-select').value;
  
  if (!text) {
    showMessage('Please enter some text to summarize', 'error');
    return;
  }
  
  if (text.length < 100) {
    showMessage('Text is too short to summarize (minimum 100 characters)', 'error');
    return;
  }
  
  try {
    // Show loading state
    const btn = document.getElementById('summarize-btn');
    const originalBtnText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ Summarizing...';
    
    const resultDiv = document.getElementById('summarize-result');
    const outputDiv = document.getElementById('summarize-output');
    outputDiv.textContent = 'Summarizing...';
    resultDiv.style.display = 'block';
    
    // Show progress
    showProgressInPopup();
    
    // Store original text
    currentOriginalText = text;
    
    // Summarize
    const response = await browserAPI.runtime.sendMessage({
      action: 'summarizeText',
      text: text,
      format: format,
      length: length
    });
    
    // Hide progress
    hideProgressInPopup();
    
    btn.disabled = false;
    btn.textContent = originalBtnText;
    
    if (response.success && response.summary) {
      outputDiv.textContent = response.summary;
      currentSummaries[format] = response.summary;
      currentSummaries['originalText'] = text;
      
      // Add format switcher
      addFormatSwitcher(format);
      
      showMessage('Summary generated! Switch formats below.', 'success');
      
      // Load history
      await loadHistory();
    } else {
      showMessage('Failed to generate summary', 'error');
      resultDiv.style.display = 'none';
    }
  } catch (error) {
    console.error('Error summarizing text:', error);
    showMessage('Failed to generate summary', 'error');
    document.getElementById('summarize-result').style.display = 'none';
    const btn = document.getElementById('summarize-btn');
    btn.disabled = false;
    btn.textContent = 'Summarize';
    hideProgressInPopup();
  }
}

/**
 * Show progress in popup
 */
function showProgressInPopup() {
  const resultDiv = document.getElementById('summarize-result');
  const outputDiv = document.getElementById('summarize-output');
  
  // Create progress bar
  const progressBar = document.createElement('div');
  progressBar.id = 'summary-progress-bar';
  progressBar.style.cssText = `
    width: 100%;
    height: 4px;
    background: #e0e0e0;
    border-radius: 2px;
    overflow: hidden;
    margin-bottom: 12px;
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
  
  outputDiv.parentNode.insertBefore(progressBar, outputDiv);
  
  // Animate progress
  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.random() * 15;
    if (progress > 90) progress = 90;
    progressFill.style.width = `${progress}%`;
  }, 300);
  
  progressBar.dataset.interval = interval;
}

/**
 * Hide progress in popup
 */
function hideProgressInPopup() {
  const progressBar = document.getElementById('summary-progress-bar');
  if (progressBar) {
    if (progressBar.dataset.interval) {
      clearInterval(progressBar.dataset.interval);
    }
    const progressFill = progressBar.querySelector('#progress-fill');
    if (progressFill) {
      progressFill.style.width = '100%';
    }
    setTimeout(() => {
      progressBar.remove();
    }, 300);
  }
}

/**
 * Add format switcher to result
 */
function addFormatSwitcher(currentFormat) {
  // Remove existing switcher
  const existing = document.getElementById('format-switcher');
  if (existing) {
    existing.remove();
  }
  
  const resultDiv = document.getElementById('summarize-result');
  const outputDiv = document.getElementById('summarize-output');
  
  const switcher = document.createElement('div');
  switcher.id = 'format-switcher';
  switcher.style.cssText = `
    margin-bottom: 12px;
    padding: 12px;
    background: #f8f9fa;
    border-radius: 6px;
    border-left: 3px solid #ffc107;
  `;
  
  switcher.innerHTML = `
    <div style="font-size: 12px; font-weight: 600; color: #666; margin-bottom: 8px;">Quick Format Switch:</div>
    <div style="display: flex; gap: 6px; flex-wrap: wrap;">
      <button class="format-switch-btn" data-format="bullets" style="padding: 4px 10px; background: ${currentFormat === 'bullets' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 11px; font-weight: 500;">Bullets</button>
      <button class="format-switch-btn" data-format="paragraph" style="padding: 4px 10px; background: ${currentFormat === 'paragraph' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 11px; font-weight: 500;">Paragraph</button>
      <button class="format-switch-btn" data-format="qa" style="padding: 4px 10px; background: ${currentFormat === 'qa' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 11px; font-weight: 500;">Q&A</button>
      <button class="format-switch-btn" data-format="talking_points" style="padding: 4px 10px; background: ${currentFormat === 'talking_points' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 11px; font-weight: 500;">Talking Points</button>
      <button class="format-switch-btn" data-format="quotes" style="padding: 4px 10px; background: ${currentFormat === 'quotes' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 11px; font-weight: 500;">Quotes</button>
      <button class="format-switch-btn" data-format="facts" style="padding: 4px 10px; background: ${currentFormat === 'facts' ? '#ffc107' : '#e0e0e0'}; border: none; border-radius: 4px; cursor: pointer; font-size: 11px; font-weight: 500;">Facts</button>
    </div>
    <div style="margin-top: 6px; font-size: 10px; color: #999; font-style: italic;">💡 Switch formats instantly</div>
  `;
  
  resultDiv.insertBefore(switcher, outputDiv);
  
  // Add event listeners
  switcher.querySelectorAll('.format-switch-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const newFormat = btn.dataset.format;
      if (newFormat === currentFormat) return;
      
      // Show loading
      outputDiv.textContent = 'Switching format...';
      outputDiv.style.opacity = '0.5';
      
      // Check if we have this format cached
      if (currentSummaries[newFormat]) {
        // Switch instantly
        outputDiv.textContent = currentSummaries[newFormat];
        outputDiv.style.opacity = '1';
        
        // Update active button
        switcher.querySelectorAll('.format-switch-btn').forEach(b => {
          b.style.background = b.dataset.format === newFormat ? '#ffc107' : '#e0e0e0';
        });
        
        currentFormat = newFormat;
      } else {
        // Generate new format
        try {
          const response = await browserAPI.runtime.sendMessage({
            action: 'summarizeText',
            text: currentOriginalText,
            format: newFormat,
            length: document.getElementById('length-select').value
          });
          
          if (response.success && response.summary) {
            currentSummaries[newFormat] = response.summary;
            outputDiv.textContent = response.summary;
            outputDiv.style.opacity = '1';
            
            // Update active button
            switcher.querySelectorAll('.format-switch-btn').forEach(b => {
              b.style.background = b.dataset.format === newFormat ? '#ffc107' : '#e0e0e0';
            });
            
            currentFormat = newFormat;
          }
        } catch (error) {
          console.error('Error switching format:', error);
          outputDiv.style.opacity = '1';
          showMessage('Failed to switch format', 'error');
        }
      }
    });
  });
}

// Summarize current page
async function summarizeCurrentPage() {
  try {
    const btn = document.getElementById('summarize-page-btn');
    const originalBtnText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ Processing...';
    
    const tabs = await browserAPI.tabs.query({ active: true, currentWindow: true });
    if (tabs.length === 0) {
      showMessage('No active tab found', 'error');
      btn.disabled = false;
      btn.textContent = originalBtnText;
      return;
    }
    
    // Send message to content script
    await browserAPI.tabs.sendMessage(tabs[0].id, {
      action: 'summarizeCurrentPage'
    });
    
    showMessage('Summarizing page...', 'info');
    window.close();
  } catch (error) {
    console.error('Error summarizing page:', error);
    showMessage('Failed to summarize page. Make sure you\'re on a valid article page.', 'error');
    const btn = document.getElementById('summarize-page-btn');
    btn.disabled = false;
    btn.textContent = 'Summarize Current Page';
  }
}

// Copy summary
function copySummary() {
  const output = document.getElementById('summarize-output').textContent;
  navigator.clipboard.writeText(output).then(() => {
    showMessage('Copied to clipboard!', 'success');
    const btn = document.getElementById('copy-summary-btn');
    btn.textContent = 'Copied!';
    setTimeout(() => {
      btn.textContent = 'Copy';
    }, 2000);
  }).catch(err => {
    showMessage('Failed to copy', 'error');
  });
}

// Export summary
function exportSummary() {
  const output = document.getElementById('summarize-output').textContent;
  const format = document.getElementById('format-select').value;
  
  const blob = new Blob([output], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `summary-${format}-${Date.now()}.txt`;
  link.click();
  URL.revokeObjectURL(url);
  
  showMessage('Summary exported!', 'success');
}

// Load history
async function loadHistory() {
  try {
    const response = await browserAPI.runtime.sendMessage({ action: 'getHistory' });
    summaryHistory = response.history || [];
    
    const historySection = document.getElementById('history-section');
    const historyList = document.getElementById('history-list');
    
    if (summaryHistory.length === 0) {
      historySection.style.display = 'none';
      return;
    }
    
    historySection.style.display = 'block';
    historyList.innerHTML = summaryHistory.slice(0, 5).map(entry => {
      const date = new Date(entry.timestamp);
      return `
        <div class="history-item" onclick="useHistoryItem('${entry.id}')">
          <div class="history-header">
            <span class="history-title">${escapeHtml(entry.title)}</span>
            <span class="history-date">${date.toLocaleTimeString()}</span>
          </div>
          <div class="history-format">${entry.format}</div>
          <div class="history-summary">${escapeHtml(entry.summary.substring(0, 100))}${entry.summary.length > 100 ? '...' : ''}</div>
        </div>
      `;
    }).join('');
  } catch (error) {
    console.error('Error loading history:', error);
  }
}

// Use history item
window.useHistoryItem = function(id) {
  const entry = summaryHistory.find(e => e.id === id);
  if (entry) {
    document.getElementById('summarize-input').value = entry.original;
    document.getElementById('format-select').value = entry.format;
    document.getElementById('summarize-output').textContent = entry.summary;
    document.getElementById('summarize-result').style.display = 'block';
  }
};

// Utility functions
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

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
    z-index: 10000;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    font-size: 14px;
  `;
  msgDiv.textContent = message;
  document.body.appendChild(msgDiv);
  
  setTimeout(() => {
    msgDiv.remove();
  }, 3000);
}

// Event listeners
document.getElementById('summarize-btn').addEventListener('click', summarizeText);

document.getElementById('summarize-page-btn').addEventListener('click', summarizeCurrentPage);

document.getElementById('copy-summary-btn').addEventListener('click', copySummary);

document.getElementById('export-summary-btn').addEventListener('click', exportSummary);

document.getElementById('settings-btn').addEventListener('click', () => {
  browserAPI.runtime.openOptionsPage();
});

document.getElementById('view-settings-btn').addEventListener('click', () => {
  browserAPI.runtime.openOptionsPage();
});

// Enter key to summarize (Ctrl+Enter)
document.getElementById('summarize-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.ctrlKey) {
    summarizeText();
  }
});

// Initialize
loadHistory();
