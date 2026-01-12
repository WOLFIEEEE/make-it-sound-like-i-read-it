// Background service worker for Make It Sound Like I Read It
import { getConfig, setStorageValue } from '../utils/storage.js';
import { STORAGE_KEYS, DEFAULT_CONFIG } from '../utils/config.js';
import { summarizeText } from '../ai/summarizer.js';

const browserAPI = typeof chrome !== 'undefined' && chrome.runtime ? chrome : browser;

// Initialize on install
browserAPI.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // Initialize default config
    const config = await getConfig();
    if (!config.defaultFormat) {
      await setStorageValue(STORAGE_KEYS.CONFIG, DEFAULT_CONFIG);
    }
    
    console.log('Make It Sound Like I Read It extension installed');
  } else if (details.reason === 'update') {
    console.log('Make It Sound Like I Read It extension updated');
  }
});

// Handle messages from content scripts and popup
browserAPI.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const safeSendResponse = (data) => {
    try {
      sendResponse(data);
    } catch (e) {
      console.error('Error sending response:', e);
    }
  };
  
  (async () => {
    try {
      switch (message.action) {
        case 'summarizeArticle':
        case 'summarizeText':
          // Summarize text
          const config = await getConfig();
          const format = message.format || config.defaultFormat || 'bullets';
          const length = message.length || config.defaultLength || 'medium';
          
          const summary = await summarizeText(message.text, format, length);
          
          // Save to history
          await saveToHistory(message.text, summary, format, message.title, message.url);
          
          safeSendResponse({ 
            success: true, 
            summary,
            format
          });
          break;
        
        case 'getConfig':
          const cfg = await getConfig();
          safeSendResponse({ config: cfg });
          break;
        
        case 'saveConfig':
          await setStorageValue(STORAGE_KEYS.CONFIG, message.config);
          safeSendResponse({ success: true });
          break;
        
        case 'getHistory':
          const history = await getHistory();
          safeSendResponse({ history });
          break;
        
        case 'clearHistory':
          await clearHistory();
          safeSendResponse({ success: true });
          break;
        
        case 'exportHistory':
          const hist = await getHistory();
          safeSendResponse({ history: hist });
          break;
        
        default:
          safeSendResponse({ error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      safeSendResponse({ error: error.message || 'Unknown error' });
    }
  })();
  
  return true; // Keep message channel open for async response
});

// History management
async function saveToHistory(original, summary, format, title, url) {
  try {
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.SUMMARY_HISTORY);
    const history = result[STORAGE_KEYS.SUMMARY_HISTORY] || [];
    
    const entry = {
      id: Date.now().toString(),
      original: original.substring(0, 1000), // Store preview only
      summary,
      format,
      title: title || 'Untitled',
      url: url || '',
      timestamp: Date.now()
    };
    
    history.unshift(entry);
    
    // Limit history size
    const config = await getConfig();
    const maxItems = config.maxHistoryItems || 50;
    if (history.length > maxItems) {
      history.splice(maxItems);
    }
    
    await browserAPI.storage.local.set({ [STORAGE_KEYS.SUMMARY_HISTORY]: history });
  } catch (error) {
    console.error('Error saving to history:', error);
  }
}

async function getHistory() {
  try {
    const result = await browserAPI.storage.local.get(STORAGE_KEYS.SUMMARY_HISTORY);
    return result[STORAGE_KEYS.SUMMARY_HISTORY] || [];
  } catch (error) {
    console.error('Error getting history:', error);
    return [];
  }
}

async function clearHistory() {
  await browserAPI.storage.local.set({ [STORAGE_KEYS.SUMMARY_HISTORY]: [] });
}
