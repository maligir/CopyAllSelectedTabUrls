document.addEventListener('DOMContentLoaded', function() {
  const copySelectedBtn = document.getElementById('copySelected');
  const copyAllBtn = document.getElementById('copyAll');
  const statusDiv = document.getElementById('status');
  const historySection = document.getElementById('historySection');
  const historyList = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistory');

  // Load and display history when popup opens
  loadHistory();

  function showStatus(message, isError = false) {
    statusDiv.textContent = message;
    statusDiv.className = 'status ' + (isError ? 'error' : 'success');
  }

  async function copyUrlsToClipboard(urls) {
    try {
      const urlText = urls.join('\n');
      await navigator.clipboard.writeText(urlText);
      return true;
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      return false;
    }
  }

  // Function to save URLs to history
  async function saveToHistory(urls, type) {
    try {
      const history = await getHistory();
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
      loadHistory(); // Refresh the display
    } catch (error) {
      console.error('Error saving to history:', error);
    }
  }

  // Function to get history from storage
  async function getHistory() {
    try {
      const result = await chrome.storage.local.get('urlHistory');
      return result.urlHistory || [];
    } catch (error) {
      console.error('Error getting history:', error);
      return [];
    }
  }

  // Function to load and display history
  async function loadHistory() {
    try {
      const history = await getHistory();
      
      if (history.length === 0) {
        historySection.style.display = 'none';
        return;
      }
      
      historySection.style.display = 'block';
      historyList.innerHTML = '';
      
      history.forEach((entry, index) => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        const timestamp = new Date(entry.timestamp).toLocaleString();
        const typeText = entry.type === 'selected' ? 'Selected Tabs' : 'All Tabs';
        
        // Get first 3 URLs and truncate them
        const displayUrls = entry.urls.slice(0, 3).map(url => {
          if (url.length > 50) {
            return url.substring(0, 47) + '...';
          }
          return url;
        });
        
        // Create URL display HTML
        let urlDisplay = '';
        if (displayUrls.length > 0) {
          urlDisplay = displayUrls.map((url, index) => {
            const originalUrl = entry.urls[index]; // Get the original (non-truncated) URL
            return `<div class="url-preview" data-url="${originalUrl}">${url}</div>`;
          }).join('');
          if (entry.urls.length > 3) {
            urlDisplay += `<div class="url-preview">... and ${entry.urls.length - 3} more</div>`;
          }
        }
        
        historyItem.innerHTML = `
          <div><strong>${typeText}</strong> (${entry.count} URLs)</div>
          <div class="history-meta">${timestamp}</div>
          ${urlDisplay}
        `;
        
        // Add click to copy functionality for the entire history item
        historyItem.addEventListener('click', (event) => {
          // Don't trigger if clicking on a URL preview
          if (event.target.classList.contains('url-preview')) {
            return;
          }
          
          const urlText = entry.urls.join('\n');
          navigator.clipboard.writeText(urlText).then(() => {
            showStatus(`Copied ${entry.count} URLs from history`);
          }).catch(() => {
            showStatus('Failed to copy URLs', true);
          });
        });
        
        // Add click to open URL functionality for individual URLs
        historyItem.querySelectorAll('.url-preview[data-url]').forEach(urlElement => {
          urlElement.addEventListener('click', (event) => {
            event.stopPropagation(); // Prevent triggering the parent click event
            const url = urlElement.getAttribute('data-url');
            chrome.tabs.create({ url: url });
          });
        });
        
        historyList.appendChild(historyItem);
      });
    } catch (error) {
      console.error('Error loading history:', error);
    }
  }

  copySelectedBtn.addEventListener('click', async () => {
    try {
      // Get all tabs in the current window
      const tabs = await chrome.tabs.query({ currentWindow: true });
      
      // Filter to only selected (highlighted) tabs
      const selectedTabs = tabs.filter(tab => tab.highlighted);
      
      if (selectedTabs.length === 0) {
        showStatus('No tabs selected. Select multiple tabs first.', true);
        return;
      }
      
      // Extract URLs from selected tabs
      const urls = selectedTabs.map(tab => tab.url).filter(url => url && url !== 'chrome://newtab/');
      
      if (urls.length === 0) {
        showStatus('No valid URLs found in selected tabs', true);
        return;
      }
      
      const success = await copyUrlsToClipboard(urls);
      if (success) {
        showStatus(`Copied ${urls.length} URLs from selected tabs`);
        await saveToHistory(urls, 'selected');
      } else {
        showStatus('Failed to copy URLs to clipboard', true);
      }
      
    } catch (error) {
      console.error('Error copying selected tab URLs:', error);
      showStatus('Error copying selected tab URLs', true);
    }
  });

  copyAllBtn.addEventListener('click', async () => {
    try {
      // Get all tabs in the current window
      const tabs = await chrome.tabs.query({ currentWindow: true });
      
      if (tabs.length === 0) {
        showStatus('No tabs found', true);
        return;
      }
      
      // Extract URLs from all tabs
      const urls = tabs.map(tab => tab.url).filter(url => url && url !== 'chrome://newtab/');
      
      if (urls.length === 0) {
        showStatus('No valid URLs found in tabs', true);
        return;
      }
      
      const success = await copyUrlsToClipboard(urls);
      if (success) {
        showStatus(`Copied ${urls.length} URLs from all tabs`);
        await saveToHistory(urls, 'all');
      } else {
        showStatus('Failed to copy URLs to clipboard', true);
      }
      
    } catch (error) {
      console.error('Error copying all tab URLs:', error);
      showStatus('Error copying all tab URLs', true);
    }
  });

  // Clear history button
  clearHistoryBtn.addEventListener('click', async () => {
    try {
      await chrome.storage.local.remove('urlHistory');
      historySection.style.display = 'none';
      showStatus('History cleared');
    } catch (error) {
      console.error('Error clearing history:', error);
      showStatus('Error clearing history', true);
    }
  });
});

