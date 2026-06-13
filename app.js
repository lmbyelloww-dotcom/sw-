// Core state variables
let schedules = [];
let feedingLogs = [];
let voiceSettings = {
  message: '나비야! 밥 먹자!',
  voiceURI: '',
  pitch: 1.1,
  rate: 1.0,
  volume: 0.8
};

// Simulation state variables
let simSpeed = 1; // 1x, 10x, 60x, 600x
let simBaseRealTime = Date.now();
let simBaseVirtualTime = Date.now();
let lastCheckedVirtualTime = Date.now();

// TTS Voices
let availableVoices = [];

// DOM Elements
const currentTimeDisplay = document.getElementById('current-time-display');
const systemStatusIndicator = document.getElementById('system-status-indicator');
const manualFeedAmountInput = document.getElementById('manual-feed-amount');
const manualFeedAmountVal = document.getElementById('manual-feed-amount-val');
const btnFeedNow = document.getElementById('btn-feed-now');
const bowlFoodLevel = document.getElementById('bowl-food-level');
const bowlStatusText = document.getElementById('bowl-status-text');
const foodRainArea = document.getElementById('food-rain-area');
const soundWave = document.getElementById('sound-wave');
const quickFeedSection = document.getElementById('quick-feed-section');

// Voice DOM Elements
const voiceMessageInput = document.getElementById('voice-message-input');
const voiceSelect = document.getElementById('voice-select');
const voicePitchInput = document.getElementById('voice-pitch');
const voicePitchVal = document.getElementById('voice-pitch-val');
const voiceRateInput = document.getElementById('voice-rate');
const voiceRateVal = document.getElementById('voice-rate-val');
const voiceVolumeInput = document.getElementById('voice-volume');
const voiceVolumeVal = document.getElementById('voice-volume-val');
const btnTestVoice = document.getElementById('btn-test-voice');
const btnSaveVoice = document.getElementById('btn-save-voice');

// Schedule DOM Elements
const addScheduleForm = document.getElementById('add-schedule-form');
const schedNameInput = document.getElementById('sched-name');
const schedTimeInput = document.getElementById('sched-time');
const schedAmountInput = document.getElementById('sched-amount');
const scheduleList = document.getElementById('schedule-list');

// Simulator DOM Elements
const simSegments = document.querySelectorAll('.btn-segment');
const jumpTimeInput = document.getElementById('jump-time-input');
const btnJumpTime = document.getElementById('btn-jump-time');
const btnResetSimulator = document.getElementById('btn-reset-simulator');

// Log DOM Elements
const logTableBody = document.getElementById('log-table-body');
const btnClearLog = document.getElementById('btn-clear-log');

// Initialize application
window.addEventListener('DOMContentLoaded', () => {
  loadData();
  setupEventListeners();
  initVoices();
  
  // Start simulation loop (runs every 100ms real-time)
  setInterval(simulationTick, 100);
  
  // Reset bowl food level representation on load
  updateBowlUI(0);
});

// Load settings and data from localStorage
function loadData() {
  const savedSchedules = localStorage.getItem('mewfeeder_schedules');
  if (savedSchedules) {
    schedules = JSON.parse(savedSchedules);
  } else {
    // Default schedules
    schedules = [
      { id: '1', name: '아침 식사', time: '08:00', amount: 30, enabled: true },
      { id: '2', name: '저녁 식사', time: '19:00', amount: 45, enabled: true }
    ];
    saveSchedules();
  }

  const savedLogs = localStorage.getItem('mewfeeder_logs');
  if (savedLogs) {
    feedingLogs = JSON.parse(savedLogs);
  }
  
  const savedVoice = localStorage.getItem('mewfeeder_voice');
  if (savedVoice) {
    voiceSettings = JSON.parse(savedVoice);
    
    // Apply voice settings to fields
    voiceMessageInput.value = voiceSettings.message;
    voicePitchInput.value = voiceSettings.pitch;
    voicePitchVal.textContent = voiceSettings.pitch;
    voiceRateInput.value = voiceSettings.rate;
    voiceRateVal.textContent = voiceSettings.rate;
    voiceVolumeInput.value = voiceSettings.volume;
    voiceVolumeVal.textContent = Math.round(voiceSettings.volume * 100) + '%';
  }

  renderSchedules();
  renderLogs();
}

