const timers = {};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startTimer') {
    startTimer(message.tabId, message.endTime);
  } else if (message.action === 'stopTimer') {
    stopTimer(message.tabId);
  }
});

function startTimer(tabId, endTime) {
  if (timers[tabId]) {
    clearInterval(timers[tabId].interval);
  }
  
  timers[tabId] = {
    endTime: endTime,
    interval: setInterval(() => checkTimer(tabId), 1000)
  };
  
  console.log(`Timer started for tab ${tabId}, will close at ${new Date(endTime)}`);
  updateBadge(tabId);
}

function stopTimer(tabId) {
  if (timers[tabId]) {
    clearInterval(timers[tabId].interval);
    delete timers[tabId];
    console.log(`Timer stopped for tab ${tabId}`);
  }
  clearBadge(tabId);
}

function updateBadge(tabId) {
  const timer = timers[tabId];
  if (!timer) return;
  
  const remaining = Math.max(0, timer.endTime - Date.now());
  const totalSeconds = Math.ceil(remaining / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  
  let badgeText = '';
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    badgeText = `${hours}h`;
  } else if (mins > 0) {
    badgeText = `${mins}m`;
  } else {
    badgeText = `${secs}s`;
  }
  
  chrome.action.setBadgeText({
    text: badgeText,
    tabId: tabId
  });
  
  chrome.action.setBadgeBackgroundColor({
    color: remaining > 60000 ? '#10b981' : '#ef4444',
    tabId: tabId
  });
}

function clearBadge(tabId) {
  chrome.action.setBadgeText({
    text: '',
    tabId: tabId
  });
}

function checkTimer(tabId) {
  const timer = timers[tabId];
  if (!timer) return;
  
  const remaining = timer.endTime - Date.now();
  
  updateBadge(tabId);
  
  if (remaining <= 0) {
    console.log(`Timer expired for tab ${tabId}, closing tab...`);
    
    chrome.tabs.remove(tabId, () => {
      if (chrome.runtime.lastError) {
        console.error(`Failed to close tab ${tabId}:`, chrome.runtime.lastError);
      } else {
        console.log(`Tab ${tabId} closed successfully`);
      }
      
      stopTimer(tabId);
      
      chrome.storage.local.get(['timers'], (result) => {
        const storedTimers = result.timers || {};
        if (storedTimers[tabId]) {
          delete storedTimers[tabId];
          chrome.storage.local.set({timers: storedTimers});
        }
      });
    });
  }
}

chrome.storage.local.get(['timers'], (result) => {
  const storedTimers = result.timers || {};
  
  for (const [tabId, timerData] of Object.entries(storedTimers)) {
    if (timerData.active) {
      const remaining = timerData.endTime - Date.now();
      
      if (remaining > 0) {
        startTimer(parseInt(tabId), timerData.endTime);
      } else {
        chrome.tabs.get(parseInt(tabId), (tab) => {
          if (!chrome.runtime.lastError) {
            chrome.tabs.remove(parseInt(tabId));
          }
        });
        
        delete storedTimers[tabId];
      }
    }
  }
  
  chrome.storage.local.set({timers: storedTimers});
});

chrome.tabs.onRemoved.addListener((tabId) => {
  stopTimer(tabId);
  
  chrome.storage.local.get(['timers'], (result) => {
    const storedTimers = result.timers || {};
    if (storedTimers[tabId]) {
      delete storedTimers[tabId];
      chrome.storage.local.set({timers: storedTimers});
    }
  });
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  const tabId = activeInfo.tabId;
  if (timers[tabId]) {
    updateBadge(tabId);
  }
});
