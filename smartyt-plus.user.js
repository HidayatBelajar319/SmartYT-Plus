// ==UserScript==
// @name         SmartYT+
// @namespace    https://github.com/HidayatBelajar319/SmartYT-Plus
// @version      1.2.0
// @description  Lightweight YouTube player enhancements: smart skip, playback controls, preferences and more.
// @author       HidayatBelajar319
// @license      MIT
// @match        https://www.youtube.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// ==/UserScript==

(() => {
  'use strict';

  const VERSION = '1.2.0';
  const STORAGE_KEY = 'smartyt-plus-settings';
  const DEFAULTS = {
    enabled: true, adSkip: true, speedMemory: true, preferredSpeed: 1,
    volumeMemory: true, preferredVolume: 0.5, theaterMemory: true,
    preferredTheater: false, loop: false, qualityMemory: true,
    preferredQuality: 'auto', keyboardShortcuts: true, resumePlayback: true,
    lastPositions: {}, panelOpen: false,
    featureEnabled: { pauseHidden:false, muteHidden:false, hideEndCards:true, autoCaptions:false, cinemaDim:false, sleepTimer:false, skipIntro:false, skipOutro:false },
    keybinds: { panel:'Alt+Y', speedDown:'[', speedUp:']', loop:'L', seekBack:'J', seekForward:'K', togglePlay:'Space', toggleMute:'M', toggleCaptions:'C', cinemaDim:'Alt+D', sleepTimer:'', skipIntro:'', skipOutro:'' },
    seekSeconds:10, sleepTimerMinutes:30, introSeconds:10, outroSeconds:20, cinemaDimAmount:70
  };

  const state = {
    settings: loadSettings(), video: null, lastVideoId: '', lastUrl: location.href,
    observer: null, observerQueued: false, savePositionTimer: 0,
    applyingPreferences: false, lastAdClick: 0, panel: null, toggleButton: null
  };

  const NEW_FEATURES = [
    ['pauseHidden','Pause in background','Pause video when this tab is hidden.'],
    ['muteHidden','Mute in background','Mute while this tab is hidden.'],
    ['hideEndCards','Hide end screens','Hide YouTube end-screen cards.'],
    ['autoCaptions','Auto captions','Turn captions on when a video starts.'],
    ['cinemaDim','Cinema dim','Dim the page around the player.'],
    ['sleepTimer','Sleep timer','Pause playback after a timer.'],
    ['skipIntro','Skip intro','Skip the configured opening seconds.'],
    ['skipOutro','Skip outro','Jump past the configured ending section.'],
    ['seekBack','Quick rewind','Jump backward by a configurable interval.'],
    ['seekForward','Quick forward','Jump forward by a configurable interval.'],
    ['togglePlay','Play / pause','Toggle video playback.'],
    ['toggleMute','Mute / unmute','Toggle player mute.'],
    ['toggleCaptions','Toggle captions','Toggle YouTube captions.'],
    ['adSkip','Smart Ad Skip','Click YouTube\'s own visible skip button.'],
    ['speedMemory','Playback speed memory','Remember your preferred playback rate.'],
    ['volumeMemory','Volume memory','Remember your preferred player volume.'],
    ['theaterMemory','Theater mode memory','Remember your theater layout preference.'],
    ['loop','Video loop','Replay the current video when it ends.'],
    ['resumePlayback','Resume playback','Remember your position in each video.'],
    ['qualityMemory','Quality preference','Remember and request your preferred quality.']
  ];

  function seekBy(seconds) {
    if (state.video) state.video.currentTime = Math.max(0, Math.min(state.video.duration || Infinity, state.video.currentTime + seconds));
  }
  function runFeature(id) {
    const video = state.video;
    const legacy = { adSkip: 'adSkip', speedMemory: 'speedMemory', volumeMemory: 'volumeMemory',
      theaterMemory: 'theaterMemory', loop: 'loop', resumePlayback: 'resumePlayback', qualityMemory: 'qualityMemory' };
    if (legacy[id]) {
      const key = legacy[id];
      state.settings[key] = !state.settings[key];
      notify(key + (state.settings[key] ? ' enabled' : ' disabled'));
    }
    else if (id === 'seekBack') seekBy(-Number(state.settings.seekSeconds || 10));
    else if (id === 'seekForward') seekBy(Number(state.settings.seekSeconds || 10));
    else if (id === 'togglePlay' && video) video.paused ? video.play().catch(() => {}) : video.pause();
    else if (id === 'toggleMute' && video) video.muted = !video.muted;
    else if (id === 'toggleCaptions') { const b = document.querySelector('.ytp-subtitles-button'); if (b) b.click(); }
    else if (['pauseHidden','muteHidden','hideEndCards','autoCaptions'].includes(id)) { state.settings.featureEnabled[id] = !state.settings.featureEnabled[id]; notify(state.settings.featureEnabled[id] ? 'Feature enabled' : 'Feature disabled'); }
    else if (id === 'cinemaDim') { state.settings.featureEnabled.cinemaDim = !state.settings.featureEnabled.cinemaDim; document.documentElement.classList.toggle('smartyt-cinema-dim', state.settings.featureEnabled.cinemaDim); }
    else if (id === 'sleepTimer') { clearTimeout(state.sleepTimerId); const mins = Math.max(1, Math.min(240, Number(state.settings.sleepTimerMinutes) || 30)); state.sleepTimerId = setTimeout(() => { if (state.video) state.video.pause(); notify('Sleep timer finished'); }, mins * 60000); notify('Sleep timer set: ' + mins + ' minutes'); }
    else if (id === 'skipIntro' && video) video.currentTime = Math.min(video.duration || Infinity, Number(state.settings.introSeconds) || 10);
    else if (id === 'skipOutro' && video && Number.isFinite(video.duration)) video.currentTime = Math.max(0, video.duration - (Number(state.settings.outroSeconds) || 20));
    saveSettings(); renderPanel();
  }

  function keyName(event) {
    const p=[]; if(event.ctrlKey)p.push('Ctrl'); if(event.altKey)p.push('Alt'); if(event.shiftKey)p.push('Shift'); if(event.metaKey)p.push('Meta');
    let k=event.key; if(k===' ')k='Space'; else if(k.length===1)k=k.toUpperCase();
    if(['Control','Alt','Shift','Meta'].includes(k))return ''; p.push(k); return p.join('+');
  }

  function openFeatureConfig(id) {
    const feature=NEW_FEATURES.find(x=>x[0]===id); if(!feature)return;
    const old=document.getElementById('smartyt-feature-config'); if(old)old.remove();
    const modal=document.createElement('div'); modal.id='smartyt-feature-config'; modal.className='smartyt-config-backdrop';
    const card=document.createElement('section'); card.className='smartyt-config-card';
    const title=document.createElement('strong'); title.textContent=feature[1]+' settings';
    const desc=document.createElement('p'); desc.textContent=feature[2];
    const keyLabel=document.createElement('label'); keyLabel.textContent='Keyboard shortcut';
    const key=document.createElement('input'); key.readOnly=true; key.placeholder='Click, then press a key combination'; key.value=state.settings.keybinds[id]||'';
    key.addEventListener('keydown',e=>{e.preventDefault();e.stopPropagation();if(e.key==='Escape'){key.value='';return;}const v=keyName(e);if(v)key.value=v;}); keyLabel.appendChild(key); card.append(title,desc,keyLabel);
    const options={seekBack:[['seekSeconds','Seek seconds',1,60]],seekForward:[['seekSeconds','Seek seconds',1,60]],sleepTimer:[['sleepTimerMinutes','Minutes',1,240]],skipIntro:[['introSeconds','Intro seconds',1,180]],skipOutro:[['outroSeconds','Outro seconds',1,180]],cinemaDim:[['cinemaDimAmount','Dim amount %',20,90]]};
    for(const opt of (options[id]||[])){const label=document.createElement('label');label.textContent=opt[1];const input=document.createElement('input');input.type='number';input.min=opt[2];input.max=opt[3];input.value=state.settings[opt[0]];label.appendChild(input);label.dataset.setting=opt[0];card.appendChild(label);}
    const actions=document.createElement('div');actions.className='smartyt-config-actions';
    const save=document.createElement('button');save.textContent='Save';save.addEventListener('click',()=>{const binding=key.value.trim();const duplicate=Object.entries(state.settings.keybinds).find(([k,v])=>k!==id&&v===binding&&binding);if(duplicate){notify('Shortcut already assigned');return;}state.settings.keybinds[id]=binding;for(const label of card.querySelectorAll('[data-setting]')){const input=label.querySelector('input');state.settings[label.dataset.setting]=Math.max(Number(input.min),Math.min(Number(input.max),Number(input.value)));}saveSettings();modal.remove();renderPanel();notify('Feature settings saved');});
    const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.addEventListener('click',()=>modal.remove());actions.append(save,cancel);card.appendChild(actions);modal.appendChild(card);modal.addEventListener('click',e=>{if(e.target===modal)modal.remove();});document.body.appendChild(modal);key.focus();
  }
  function loadSettings() {
    try {
      const stored = typeof GM_getValue === 'function'
        ? GM_getValue(STORAGE_KEY, {})
        : JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      const merged = { ...DEFAULTS, ...(stored || {}) };
      merged.featureEnabled = { ...DEFAULTS.featureEnabled, ...((stored || {}).featureEnabled || {}) };
      merged.keybinds = { ...DEFAULTS.keybinds, ...((stored || {}).keybinds || {}) };
      return merged;
    } catch (error) {
      console.warn('[SmartYT+] Could not load settings:', error);
      return { ...DEFAULTS };
    }
  }

  function saveSettings() {
    try {
      if (typeof GM_setValue === 'function') GM_setValue(STORAGE_KEY, state.settings);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
    } catch (error) {
      console.warn('[SmartYT+] Could not save settings:', error);
      notify('Could not save settings. Check userscript storage permissions.');
    }
  }

  function setSetting(key, value) {
    state.settings[key] = value;
    saveSettings();
    renderPanel();
  }

  function notify(message) {
    let toast = document.getElementById('smartyt-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'smartyt-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove('visible'), 1800);
  }

  function getVideoId() {
    return new URL(location.href).searchParams.get('v') || '';
  }

  function getVideo() {
    return document.querySelector('video.html5-main-video') || document.querySelector('#movie_player video');
  }

  function isVisible(element) {
    if (!element || !element.isConnected) return false;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' &&
      Number(style.opacity) !== 0 && rect.width > 0 && rect.height > 0;
  }

  // 1. Smart Ad Skip: interact only with YouTube's own enabled skip control.
  function smartAdSkip() {
    if (!state.settings.enabled || !state.settings.adSkip) return;
    const now = Date.now();
    if (now - state.lastAdClick < 1400) return;

    const selectors = [
      '.ytp-ad-skip-button-modern',
      '.ytp-skip-ad-button',
      '.ytp-ad-skip-button'
    ];

    let control = null;
    for (const selector of selectors) {
      const candidate = document.querySelector(selector);
      if (!isVisible(candidate)) continue;

      // Some YouTube layouts put the visual wrapper around the real button.
      const actionable = candidate.matches('button,[role="button"]')
        ? candidate
        : candidate.querySelector('button,[role="button"]') || candidate;
      if (!isVisible(actionable) || actionable.disabled ||
          actionable.getAttribute('aria-disabled') === 'true') continue;

      const label = [
        actionable.innerText,
        actionable.getAttribute('aria-label'),
        actionable.getAttribute('title'),
        candidate.innerText
      ].filter(Boolean).join(' ').toLowerCase();
      if (!/skip|lewati/.test(label)) continue;

      control = actionable;
      break;
    }

    if (!control) return;

    state.lastAdClick = now;
    notify('Skip button detected — attempting...');
    try {
      control.focus({ preventScroll: true });
      control.click();
    } catch (error) {
      console.warn('[SmartYT+] Skip button click failed:', error);
      notify('Could not activate Skip button');
      return;
    }

    // Verify against YouTube's ad state instead of claiming success just
    // because a click() call was issued.
    window.setTimeout(() => {
      const player = document.querySelector('#movie_player');
      const stillInAd = Boolean(player && player.classList.contains('ad-showing'));
      const stillVisible = isVisible(document.querySelector(
        '.ytp-ad-skip-button-modern, .ytp-skip-ad-button, .ytp-ad-skip-button'
      ));
      if (!stillInAd) {
        notify('Ad skipped successfully');
      } else if (stillVisible) {
        // The button may have appeared before it was actually actionable.
        // Allow the normal tick loop to retry after the cooldown.
        state.lastAdClick = Date.now() - 900;
        notify('Skip button is still available — retrying');
      } else {
        notify('Skip request sent — waiting for YouTube');
      }
    }, 1100);
  }

  // 2. Playback Speed Manager.
  function applySpeed() {
    if (!state.settings.speedMemory || !state.video) return;
    const speed = Number(state.settings.preferredSpeed);
    if (Number.isFinite(speed) && speed >= 0.25 && speed <= 4 &&
        Math.abs(state.video.playbackRate - speed) > 0.01) state.video.playbackRate = speed;
  }

  function changeSpeed(delta) {
    if (!state.video) return;
    const next = Math.min(4, Math.max(0.25, Math.round((state.video.playbackRate + delta) * 4) / 4));
    state.video.playbackRate = next;
    state.settings.preferredSpeed = next;
    saveSettings();
    renderPanel();
    notify('Playback speed: ' + next + 'x');
  }

  // 3. Smart Volume Memory.
  function applyVolume() {
    if (!state.settings.volumeMemory || !state.video) return;
    const volume = Number(state.settings.preferredVolume);
    if (Number.isFinite(volume)) state.video.volume = Math.min(1, Math.max(0, volume));
  }

  function rememberVolume() {
    if (!state.video || !state.settings.volumeMemory || state.applyingPreferences) return;
    state.settings.preferredVolume = state.video.volume;
    saveSettings();
  }

  // 4. Theater Mode Memory.
  function isTheaterMode() {
    return document.querySelector('ytd-watch-flexy[theater]') !== null;
  }

  function setTheaterMode(enabled) {
    const button = document.querySelector('.ytp-size-button');
    if (!button || !isVisible(button)) return false;
    if (isTheaterMode() !== enabled) button.click();
    return true;
  }

  function applyTheaterPreference() {
    if (state.settings.theaterMemory) setTheaterMode(Boolean(state.settings.preferredTheater));
  }

  // 5. Video Loop Controller.
  function onVideoEnded() {
    if (!state.settings.enabled || !state.settings.loop || !state.video) return;
    state.video.currentTime = 0;
    const playPromise = state.video.play();
    if (playPromise && typeof playPromise.catch === 'function') playPromise.catch(() => {});
  }

  // 6. Auto Quality Preference (uses YouTube's player API when available).
  function applyQualityPreference() {
    const quality = state.settings.preferredQuality;
    if (!state.settings.qualityMemory || quality === 'auto') return;
    const player = document.getElementById('movie_player');
    if (!player || typeof player.getAvailableQualityLevels !== 'function' ||
        typeof player.setPlaybackQualityRange !== 'function') return;
    try {
      const available = player.getAvailableQualityLevels();
      if (Array.isArray(available) && available.includes(quality)) {
        player.setPlaybackQualityRange(quality, quality);
      }
    } catch (error) {
      console.debug('[SmartYT+] Quality preference unavailable:', error);
    }
  }

  // 8. Resume Playback Position.
  function savePosition() {
    if (!state.video || !state.settings.resumePlayback) return;
    const id = state.lastVideoId;
    if (!id || !Number.isFinite(state.video.currentTime)) return;
    if (state.video.duration && state.video.duration - state.video.currentTime < 5) {
      delete state.settings.lastPositions[id];
    } else if (state.video.currentTime > 3) {
      state.settings.lastPositions[id] = Math.floor(state.video.currentTime);
    }
    const entries = Object.entries(state.settings.lastPositions);
    if (entries.length > 40) {
      entries.sort((a, b) => a[1] - b[1]).slice(0, entries.length - 40)
        .forEach(([key]) => delete state.settings.lastPositions[key]);
    }
    saveSettings();
  }

  function formatTime(seconds) {
    const value = Math.max(0, Math.floor(seconds));
    return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
  }

  function restorePosition() {
    if (!state.video || !state.settings.resumePlayback) return;
    const position = Number(state.settings.lastPositions[state.lastVideoId]);
    if (!Number.isFinite(position) || position < 1) return;
    const video = state.video;
    const restore = () => {
      if (state.video !== video || !Number.isFinite(video.duration) || video.duration <= position) return;
      if (video.currentTime < 2) {
        video.currentTime = position;
        notify('Resumed from ' + formatTime(position));
      }
      video.removeEventListener('loadedmetadata', restore);
    };
    video.addEventListener('loadedmetadata', restore);
    if (video.readyState >= 1) restore();
  }

  function schedulePositionSave() {
    if (state.savePositionTimer) return;
    state.savePositionTimer = window.setTimeout(() => {
      state.savePositionTimer = 0;
      savePosition();
    }, 5000);
  }

  function handleNewFeatureTimeUpdate() {
    const video = state.video;
    if (!video || !state.settings.enabled) return;
    const id = state.lastVideoId;
    if (state.settings.featureEnabled.skipIntro && id && state.lastIntroVideo !== id &&
        video.currentTime < 2 && Number.isFinite(video.duration) &&
        video.duration > Number(state.settings.introSeconds || 10) + 5) {
      state.lastIntroVideo = id;
      video.currentTime = Number(state.settings.introSeconds || 10);
      notify('Intro skipped');
    }
    if (state.settings.featureEnabled.skipOutro && id && state.lastOutroVideo !== id &&
        Number.isFinite(video.duration) &&
        video.currentTime >= video.duration - Number(state.settings.outroSeconds || 20)) {
      state.lastOutroVideo = id;
      video.currentTime = Math.max(0, video.duration - 2);
      notify('Outro skipped');
    }
  }

  function bindVideo(video, videoId) {
    if (state.video === video && state.lastVideoId === videoId) return;
    if (state.video) {
      state.video.removeEventListener('volumechange', rememberVolume);
      state.video.removeEventListener('ended', onVideoEnded);
      state.video.removeEventListener('timeupdate', schedulePositionSave);
      savePosition();
    }
    state.video = video;
    state.lastVideoId = videoId;
    if (!video) return;
    video.addEventListener('volumechange', rememberVolume);
    video.addEventListener('ended', onVideoEnded);
    video.addEventListener('timeupdate', schedulePositionSave);
    video.addEventListener('timeupdate', handleNewFeatureTimeUpdate);
    if (state.settings.featureEnabled.autoCaptions) window.setTimeout(() => { const b=document.querySelector('.ytp-subtitles-button'); if(b && b.getAttribute('aria-pressed')!=='true') b.click(); }, 1200);
    state.applyingPreferences = true;
    applySpeed();
    applyVolume();
    state.applyingPreferences = false;
    restorePosition();
    renderPanel();
  }

  function onNavigation() {
    const id = getVideoId();
    if (location.href === state.lastUrl && id === state.lastVideoId) return;
    state.lastUrl = location.href;
    if (id !== state.lastVideoId) {
      bindVideo(getVideo(), id);
      window.setTimeout(applyTheaterPreference, 500);
      window.setTimeout(applyQualityPreference, 1200);
    }
    renderPanel();
  }

  function createPanel() {
    if (document.getElementById('smartyt-root')) return;

    // Build the interface with DOM methods instead of innerHTML.
    // YouTube enforces Trusted Types and blocks raw HTML-string assignments.
    const make = (tag, attrs = {}, parent = null) => {
      const node = document.createElement(tag);
      for (const [key, value] of Object.entries(attrs)) {
        if (key === 'text') node.textContent = value;
        else if (key === 'className') node.className = value;
        else if (key === 'hidden') node.hidden = Boolean(value);
        else node.setAttribute(key, value);
      }
      if (parent) parent.appendChild(node);
      return node;
    };

    const root = make('div', { id: 'smartyt-root' }, document.body);
    const toggle = make('button', {
      id: 'smartyt-toggle', type: 'button', title: 'SmartYT+ settings',
      'aria-label': 'Open SmartYT+ settings', text: 'YT+'
    }, root);
    const panel = make('section', {
      id: 'smartyt-panel', 'aria-label': 'SmartYT+ settings', hidden: true
    }, root);

    const header = make('header', { className: 'smartyt-header' }, panel);
    const brand = make('div', { className: 'smartyt-brand' }, header);
    make('span', { className: 'smartyt-logo', text: 'YT+' }, brand);
    const brandCopy = make('div', { className: 'smartyt-brand-copy' }, brand);
    make('strong', { text: 'SmartYT+' }, brandCopy);
    make('span', { text: 'Your YouTube toolkit' }, brandCopy);
    const close = make('button', {
      id: 'smartyt-close', type: 'button', 'aria-label': 'Close settings', text: '×'
    }, header);

    const statusBar = make('div', { className: 'smartyt-statusbar' }, panel);
    make('span', { className: 'smartyt-status-dot' }, statusBar);
    make('span', { text: 'VERSION ' + VERSION }, statusBar);
    make('span', { className: 'smartyt-status-label', text: 'SETTINGS' }, statusBar);

    const addSection = (title, description) => {
      const section = make('div', { className: 'smartyt-section' }, panel);
      const heading = make('div', { className: 'smartyt-section-heading' }, section);
      make('strong', { text: title }, heading);
      if (description) make('span', { text: description }, heading);
      return section;
    };
    const addCheckbox = (id, label, parent, featureId) => {
      const row = make('label', { className: 'smartyt-row' }, parent);
      if (featureId) row.dataset.featureId = featureId;
      make('span', { className: 'smartyt-row-label', text: label }, row);
      return make('input', { id, type: 'checkbox' }, row);
    };
    const addSelect = (id, label, options, parent) => {
      const row = make('label', { className: 'smartyt-row smartyt-select-row' }, parent);
      make('span', { className: 'smartyt-row-label', text: label }, row);
      const select = make('select', { id }, row);
      for (const option of options) make('option', { value: option.value, text: option.label }, select);
      return select;
    };

    const master = make('div', { className: 'smartyt-master' }, panel);
    const masterCopy = make('div', {}, master);
    make('strong', { text: 'Smart features' }, masterCopy);
    make('span', { text: 'Enable or pause everything' }, masterCopy);
    addCheckbox('smartyt-enabled', '', master);

    const playback = addSection('Playback', 'Speed, volume and quality');
    addCheckbox('smartyt-speed-memory', 'Remember playback speed', playback, 'speedMemory');
    const speed = addSelect('smartyt-speed', 'Preferred speed',
      ['0.5','0.75','1','1.25','1.5','1.75','2','2.5','3','4'].map(value => ({ value, label: value + '×' })), playback);
    addCheckbox('smartyt-volume-memory', 'Remember volume', playback, 'volumeMemory');
    const quality = addSelect('smartyt-quality', 'Preferred quality', [
      { value: 'auto', label: 'Auto' },
      { value: 'hd2160', label: '2160p' }, { value: 'hd1440', label: '1440p' },
      { value: 'hd1080', label: '1080p' }, { value: 'hd720', label: '720p' },
      { value: 'large', label: '480p' }, { value: 'medium', label: '360p' },
      { value: 'small', label: '240p' }
    ], playback);
    addCheckbox('smartyt-quality-memory', 'Remember quality', playback);

    const convenience = addSection('Convenience', 'Small things that save clicks');
    addCheckbox('smartyt-adskip', 'Smart Ad Skip', convenience, 'adSkip');
    addCheckbox('smartyt-loop', 'Loop current video', convenience, 'loop');
    addCheckbox('smartyt-resume', 'Resume playback', convenience);

    const layout = addSection('Appearance', 'Keep your viewing layout');
    addCheckbox('smartyt-theater-memory', 'Remember theater mode', layout, 'theaterMemory');
    addCheckbox('smartyt-theater', 'Prefer theater mode', layout);

    const shortcuts = addSection('Keyboard', 'Quick controls');
    addCheckbox('smartyt-shortcuts', 'Enable keyboard shortcuts', shortcuts);
    const shortcutHint = make('div', { className: 'smartyt-shortcut-hint' }, shortcuts);
    make('span', { text: 'Panel' }, shortcutHint);
    make('kbd', { text: 'Alt + Y' }, shortcutHint);
    make('span', { text: 'Speed' }, shortcutHint);
    make('kbd', { text: '[ / ]' }, shortcutHint);
    make('span', { text: 'Loop' }, shortcutHint);
    make('kbd', { text: 'L' }, shortcutHint);

    const more = addSection('New features', 'Right-click a feature to configure its shortcut and options');
    for (const feature of NEW_FEATURES) {
      const row = make('label', { className: 'smartyt-row smartyt-feature-row' }, more);
      row.dataset.featureId = feature[0];
      make('span', { className: 'smartyt-row-label', text: feature[1] }, row);
      const input = make('input', { type: 'checkbox', id: 'smartyt-feature-' + feature[0] }, row);
      input.checked = Boolean(state.settings.featureEnabled[feature[0]]);
      input.addEventListener('change', () => {
        state.settings.featureEnabled[feature[0]] = input.checked;
        saveSettings();
        if (feature[0] === 'cinemaDim') document.documentElement.classList.toggle('smartyt-cinema-dim', input.checked);
        if (feature[0] === 'sleepTimer' && input.checked) runFeature('sleepTimer');
      if (feature[0] === 'sleepTimer' && !input.checked) { clearTimeout(state.sleepTimerId); state.sleepTimerId = 0; }
        renderPanel();
      });
    }
    make('div', { className: 'smartyt-footer', text: 'Right-click any feature for its settings · Alt + Y opens this panel' }, panel);

    state.panel = panel;
    state.toggleButton = toggle;
    const togglePanel = () => {
      panel.hidden = !panel.hidden;
      state.settings.panelOpen = !panel.hidden;
      saveSettings();
    };
    toggle.addEventListener('click', togglePanel);
    panel.addEventListener('contextmenu', event => {
      const row = event.target.closest('[data-feature-id]');
      if (!row) return;
      event.preventDefault();
      openFeatureConfig(row.dataset.featureId);
    });
    close.addEventListener('click', () => {
      panel.hidden = true;
      state.settings.panelOpen = false;
      saveSettings();
    });

    const controls = {
      enabled: '#smartyt-enabled', adSkip: '#smartyt-adskip',
      speedMemory: '#smartyt-speed-memory', volumeMemory: '#smartyt-volume-memory',
      theaterMemory: '#smartyt-theater-memory', preferredTheater: '#smartyt-theater',
      loop: '#smartyt-loop', qualityMemory: '#smartyt-quality-memory',
      keyboardShortcuts: '#smartyt-shortcuts', resumePlayback: '#smartyt-resume'
    };
    for (const [key, selector] of Object.entries(controls)) {
      panel.querySelector(selector).addEventListener('change', event => {
        setSetting(key, event.target.checked);
        if (key === 'speedMemory' && event.target.checked) applySpeed();
        if (key === 'volumeMemory' && event.target.checked) applyVolume();
        if (key === 'qualityMemory' && event.target.checked) applyQualityPreference();
        if (key === 'theaterMemory' && event.target.checked) {
          state.settings.preferredTheater = isTheaterMode();
          saveSettings();
          renderPanel();
        }
        if (key === 'preferredTheater' && state.settings.theaterMemory) setTheaterMode(event.target.checked);
      });
    }
    speed.addEventListener('change', event => {
      setSetting('preferredSpeed', Number(event.target.value));
      applySpeed();
    });
    quality.addEventListener('change', event => {
      setSetting('preferredQuality', event.target.value);
      applyQualityPreference();
    });
    renderPanel();
  }

  function renderPanel() {
    if (!state.panel) return;
    const controls = {
      enabled: '#smartyt-enabled', adSkip: '#smartyt-adskip',
      speedMemory: '#smartyt-speed-memory', volumeMemory: '#smartyt-volume-memory',
      theaterMemory: '#smartyt-theater-memory', preferredTheater: '#smartyt-theater',
      loop: '#smartyt-loop', qualityMemory: '#smartyt-quality-memory',
      keyboardShortcuts: '#smartyt-shortcuts', resumePlayback: '#smartyt-resume'
    };
    for (const [key, selector] of Object.entries(controls)) {
      const control = state.panel.querySelector(selector);
      if (control) control.checked = Boolean(state.settings[key]);
    }
    const speed = state.panel.querySelector('#smartyt-speed');
    if (speed) speed.value = String(state.settings.preferredSpeed);
    const quality = state.panel.querySelector('#smartyt-quality');
    if (quality) quality.value = state.settings.preferredQuality;
    for (const feature of NEW_FEATURES) {
      const input = state.panel.querySelector('#smartyt-feature-' + feature[0]);
      if (input) input.checked = Boolean(state.settings.featureEnabled[feature[0]]);
    }
    state.panel.hidden = !state.settings.panelOpen;
  }

  // 7. Keyboard shortcuts.
  function onKeydown(event) {
    const target = event.target;
    if (target && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName))) return;
    if (!state.settings.enabled || !state.settings.keyboardShortcuts) return;
    const pressed = keyName(event);
    const actions = {
      panel: () => togglePanel(),
      speedDown: () => changeSpeed(-0.25),
      speedUp: () => changeSpeed(0.25),
      loop: () => { state.settings.loop = !state.settings.loop; saveSettings(); renderPanel(); notify('Loop ' + (state.settings.loop ? 'on' : 'off')); }
    };
    for (const [id, action] of Object.entries(actions)) {
      if (state.settings.keybinds[id] && pressed === state.settings.keybinds[id]) {
        event.preventDefault(); action(); return;
      }
    }
    for (const feature of NEW_FEATURES) {
      const binding = state.settings.keybinds[feature[0]];
      const enabled = state.settings.featureEnabled[feature[0]] ?? state.settings[feature[0]];\n      if (!binding || pressed !== binding || !enabled) continue;
      event.preventDefault(); runFeature(feature[0]); return;
    }
  }

  function injectStyles() {
    const css = [
      '#smartyt-root{position:fixed;right:22px;bottom:88px;z-index:999999;font:13px/1.45 Inter,Roboto,Arial,sans-serif;color:#f1f1f1}',
      '#smartyt-toggle{width:48px;height:48px;border:1px solid #ff7770;border-radius:16px;background:linear-gradient(145deg,#ff3830,#c91510);color:#fff;font-weight:900;font-size:15px;letter-spacing:-.7px;cursor:pointer;box-shadow:0 7px 24px #0008,0 0 0 3px #e6211720;transition:transform .18s,box-shadow .18s}',
      '#smartyt-toggle:hover{transform:translateY(-2px);box-shadow:0 10px 28px #000a,0 0 0 4px #e6211730}',
      '#smartyt-panel{box-sizing:border-box;position:absolute;right:0;bottom:60px;width:340px;max-height:min(78vh,690px);overflow:auto;overscroll-behavior:contain;background:linear-gradient(160deg,#202124 0%,#17181b 100%);border:1px solid #ffffff20;border-radius:18px;padding:16px;box-shadow:0 18px 60px #000b,0 2px 8px #0006;backdrop-filter:blur(18px);scrollbar-width:thin;scrollbar-color:#555 transparent}',
      '#smartyt-panel[hidden]{display:none}',
      '#smartyt-panel *{box-sizing:border-box}',
      '#smartyt-panel .smartyt-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}',
      '#smartyt-panel .smartyt-brand{display:flex;align-items:center;gap:11px}',
      '#smartyt-panel .smartyt-logo{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:linear-gradient(145deg,#ff3932,#b90e09);font-weight:900;font-size:14px;letter-spacing:-.6px;box-shadow:0 5px 16px #e6211735}',
      '#smartyt-panel .smartyt-brand-copy{display:flex;flex-direction:column;gap:1px}',
      '#smartyt-panel .smartyt-brand-copy strong{font-size:17px;letter-spacing:-.4px;color:#fff}',
      '#smartyt-panel .smartyt-brand-copy span{font-size:11px;color:#9b9ba2}',
      '#smartyt-panel #smartyt-close{width:30px;height:30px;border:1px solid #ffffff12;border-radius:9px;background:#ffffff09;color:#c9c9ce;font-size:21px;line-height:1;cursor:pointer}',
      '#smartyt-panel #smartyt-close:hover{background:#ffffff18;color:#fff}',
      '#smartyt-panel .smartyt-statusbar{display:flex;align-items:center;gap:7px;padding:8px 10px;margin-bottom:13px;border:1px solid #ffffff0d;border-radius:9px;background:#ffffff07;color:#a6a6ad;font-size:9px;font-weight:800;letter-spacing:1px}',
      '#smartyt-panel .smartyt-status-dot{width:7px;height:7px;border-radius:50%;background:#39c878;box-shadow:0 0 9px #39c87880}',
      '#smartyt-panel .smartyt-status-label{margin-left:auto;color:#777780}',
      '#smartyt-panel .smartyt-master{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;margin-bottom:16px;border:1px solid #e6211745;border-radius:12px;background:linear-gradient(110deg,#e621171b,#ffffff05)}',
      '#smartyt-panel .smartyt-master>div{display:flex;flex-direction:column;gap:2px}',
      '#smartyt-panel .smartyt-master strong{font-size:13px;color:#fff}',
      '#smartyt-panel .smartyt-master span{font-size:10px;color:#a4a4ab}',
      '#smartyt-panel .smartyt-section{margin:0 0 15px}',
      '#smartyt-panel .smartyt-section-heading{display:flex;flex-direction:column;gap:1px;margin:0 2px 7px}',
      '#smartyt-panel .smartyt-section-heading strong{font-size:12px;color:#fff;font-weight:750}',
      '#smartyt-panel .smartyt-section-heading span{font-size:10px;color:#85858e}',
      '#smartyt-panel .smartyt-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:37px;padding:6px 9px;border-radius:8px;cursor:pointer;transition:background .15s}',
      '#smartyt-panel .smartyt-row:hover{background:#ffffff0a}',
      '#smartyt-panel .smartyt-row-label{font-size:11px;color:#d5d5da}',
      '#smartyt-panel input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:0 0 auto;width:31px;height:18px;margin:0;border:1px solid #55565e;border-radius:20px;background:#3a3b40;cursor:pointer;position:relative;transition:background .18s,border-color .18s}',
      '#smartyt-panel input[type=checkbox]::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#c5c5ca;transition:transform .18s,background .18s}',
      '#smartyt-panel input[type=checkbox]:checked{background:#e62117;border-color:#ff514a}',
      '#smartyt-panel input[type=checkbox]:checked::after{transform:translateX(13px);background:#fff}',
      '#smartyt-panel input[type=checkbox]:focus-visible,#smartyt-panel select:focus-visible,#smartyt-panel button:focus-visible{outline:2px solid #ff625b;outline-offset:2px}',
      '#smartyt-panel select{max-width:116px;min-width:84px;background:#292a2f;color:#f1f1f1;border:1px solid #45464e;border-radius:7px;padding:6px 8px;font:11px Arial,sans-serif}',
      '#smartyt-panel .smartyt-select-row{margin-top:1px}',
      '#smartyt-panel .smartyt-shortcut-hint{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:8px 9px;margin-top:4px;border-radius:8px;background:#ffffff07;color:#92929a;font-size:10px}',
      '#smartyt-panel kbd{padding:3px 6px;border:1px solid #ffffff20;border-radius:5px;background:#ffffff0b;color:#e5e5e9;font:10px Arial,sans-serif}',
      '#smartyt-panel .smartyt-feature-row{margin:3px 0;border:1px solid #ffffff0c;background:#ffffff04}',
      '#smartyt-panel .smartyt-feature-row:hover{border-color:#e6211740;background:#e621170d}',
      '.smartyt-config-backdrop{position:fixed;inset:0;z-index:1000002;display:grid;place-items:center;padding:16px;background:#000a;backdrop-filter:blur(5px)}',
      '.smartyt-config-card{width:min(390px,calc(100vw - 28px));max-height:80vh;overflow:auto;padding:20px;border:1px solid #ffffff24;border-radius:16px;background:#202124;color:#eee;box-shadow:0 18px 60px #000b;font:13px/1.5 Arial,sans-serif}',
      '.smartyt-config-card>strong{display:block;font-size:17px}.smartyt-config-card>p{color:#aaa;font-size:12px;margin:5px 0 16px}',
      '.smartyt-config-card label{display:flex;flex-direction:column;gap:6px;margin:12px 0;color:#ccc;font-size:12px}',
      '.smartyt-config-card input{width:100%;padding:9px;border:1px solid #555;border-radius:8px;background:#303134;color:#fff}',
      '.smartyt-config-actions{display:flex;gap:8px;margin-top:18px}.smartyt-config-actions button{flex:1;padding:9px;border:1px solid #ffffff20;border-radius:8px;background:#e62117;color:#fff;cursor:pointer}.smartyt-config-actions button+button{background:#38393e}',
      'html.smartyt-cinema-dim ytd-watch-flexy #columns{filter:brightness(var(--smartyt-dim,.3))}',
      '#smartyt-panel .smartyt-footer{padding-top:11px;border-top:1px solid #ffffff12;color:#777780;font-size:10px;text-align:center}',
      '#smartyt-toast{position:fixed;left:50%;bottom:85px;transform:translate(-50%,12px);opacity:0;pointer-events:none;z-index:1000000;background:#202124;color:#fff;border:1px solid #555;border-radius:10px;padding:10px 15px;font:13px Arial,sans-serif;box-shadow:0 6px 22px #0008;transition:opacity .15s,transform .15s}',
      '#smartyt-toast.visible{opacity:1;transform:translate(-50%,0)}',
      '@media(max-width:480px){#smartyt-root{right:12px;bottom:76px}#smartyt-panel{width:min(340px,calc(100vw - 24px));max-height:75vh}}'

    ].join('');
    if (typeof GM_addStyle === 'function') GM_addStyle(css);
    else {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.appendChild(style);
    }
  }

  function tick() {
    if (!state.settings.enabled) return;
    smartAdSkip();
    let endStyle = document.getElementById('smartyt-hide-endcards');
    if (state.settings.featureEnabled.hideEndCards && !endStyle) { endStyle=document.createElement('style'); endStyle.id='smartyt-hide-endcards'; endStyle.textContent='.ytp-ce-element,.ytp-endscreen-content{display:none!important}'; document.head.appendChild(endStyle); }
    if (!state.settings.featureEnabled.hideEndCards && endStyle) endStyle.remove();
    document.documentElement.classList.toggle('smartyt-cinema-dim', Boolean(state.settings.featureEnabled.cinemaDim));
    document.documentElement.style.setProperty('--smartyt-dim', String(1 - Math.max(20, Math.min(90, Number(state.settings.cinemaDimAmount) || 70)) / 100));
    const video = getVideo();
    const id = getVideoId();
    if (video && (video !== state.video || id !== state.lastVideoId)) {
      bindVideo(video, id);
      window.setTimeout(applyTheaterPreference, 500);
      window.setTimeout(applyQualityPreference, 1200);
    }
  }

  function init() {
    if (!document.body) {
      window.setTimeout(init, 100);
      return;
    }
    injectStyles();
    createPanel();
    document.addEventListener('keydown', onKeydown, true);
    document.addEventListener('yt-navigate-finish', onNavigation);
    document.addEventListener('visibilitychange', () => {
      if (!state.video || !state.settings.enabled) return;
      if (document.hidden) {
        if (state.settings.featureEnabled.pauseHidden && !state.video.paused) state.video.pause();
        if (state.settings.featureEnabled.muteHidden) { state.wasMutedBeforeHidden = state.video.muted; state.video.muted = true; }
      } else if (state.settings.featureEnabled.muteHidden && typeof state.wasMutedBeforeHidden === 'boolean') {
        state.video.muted = state.wasMutedBeforeHidden; state.wasMutedBeforeHidden = undefined;
      }
    });
    document.addEventListener('click', event => {
      if (!event.target.closest || !event.target.closest('.ytp-size-button')) return;
      window.setTimeout(() => {
        if (!state.settings.theaterMemory) return;
        state.settings.preferredTheater = isTheaterMode();
        saveSettings();
        renderPanel();
      }, 300);
    }, true);
    window.addEventListener('pagehide', savePosition);
    state.observer = new MutationObserver(() => {
      if (!state.observerQueued) {
        state.observerQueued = true;
        requestAnimationFrame(() => {
          state.observerQueued = false;
          tick();
        });
      }
    });
    state.observer.observe(document.documentElement, { childList: true, subtree: true });
    window.setInterval(tick, 700);
    tick();
    console.info('[SmartYT+] v' + VERSION + ' initialized');
  }

  init();
})();