// Save functions
function saveSchedules() {
  localStorage.setItem('mewfeeder_schedules', JSON.stringify(schedules));
}

function saveLogs() {
  localStorage.setItem('mewfeeder_logs', JSON.stringify(feedingLogs));
}

function saveVoiceSettings() {
  voiceSettings.message = voiceMessageInput.value;
  voiceSettings.voiceURI = voiceSelect.value;
  voiceSettings.pitch = parseFloat(voicePitchInput.value);
  voiceSettings.rate = parseFloat(voiceRateInput.value);
  voiceSettings.volume = parseFloat(voiceVolumeInput.value);
  localStorage.setItem('mewfeeder_voice', JSON.stringify(voiceSettings));
}

// Setup Event Listeners
function setupEventListeners() {
  // Manual Feed Amount Range input change
  manualFeedAmountInput.addEventListener('input', (e) => {
    manualFeedAmountVal.textContent = e.target.value;
  });

  // Manual Feed Button
  btnFeedNow.addEventListener('click', () => {
    const amount = parseInt(manualFeedAmountInput.value);
    triggerFeed(amount, '수동', '사용자 즉시 급여');
  });

  // Voice setup parameters UI feedback
  voicePitchInput.addEventListener('input', (e) => {
    voicePitchVal.textContent = e.target.value;
  });
  voiceRateInput.addEventListener('input', (e) => {
    voiceRateVal.textContent = e.target.value;
  });
  voiceVolumeInput.addEventListener('input', (e) => {
    voiceVolumeVal.textContent = Math.round(e.target.value * 100) + '%';
  });

  // Test Speech
  btnTestVoice.addEventListener('click', () => {
    const text = voiceMessageInput.value || "나비야! 밥 먹자!";
    speakTTS(text, true);
  });

  // Save Speech Settings
  btnSaveVoice.addEventListener('click', () => {
    saveVoiceSettings();
    showToast('음성 설정이 저장되었습니다.', 'success');
  });

  // Add Schedule Form Submit
  addScheduleForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = schedNameInput.value.trim();
    const time = schedTimeInput.value;
    const amount = parseInt(schedAmountInput.value);

    if (name && time && amount) {
      const newSchedule = {
        id: Date.now().toString(),
        name,
        time,
        amount,
        enabled: true
      };
      schedules.push(newSchedule);
      schedules.sort((a, b) => a.time.localeCompare(b.time)); // Sort by time ascending
      saveSchedules();
      renderSchedules();
      
      // Reset form fields
      schedNameInput.value = '';
      schedTimeInput.value = '';
      schedAmountInput.value = '30';
      
      showToast('새 급여 일정이 추가되었습니다.', 'success');
    }
  });

  // Simulator Speed Segments
  simSegments.forEach(segment => {
    segment.addEventListener('click', () => {
      simSegments.forEach(s => s.classList.remove('active'));
      segment.classList.add('active');
      
      const speed = parseInt(segment.dataset.speed);
      setSimulationSpeed(speed);
    });
  });

  // Simulator Jump Time
  btnJumpTime.addEventListener('click', () => {
    const timeVal = jumpTimeInput.value;
    if (timeVal) {
      jumpToVirtualTime(timeVal);
    } else {
      showToast('점프할 시간을 입력하세요.', 'error');
    }
  });

  // Simulator Reset Time
  btnResetSimulator.addEventListener('click', () => {
    resetSimulationTime();
  });

  // Clear Logs
  btnClearLog.addEventListener('click', () => {
    if (confirm('모든 사료 급여 이력을 삭제하시겠습니까?')) {
      feedingLogs = [];
      saveLogs();
      renderLogs();
      showToast('급여 이력이 초기화되었습니다.', 'success');
    }
  });

  // SpeechSynthesis Web Speech API voice reloading (needed for Chrome/Safari compatibility)
  if (typeof speechSynthesis !== 'undefined' && speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = initVoices;
  }
}

