// Options page logic for Make It Sound Like I Read It
import { getConfig, setStorageValue } from '../utils/storage.js';
import { STORAGE_KEYS, DEFAULT_CONFIG } from '../utils/config.js';

const browserAPI = typeof chrome !== 'undefined' && chrome.runtime ? chrome : browser;

// Tab switching
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    switchTab(tab);
  });
});

function switchTab(tabName) {
  // Update nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
  
  // Update tabs
  document.querySelectorAll('.options-tab').forEach(tab => {
    tab.classList.toggle('active', tab.id === `${tabName}-tab`);
  });
  
  // Load tab-specific data
  if (tabName === 'history') {
    loadHistory();
  } else if (tabName === 'formats') {
    loadFormats();
  }
}

// Load and display settings
async function loadSettings() {
  try {
    const config = await getConfig();
    const settings = { ...DEFAULT_CONFIG, ...config };
    
    document.getElementById('auto-summarize').checked = settings.autoSummarize || false;
    document.getElementById('ai-enabled').checked = settings.aiEnabled !== false;
    document.getElementById('save-history').checked = settings.saveHistory !== false;
    document.getElementById('max-history').value = settings.maxHistoryItems || 50;
    document.getElementById('default-format').value = settings.defaultFormat || 'bullets';
    document.getElementById('default-length').value = settings.defaultLength || 'medium';
  } catch (error) {
    console.error('Error loading settings:', error);
  }
}

// Save settings
async function saveSettings() {
  try {
    const config = {
      autoSummarize: document.getElementById('auto-summarize').checked,
      aiEnabled: document.getElementById('ai-enabled').checked,
      saveHistory: document.getElementById('save-history').checked,
      maxHistoryItems: parseInt(document.getElementById('max-history').value) || 50,
      defaultFormat: document.getElementById('default-format').value,
      defaultLength: document.getElementById('default-length').value
    };
    
    await setStorageValue(STORAGE_KEYS.CONFIG, config);
    browserAPI.runtime.sendMessage({ action: 'saveConfig', config });
    
    showMessage('Settings saved!', 'success');
  } catch (error) {
    console.error('Error saving settings:', error);
    showMessage('Failed to save settings', 'error');
  }
}

// Settings event listeners
document.getElementById('auto-summarize').addEventListener('change', saveSettings);
document.getElementById('ai-enabled').addEventListener('change', saveSettings);
document.getElementById('save-history').addEventListener('change', saveSettings);
document.getElementById('max-history').addEventListener('change', saveSettings);
document.getElementById('default-format').addEventListener('change', saveSettings);
document.getElementById('default-length').addEventListener('change', saveSettings);

// Load formats
async function loadFormats() {
  try {
    const config = await getConfig();
    const formats = config.formats || DEFAULT_CONFIG.formats;
    
    document.querySelectorAll('.format-item input[type="checkbox"]').forEach(checkbox => {
      const format = checkbox.dataset.format;
      checkbox.checked = formats[format] !== false;
    });
  } catch (error) {
    console.error('Error loading formats:', error);
  }
}

// Save formats
document.querySelectorAll('.format-item input[type="checkbox"]').forEach(checkbox => {
  checkbox.addEventListener('change', async () => {
    await saveFormats();
  });
});

async function saveFormats() {
  try {
    const config = await getConfig();
    const formats = {};
    
    document.querySelectorAll('.format-item input[type="checkbox"]').forEach(checkbox => {
      formats[checkbox.dataset.format] = checkbox.checked;
    });
    
    config.formats = formats;
    await setStorageValue(STORAGE_KEYS.CONFIG, config);
    browserAPI.runtime.sendMessage({ action: 'saveConfig', config });
    
    showMessage('Formats updated!', 'success');
  } catch (error) {
    console.error('Error saving formats:', error);
    showMessage('Failed to update formats', 'error');
  }
}

// Load history
async function loadHistory() {
  try {
    const response = await browserAPI.runtime.sendMessage({ action: 'getHistory' });
    const history = response.history || [];
    
    const list = document.getElementById('history-list-full');
    
    if (history.length === 0) {
      list.innerHTML = '<p style="color: var(--text-muted); padding: 16px; text-align: center;">No summary history yet.</p>';
      return;
    }
    
    list.innerHTML = history.map(entry => {
      const date = new Date(entry.timestamp);
      return `
        <div class="history-item-full">
          <div class="history-header">
            <span>${entry.format}</span>
            <span>${date.toLocaleString()}</span>
          </div>
          <div class="history-title">${escapeHtml(entry.title)}</div>
          <div class="history-summary">${escapeHtml(entry.summary)}</div>
        </div>
      `;
    }).join('');
  } catch (error) {
    console.error('Error loading history:', error);
  }
}

// Clear history
document.getElementById('clear-history-btn').addEventListener('click', async () => {
  if (!confirm('Are you sure you want to clear all summary history?')) {
    return;
  }
  
  try {
    await browserAPI.runtime.sendMessage({ action: 'clearHistory' });
    await loadHistory();
    showMessage('History cleared!', 'success');
  } catch (error) {
    console.error('Error clearing history:', error);
    showMessage('Failed to clear history', 'error');
  }
});

// Export history
document.getElementById('export-history-btn').addEventListener('click', async () => {
  try {
    const response = await browserAPI.runtime.sendMessage({ action: 'exportHistory' });
    const history = response.history || [];
    
    const dataStr = JSON.stringify(history, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `summary-history-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
    showMessage('History exported!', 'success');
  } catch (error) {
    console.error('Error exporting history:', error);
    showMessage('Failed to export history', 'error');
  }
});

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
  `;
  msgDiv.textContent = message;
  document.body.appendChild(msgDiv);
  
  setTimeout(() => {
    msgDiv.remove();
  }, 3000);
}

// Initialize
loadSettings();
loadFormats();
switchTab('general');
