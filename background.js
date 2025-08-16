// Extension installed/updated
chrome.runtime.onInstalled.addListener(() => {
  console.log('Copy Tab URLs extension installed');
});

// Handle keyboard commands
chrome.commands.onCommand.addListener(async (command) => {
  console.log('Command received:', command);
  
  if (command === 'copy-selected-tabs') {
    await copySelectedTabs();
  }
});

// Function to copy URLs from selected tabs
async function copySelectedTabs() {
  try {
    // Get all tabs in the current window
    const tabs = await chrome.tabs.query({ currentWindow: true });
    
    // Filter to only selected (highlighted) tabs
    const selectedTabs = tabs.filter(tab => tab.highlighted);
    
    if (selectedTabs.length === 0) {
      showNotification('No tabs selected. Select multiple tabs first.', 'error');
      return;
    }
    
    // Extract URLs from selected tabs
    const urls = selectedTabs.map(tab => tab.url).filter(url => url && url !== 'chrome://newtab/');
    
    if (urls.length === 0) {
      showNotification('No valid URLs found in selected tabs', 'error');
      return;
    }
    
    const success = await copyUrlsToClipboard(urls);
    if (success) {
      showNotification(`Copied ${urls.length} URLs from selected tabs`, 'success');
      await saveToHistory(urls, 'selected');
    } else {
      showNotification('Failed to copy URLs to clipboard', 'error');
    }
    
  } catch (error) {
    console.error('Error copying selected tab URLs:', error);
    showNotification('Error copying selected tab URLs', 'error');
  }
}

// Function to copy URLs to clipboard
async function copyUrlsToClipboard(urls) {
  try {
    const urlText = urls.join('\n');
    
    // Create a temporary popup window to handle clipboard copying
    const popup = await chrome.windows.create({
      url: 'data:text/html,<html><body><script>navigator.clipboard.writeText(decodeURIComponent(location.hash.slice(1))).then(() => window.close()).catch(() => window.close());</script></body></html>#' + encodeURIComponent(urlText),
      type: 'popup',
      width: 1,
      height: 1,
      left: -1000,
      top: -1000
    });
    
    // Wait a moment for the popup to complete the copy operation
    setTimeout(() => {
      chrome.windows.remove(popup.id);
    }, 1000);
    
    return true;
  } catch (error) {
    console.error('Error copying to clipboard:', error);
    return false;
  }
}

// Function to save URLs to history
async function saveToHistory(urls, type) {
  try {
    const result = await chrome.storage.local.get('urlHistory');
    const history = result.urlHistory || [];
    
    const newEntry = {
      urls: urls,
      type: type,
      timestamp: new Date().toISOString(),
      count: urls.length
    };
    
    // Add to beginning of history (most recent first)
    history.unshift(newEntry);
    
    // Keep only last 10 entries
    if (history.length > 10) {
      history.splice(10);
    }
    
    await chrome.storage.local.set({ 'urlHistory': history });
  } catch (error) {
    console.error('Error saving to history:', error);
  }
}

// Function to show notification
function showNotification(message, type = 'success') {
  const badgeText = type === 'success' ? '✓' : '✗';
  const badgeColor = type === 'success' ? '#4CAF50' : '#f44336';
  
  chrome.action.setBadgeText({ text: badgeText });
  chrome.action.setBadgeBackgroundColor({ color: badgeColor });
  
  // Clear badge after 2 seconds
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, 2000);
}