// Initialize TTS voices
function initVoices() {
  if (typeof speechSynthesis === 'undefined') return;
  
  availableVoices = speechSynthesis.getVoices();
  voiceSelect.innerHTML = '';
  
  // Try to find Korean voices first
  const koVoices = availableVoices.filter(voice => voice.lang.includes('ko-KR') || voice.lang.includes('ko'));
  const otherVoices = availableVoices.filter(voice => !voice.lang.includes('ko-KR') && !voice.lang.includes('ko'));
  
  const addVoiceOption = (voice) => {
    const option = document.createElement('option');
    option.value = voice.voiceURI;
    option.textContent = `${voice.name} (${voice.lang})`;
    if (voiceSettings.voiceURI === voice.voiceURI) {
      option.selected = true;
    }
    voiceSelect.appendChild(option);
  };

  if (koVoices.length > 0) {
    koVoices.forEach(addVoiceOption);
  }
  
  // Add other languages as fallback
  otherVoices.slice(0, 15).forEach(addVoiceOption);

  if (voiceSelect.children.length === 0) {
    const option = document.createElement('option');
    option.value = "";
    option.textContent = "사용 가능한 시스템 음성 없음";
    voiceSelect.appendChild(option);
  }
}

// Speak text using Web Speech API TTS
function speakTTS(text, forceTest = false) {
  if (typeof speechSynthesis === 'undefined') {
    console.warn("TTS SpeechSynthesis is not supported in this browser.");
    return;
  }

  // Cancel current speech if any
  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  
  // Retrieve settings
  let pitch = forceTest ? parseFloat(voicePitchInput.value) : voiceSettings.pitch;
  let rate = forceTest ? parseFloat(voiceRateInput.value) : voiceSettings.rate;
  let volume = forceTest ? parseFloat(voiceVolumeInput.value) : voiceSettings.volume;
  let voiceURI = forceTest ? voiceSelect.value : voiceSettings.voiceURI;

  utterance.pitch = pitch;
  utterance.rate = rate;
  utterance.volume = volume;

  if (voiceURI) {
    const selected = availableVoices.find(v => v.voiceURI === voiceURI);
    if (selected) {
      utterance.voice = selected;
    }
  } else {
    // Fallback to Korean voice if default
    const koVoice = availableVoices.find(v => v.lang.includes('ko-KR') || v.lang.includes('ko'));
    if (koVoice) {
      utterance.voice = koVoice;
    }
  }

  // Visual audio waves trigger
  utterance.onstart = () => {
    soundWave.classList.add('active');
  };

  utterance.onend = () => {
    soundWave.classList.remove('active');
  };

  utterance.onerror = (e) => {
    console.error("Speech error", e);
    soundWave.classList.remove('active');
  };

  speechSynthesis.speak(utterance);
}

// Simulation Time calculations
function getVirtualTime() {
  const nowReal = Date.now();
  const elapsedTimeReal = nowReal - simBaseRealTime;
  const elapsedVirtualTime = elapsedTimeReal * simSpeed;
  return new Date(simBaseVirtualTime + elapsedVirtualTime);
}

function setSimulationSpeed(speed) {
  // Catch up the virtual base before changing speed multiplier
  const currentVirtual = getVirtualTime();
  simBaseRealTime = Date.now();
  simBaseVirtualTime = currentVirtual.getTime();
  simSpeed = speed;
  showToast(`시간 배속이 ${speed}배로 변경되었습니다.`, 'info');
}

