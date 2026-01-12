// Default configuration values for Make It Sound Like I Read It
export const DEFAULT_CONFIG = {
  // Summarization settings
  defaultFormat: 'bullets', // bullets, paragraph, qa, talking_points, quotes
  defaultLength: 'medium', // short, medium, long
  
  // Auto-summarize settings
  autoSummarize: false, // Automatically summarize on page load
  
  // Format settings
  formats: {
    bullets: true,
    paragraph: true,
    qa: true,
    talking_points: true,
    quotes: true,
    timeline: true,
    facts: true
  },
  
  // AI settings
  aiEnabled: true,
  useLocalAI: true,
  aiFallback: true,
  
  // Highlight settings
  smartHighlights: true,
  highlightColor: '#fff3cd',
  
  // History settings
  saveHistory: true,
  maxHistoryItems: 50,
  
  // PDF settings
  pdfSupport: true,
  
  // Data retention
  dataRetentionDays: 90,
  autoCleanup: true
};

export const STORAGE_KEYS = {
  CONFIG: 'summaryConfig',
  SUMMARY_HISTORY: 'summaryHistory',
  PDF_CACHE: 'pdfCache',
  FORMAT_PREFERENCES: 'formatPreferences',
  USAGE_STATS: 'usageStats'
};
