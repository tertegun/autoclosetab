const display = document.getElementById('display');
const minutesInput = document.getElementById('minutes');
const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');
const status = document.getElementById('status');

let tabId = null;

// Get current tab ID
chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
  tabId = tabs[0].id;
  loadTimerState();
});

// Load timer state from storage
function loadTimerState() {
  chrome.storage.local.get(['timers'], (result) => {
    const timers = result.timers || {};
    const timerData = timers[tabId];
    
    if (timerData && timerData.active) {
      const remaining = Math.max(0, timerData.endTime - Date.now());
      updateDisplay(Math.ceil(remaining / 1000));
      startBtn.disabled = true;
      pauseBtn.disabled = false;
      status.textContent = 'Timer berjalan...';
    }
  });
}

// Update display
function updateDisplay(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  display.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Start timer
startBtn.addEventListener('click', () => {
  const minutes = parseInt(minutesInput.value);
  if (!minutes || minutes < 1) {
    alert('Masukkan waktu minimal 1 menit!');
    return;
  }
  
  const duration = minutes * 60 * 1000;
  const endTime = Date.now() + duration;
  
  // Save to storage
  chrome.storage.local.get(['timers'], (result) => {
    const timers = result.timers || {};
    timers[tabId] = {
      active: true,
      endTime: endTime,
      tabId: tabId
    };
    
    chrome.storage.local.set({timers: timers}, () => {
      // Notify background script
      chrome.runtime.sendMessage({
        action: 'startTimer',
        tabId: tabId,
        endTime: endTime
      });
      
      startBtn.disabled = true;
      pauseBtn.disabled = false;
      status.textContent = 'Timer berjalan...';
      updateDisplay(minutes * 60);
    });
  });
});

// Pause timer
pauseBtn.addEventListener('click', () => {
  chrome.storage.local.get(['timers'], (result) => {
    const timers = result.timers || {};
    if (timers[tabId]) {
      delete timers[tabId];
      chrome.storage.local.set({timers: timers}, () => {
        chrome.runtime.sendMessage({
          action: 'stopTimer',
          tabId: tabId
        });
        
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        status.textContent = 'Timer dijeda';
      });
    }
  });
});

// Reset timer
resetBtn.addEventListener('click', () => {
  chrome.storage.local.get(['timers'], (result) => {
    const timers = result.timers || {};
    if (timers[tabId]) {
      delete timers[tabId];
      chrome.storage.local.set({timers: timers}, () => {
        chrome.runtime.sendMessage({
          action: 'stopTimer',
          tabId: tabId
        });
        
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        display.textContent = '00:00';
        status.textContent = 'Timer direset';
      });
    } else {
      startBtn.disabled = false;
      pauseBtn.disabled = true;
      display.textContent = '00:00';
      status.textContent = 'Timer direset';
    }
  });
});

// Update display every second
setInterval(() => {
  chrome.storage.local.get(['timers'], (result) => {
    const timers = result.timers || {};
    const timerData = timers[tabId];
    
    if (timerData && timerData.active) {
      const remaining = Math.max(0, timerData.endTime - Date.now());
      updateDisplay(Math.ceil(remaining / 1000));
      
      if (remaining <= 0) {
        status.textContent = 'Tab akan ditutup...';
      }
    }
  });
}, 1000);