function jumpToVirtualTime(timeString) {
  // Parse 'HH:MM' string
  const [hours, minutes] = timeString.split(':').map(Number);
  
  const currentVirtual = getVirtualTime();
  const targetVirtual = new Date(currentVirtual.getTime());
  targetVirtual.setHours(hours, minutes, 0, 0);
  
  // Update sim base
  simBaseRealTime = Date.now();
  simBaseVirtualTime = targetVirtual.getTime();
  
  // Set last checked time back to prevent skipped interval checks (or sync it if we are jumping ahead)
  lastCheckedVirtualTime = targetVirtual.getTime() - 1000;
  
  showToast(`시간을 ${timeString}으로 점프했습니다.`, 'info');
}

function resetSimulationTime() {
  simBaseRealTime = Date.now();
  simBaseVirtualTime = Date.now();
  simSpeed = 1;
  lastCheckedVirtualTime = Date.now() - 1000;
  
  // Reset speed segments to 1x
  simSegments.forEach(s => {
    if (parseInt(s.dataset.speed) === 1) {
      s.classList.add('active');
    } else {
      s.classList.remove('active');
    }
  });

  showToast('실제 시간과 동기화되었습니다.', 'info');
}

// Main simulation tick loop
function simulationTick() {
  const currentVirtualDate = getVirtualTime();
  
  // Render time display
  const hrs = String(currentVirtualDate.getHours()).padStart(2, '0');
  const mins = String(currentVirtualDate.getMinutes()).padStart(2, '0');
  const secs = String(currentVirtualDate.getSeconds()).padStart(2, '0');
  currentTimeDisplay.textContent = `${hrs}:${mins}:${secs}`;
  
  // Check feeding schedules
  const t1 = lastCheckedVirtualTime;
  const t2 = currentVirtualDate.getTime();
  
  checkSchedulesBetween(t1, t2);
  
  lastCheckedVirtualTime = t2;
}

// Find if any schedule time was crossed
function checkSchedulesBetween(startTimeMs, endTimeMs) {
  // Safe guard: if the gap is too large (more than 4 virtual hours), cap it to prevent schedule avalanche
  const maxGap = 4 * 60 * 60 * 1000; 
  if (endTimeMs - startTimeMs > maxGap) {
    startTimeMs = endTimeMs - maxGap;
  }

  // Iterate schedule minutes
  const startD = new Date(startTimeMs);
  const endD = new Date(endTimeMs);
  
  // Loop through each minute in the virtual interval
  let cursor = new Date(startD.getTime());
  cursor.setSeconds(0, 0);
  
  // Start checking minute by minute
  while (cursor.getTime() <= endTimeMs) {
    if (cursor.getTime() > startTimeMs) {
      const cursorHrs = String(cursor.getHours()).padStart(2, '0');
      const cursorMins = String(cursor.getMinutes()).padStart(2, '0');
      const cursorHHMM = `${cursorHrs}:${cursorMins}`;
      
      // Match active schedules
      schedules.forEach(schedule => {
        if (schedule.enabled && schedule.time === cursorHHMM) {
          // Double trigger safety check: Ensure we don't double fire this schedule in the same log timestamp minute
          const alreadyFired = feedingLogs.some(log => {
            if (log.type !== '자동') return false;
            const logDate = new Date(log.timestamp);
            const logHrs = String(logDate.getHours()).padStart(2, '0');
            const logMins = String(logDate.getMinutes()).padStart(2, '0');
            return `${logHrs}:${logMins}` === cursorHHMM && log.name === schedule.name;
          });

          if (!alreadyFired) {
            triggerFeed(schedule.amount, '자동', schedule.name, cursor.getTime());
          }
        }
      });
    }
    
    // Add 1 minute
    cursor.setTime(cursor.getTime() + 60 * 1000);
  }
}

// Trigger feeding event (scheduled or manual)
function triggerFeed(amount, type, sourceName, virtualTimeOverride = null) {
  const displayTime = virtualTimeOverride ? new Date(virtualTimeOverride) : getVirtualTime();
  
  // System status text change
  systemStatusIndicator.textContent = `${sourceName} 급여 중...`;
  systemStatusIndicator.className = 'status-value status-online';
  
  quickFeedSection.classList.add('feeding');
  
  // 1. Food Drop animation particles
  createKibbleRain(amount);
  
  // 2. Bowl Fill Animation
  updateBowlUI(amount);
  
  // 3. Play sound announcement
  const announcement = voiceMessageInput.value || "나비야! 밥 먹자!";
  speakTTS(announcement);

  // 4. Log the event
  const newLog = {
    id: Date.now().toString(),
    timestamp: displayTime.getTime(),
    type: type,
    name: sourceName,
    amount: amount,
    message: announcement
  };
  
  feedingLogs.unshift(newLog); // Put latest on top
  
  // Keep logs list clean (max 50 logs)
  if (feedingLogs.length > 50) {
    feedingLogs.pop();
  }
  
  saveLogs();
  renderLogs();
  
  // Show desktop style custom toast message
  showToast(`🐾 [${type}급여] ${sourceName} - 사료 ${amount}g 완료!`, 'success');

  // Reset animations after 6 seconds
  setTimeout(() => {
    quickFeedSection.classList.remove('feeding');
    systemStatusIndicator.textContent = '대기 중';
    
    // Simulating the cat eating the food over next 6-8 seconds
    bowlStatusText.textContent = "고양이가 식사를 시작했습니다... 🍽️";
    
    setTimeout(() => {
      updateBowlUI(0);
      bowlStatusText.textContent = "사료 그릇이 비어있습니다";
    }, 6000);
    
  }, 5000);
}

// Create animated kibble elements
function createKibbleRain(amount) {
  // Determine number of particles based on grams (approx 1 particle per gram)
  const particlesCount = Math.max(15, Math.min(amount, 60));
  
  for (let i = 0; i < particlesCount; i++) {
    setTimeout(() => {
      const kibble = document.createElement('div');
      kibble.className = 'food-kibble';
      
      // Random X start position (within bowl area width)
      const startX = Math.random() * 80 + 30; // percentage wide
      kibble.style.left = `${startX}%`;
      
      // Random scale & animation durations
      const scale = Math.random() * 0.4 + 0.8;
      const duration = Math.random() * 0.3 + 0.4; // 0.4s to 0.7s
      kibble.style.transform = `scale(${scale})`;
      kibble.style.animationDuration = `${duration}s`;
      
      foodRainArea.appendChild(kibble);
      
      // Remove after animation completes
      setTimeout(() => {
        kibble.remove();
      }, duration * 1000);
      
    }, i * 80); // staggering
  }
}

// Update the visually filled state of the cat bowl inner representation
function updateBowlUI(amount) {
  if (amount === 0) {
    bowlFoodLevel.style.height = '0%';
  } else {
    // Scale height linearly up to max 90% fill for 100g
    const heightPercent = Math.min(20 + (amount / 100) * 70, 90);
    bowlFoodLevel.style.height = `${heightPercent}%`;
    bowlStatusText.textContent = `신선한 사료 ${amount}g 급여됨`;
  }
}

// Render Schedules List
function renderSchedules() {
  scheduleList.innerHTML = '';
  
  if (schedules.length === 0) {
    scheduleList.innerHTML = '<li class="empty-list-msg">등록된 일정이 없습니다.</li>';
    return;
  }
  
  schedules.forEach(schedule => {
    const li = document.createElement('li');
    li.className = `schedule-item ${schedule.enabled ? '' : 'disabled'}`;
    
    li.innerHTML = `
      <div class="schedule-info">
        <div class="schedule-time-row">
          <span class="schedule-time">${schedule.time}</span>
          <span class="schedule-label">${schedule.name}</span>
        </div>
        <div class="schedule-amount">급여량: ${schedule.amount}g</div>
      </div>
      <div class="schedule-actions">
        <label class="switch">
          <input type="checkbox" class="schedule-toggle" data-id="${schedule.id}" ${schedule.enabled ? 'checked' : ''}>
          <span class="switch-slider"></span>
        </label>
        <button class="btn-delete" data-id="${schedule.id}" title="삭제">
          🗑️
        </button>
      </div>
    `;
    
    // Event listeners for toggle and delete inside the dynamically generated item
    li.querySelector('.schedule-toggle').addEventListener('change', (e) => {
      toggleSchedule(schedule.id, e.target.checked);
    });
    
    li.querySelector('.btn-delete').addEventListener('click', () => {
      deleteSchedule(schedule.id);
    });
    
    scheduleList.appendChild(li);
  });
}

function toggleSchedule(id, isEnabled) {
  const schedule = schedules.find(s => s.id === id);
  if (schedule) {
    schedule.enabled = isEnabled;
    saveSchedules();
    renderSchedules();
    showToast(`일정이 ${isEnabled ? '활성화' : '비활성화'}되었습니다.`, 'info');
  }
}

function deleteSchedule(id) {
  schedules = schedules.filter(s => s.id !== id);
  saveSchedules();
  renderSchedules();
  showToast('급여 일정이 삭제되었습니다.', 'info');
}

// Render Logs Table
function renderLogs() {
  logTableBody.innerHTML = '';
  
  if (feedingLogs.length === 0) {
    logTableBody.innerHTML = `
      <tr class="empty-log-msg">
        <td colspan="4">아직 급여 이력이 없습니다.</td>
      </tr>
    `;
    return;
  }
  
  feedingLogs.forEach(log => {
    const tr = document.createElement('tr');
    
    const logDate = new Date(log.timestamp);
    const hrs = String(logDate.getHours()).padStart(2, '0');
    const mins = String(logDate.getMinutes()).padStart(2, '0');
    const secs = String(logDate.getSeconds()).padStart(2, '0');
    const timeFormatted = `${hrs}:${mins}:${secs}`;
    
    const typeTag = log.type === '수동' 
      ? '<span class="log-type-tag log-type-manual">수동</span>' 
      : '<span class="log-type-tag log-type-auto">자동</span>';
      
    tr.innerHTML = `
      <td class="log-time-cell">${timeFormatted}</td>
      <td>${typeTag}</td>
      <td><strong>${log.name}</strong> (${log.amount}g)</td>
      <td class="log-msg-cell">"${log.message}"</td>
    `;
    
    logTableBody.appendChild(tr);
  });
}

// Helper: Custom Toast Notification
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast-message toast-${type}`;
  toast.textContent = message;
  
  // Custom styles for dynamic creation
  toast.style.position = 'fixed';
  toast.style.bottom = '24px';
  toast.style.right = '24px';
  toast.style.padding = '0.9rem 1.4rem';
  toast.style.borderRadius = '12px';
  toast.style.color = '#fff';
  toast.style.fontWeight = '600';
  toast.style.fontSize = '0.9rem';
  toast.style.boxShadow = '0 10px 25px rgba(0,0,0,0.5)';
  toast.style.zIndex = '9999';
  toast.style.opacity = '0';
  toast.style.transform = 'translateY(20px)';
  toast.style.transition = 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
  
  if (type === 'success') {
    toast.style.background = 'linear-gradient(135deg, #10b981, #059669)';
    toast.style.border = '1px solid rgba(16, 185, 129, 0.3)';
  } else if (type === 'error') {
    toast.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
    toast.style.border = '1px solid rgba(239, 68, 68, 0.3)';
  } else {
    toast.style.background = 'linear-gradient(135deg, #3b82f6, #2563eb)';
    toast.style.border = '1px solid rgba(59, 130, 246, 0.3)';
  }
  
  document.body.appendChild(toast);
  
  // Animate in
  setTimeout(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  }, 50);
  
  // Auto remove
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 4000);
}
