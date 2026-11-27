/**
 * Riggo & Ivy — Save the Date Editorial Controller
 * 1. Genuine user-initiated Seal Gate (tap/click/Enter/Space or Skip) -> 1.55s GPU reveal -> natural document flow.
 * 2. Synchronous Music Dock UI (<16ms) with smooth background fade, mute/unmute sync, and zero slider hijacking.
 * 3. IntersectionObserver [data-appear] reveals (matching /) + interactive dress-code swatches.
 * 4. Accessible Botanical Keepsake Note Modal (focus trap, inert background, Escape/backdrop close, focus restoration).
 */

document.addEventListener('DOMContentLoaded', () => {
  const bgMusic = document.getElementById('bgMusic');
  const musicDock = document.getElementById('musicDock');
  const musicToggle = document.getElementById('musicToggle');
  const musicLabel = document.getElementById('musicLabel');
  const musicMuteBtn = document.getElementById('musicMuteBtn');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumePct = document.getElementById('volumePct');

  const unifiedStage = document.getElementById('unifiedStage');
  const envelopeLayer = document.getElementById('envelopeLayer');
  const luxuryEnvelope = document.getElementById('luxuryEnvelope');
  const openCardBtn = document.getElementById('openCardBtn');
  const skipToDetailsBtn = document.getElementById('skipToDetailsBtn');
  const replayEnvelopeBtn = document.getElementById('replayEnvelopeBtn');
  const stdCardFrame = document.getElementById('stdCardFrame');
  const doneViewingBtn = document.getElementById('doneViewingBtn');

  const swatchButtons = Array.from(document.querySelectorAll('.swatch-chip'));
  const swatchCaption = document.getElementById('swatchCaption');
  const appearElements = Array.from(document.querySelectorAll('[data-appear]'));

  const warningModal = document.getElementById('warningModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const closeModalSecondaryBtn = document.getElementById('closeModalSecondaryBtn');
  const acknowledgeBtn = document.getElementById('acknowledgeBtn');
  const acknowledgedNote = document.getElementById('acknowledgedNote');

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function prefersReducedMotion() {
    return Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  }

  /* ========================================================================
     1. Music Playback & Synchronous Dock State Machine
     ======================================================================== */
  let fadeRafId = null;
  let userVolume = 0.32;
  let lastNonZeroVolume = 0.32;
  let isMuted = false;
  let isMusicPlaying = false;
  let playbackAttemptId = 0;

  if (bgMusic) {
    bgMusic.volume = 0;
  }

  function syncSliderUI(vol01) {
    const pct = Math.round(Math.max(0, Math.min(1, vol01)) * 100);
    if (volumeSlider) {
      volumeSlider.value = String(pct);
      volumeSlider.style.setProperty('--vol-fill', `${pct}%`);
    }
    if (volumePct) {
      volumePct.textContent = `${pct}%`;
    }
    if (musicMuteBtn) {
      const muted = isMuted || pct === 0;
      musicMuteBtn.classList.toggle('is-muted', muted);
      musicMuteBtn.setAttribute('aria-pressed', String(muted));
    }
  }

  function updateMusicUI(playing) {
    isMusicPlaying = Boolean(playing);
    if (!musicToggle || !musicLabel) return;
    musicToggle.classList.toggle('is-playing', isMusicPlaying);
    musicToggle.setAttribute('aria-pressed', String(isMusicPlaying));
    musicLabel.textContent = isMusicPlaying ? 'Music On' : 'Music Off';
  }

  function cancelFade() {
    if (fadeRafId !== null) {
      cancelAnimationFrame(fadeRafId);
      fadeRafId = null;
    }
  }

  function fadeAudioVolume(fromVol, toVol, durationMs, onComplete) {
    if (!bgMusic) return;
    cancelFade();

    const startVol = Math.max(0, Math.min(1, fromVol));
    const endVol = Math.max(0, Math.min(1, toVol));
    bgMusic.volume = startVol;

    if (durationMs <= 0 || prefersReducedMotion()) {
      bgMusic.volume = endVol;
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const startTime = performance.now();
    const rising = endVol > startVol;

    function step(now) {
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.max(0, Math.min(1, elapsed / durationMs));
      const eased = rising
        ? Math.pow(progress, 1.6)
        : 1 - Math.pow(1 - progress, 2);

      const currentVol = startVol + (endVol - startVol) * eased;
      bgMusic.volume = Number.isFinite(currentVol)
        ? Math.max(0, Math.min(1, currentVol))
        : endVol;

      if (progress < 1) {
        fadeRafId = requestAnimationFrame(step);
      } else {
        fadeRafId = null;
        if (typeof onComplete === 'function') onComplete();
      }
    }

    fadeRafId = requestAnimationFrame(step);
  }

  function startMusicWithFade(durationMs = 600) {
    if (!bgMusic) return;

    const target = userVolume > 0.01 ? userVolume : (lastNonZeroVolume > 0.02 ? lastNonZeroVolume : 0.32);
    if (!isMuted) {
      userVolume = target;
      bgMusic.muted = false;
      syncSliderUI(userVolume);
    } else {
      bgMusic.muted = true;
      bgMusic.volume = 0;
      syncSliderUI(0);
    }

    updateMusicUI(true);

    const attempt = ++playbackAttemptId;
    if (!bgMusic.paused) {
      if (!isMuted) {
        fadeAudioVolume(bgMusic.volume, target, durationMs);
      }
      return;
    }

    bgMusic.volume = 0;
    const playPromise = bgMusic.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (attempt !== playbackAttemptId || !isMusicPlaying) {
            bgMusic.pause();
            return;
          }
          if (isMuted) {
            bgMusic.muted = true;
            bgMusic.volume = 0;
            return;
          }
          const activeTarget = userVolume > 0.01 ? userVolume : target;
          fadeAudioVolume(0, activeTarget, durationMs);
        })
        .catch(() => {
          if (attempt === playbackAttemptId) {
            updateMusicUI(false);
          }
        });
    } else if (!isMuted) {
      fadeAudioVolume(0, target, durationMs);
    }
  }

  function stopMusicWithFade(durationMs = 450) {
    if (!bgMusic) return;
    playbackAttemptId += 1;
    updateMusicUI(false);

    if (bgMusic.paused) {
      cancelFade();
      bgMusic.volume = 0;
      return;
    }

    const expectedAttempt = playbackAttemptId;
    fadeAudioVolume(bgMusic.volume, 0, durationMs, () => {
      if (playbackAttemptId === expectedAttempt && !isMusicPlaying) {
        bgMusic.pause();
      }
    });
  }

  function toggleMusic() {
    if (!bgMusic) return;
    if (!isMusicPlaying || bgMusic.paused) {
      startMusicWithFade(500);
    } else {
      stopMusicWithFade(420);
    }
  }

  syncSliderUI(userVolume);
  updateMusicUI(false);

  if (musicToggle) {
    musicToggle.addEventListener('click', toggleMusic);
  }

  if (volumeSlider) {
    volumeSlider.addEventListener('input', (e) => {
      cancelFade();
      const val = Number(e.target.value) / 100;
      userVolume = Math.max(0, Math.min(1, val));

      if (userVolume === 0) {
        isMuted = true;
        syncSliderUI(0);
        if (!bgMusic) return;
        bgMusic.volume = 0;
        bgMusic.muted = true;
        if (isMusicPlaying || !bgMusic.paused) {
          playbackAttemptId += 1;
          bgMusic.pause();
          updateMusicUI(false);
        }
      } else {
        lastNonZeroVolume = userVolume;
        isMuted = false;
        syncSliderUI(userVolume);
        if (!bgMusic) return;
        bgMusic.muted = false;
        bgMusic.volume = userVolume;
      }
    });
  }

  if (musicMuteBtn) {
    musicMuteBtn.addEventListener('click', () => {
      cancelFade();
      if (!bgMusic) return;

      const currentlyMuted = isMuted || userVolume <= 0.01 || bgMusic.muted;
      if (currentlyMuted) {
        isMuted = false;
        userVolume = lastNonZeroVolume > 0.02 ? lastNonZeroVolume : 0.32;
        bgMusic.muted = false;
        syncSliderUI(userVolume);
        if (isMusicPlaying && !bgMusic.paused) {
          fadeAudioVolume(bgMusic.volume, userVolume, 300);
        } else if (isMusicPlaying && bgMusic.paused) {
          startMusicWithFade(400);
        } else {
          bgMusic.volume = userVolume;
        }
      } else {
        if (userVolume > 0.01) {
          lastNonZeroVolume = userVolume;
        }
        isMuted = true;
        syncSliderUI(0);
        if (!bgMusic.paused) {
          fadeAudioVolume(bgMusic.volume, 0, 240, () => {
            if (isMuted) {
              bgMusic.muted = true;
              bgMusic.volume = 0;
            }
          });
        } else {
          bgMusic.muted = true;
          bgMusic.volume = 0;
        }
      }
    });
  }

  /* ========================================================================
     2. Editorial Scroll Reveal System ([data-appear], matching /)
     ======================================================================== */
  let appearObserver = null;
  let isAppearScrollAttached = false;

  function detachAppearScrollListener() {
    if (isAppearScrollAttached) {
      window.removeEventListener('scroll', onAppearScroll);
      isAppearScrollAttached = false;
    }
  }

  function revealVisibleAndPassedAppearElements() {
    if (!isOpened) return;
    if (stdCardFrame && stdCardFrame.getAttribute('aria-hidden') === 'true') return;

    const cutoff = window.innerHeight * 0.96;
    let hasWaiting = false;

    appearElements.forEach((el) => {
      if (!el.classList.contains('is-waiting')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < cutoff) {
        el.classList.remove('is-waiting');
        el.classList.add('is-visible');
        if (appearObserver) {
          appearObserver.unobserve(el);
        }
      } else {
        hasWaiting = true;
      }
    });

    if (!hasWaiting) {
      detachAppearScrollListener();
    }
  }

  function onAppearScroll() {
    revealVisibleAndPassedAppearElements();
  }

  function attachAppearScrollListener() {
    detachAppearScrollListener();
    const hasWaiting = appearElements.some((el) => el.classList.contains('is-waiting'));
    if (hasWaiting) {
      window.addEventListener('scroll', onAppearScroll, { passive: true });
      isAppearScrollAttached = true;
    }
  }

  function primeAppearElements() {
    appearElements.forEach((el) => {
      const duration = el.getAttribute('data-duration') || '800ms';
      const delay = el.getAttribute('data-delay') || '0ms';
      el.style.transitionDuration = prefersReducedMotion() ? '150ms' : duration;
      el.style.transitionDelay = prefersReducedMotion() ? '0ms' : delay;
      el.classList.remove('is-visible');
      el.classList.add('is-waiting');
    });
  }

  function revealAllAppearImmediately() {
    appearElements.forEach((el) => {
      el.classList.remove('is-waiting');
      el.classList.add('is-visible');
      if (appearObserver) appearObserver.unobserve(el);
    });
    detachAppearScrollListener();
  }

  function activateAppearObserver() {
    if (appearObserver) {
      appearObserver.disconnect();
      appearObserver = null;
    }
    detachAppearScrollListener();

    if (prefersReducedMotion() || typeof IntersectionObserver !== 'function') {
      revealAllAppearImmediately();
      return;
    }

    appearObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('is-waiting');
            entry.target.classList.add('is-visible');
            if (appearObserver) {
              appearObserver.unobserve(entry.target);
            }
          }
        });
        if (!appearElements.some((el) => el.classList.contains('is-waiting'))) {
          detachAppearScrollListener();
        }
      },
      {
        root: null,
        rootMargin: '0px 0px -4% 0px',
        threshold: 0.04,
      }
    );

    revealVisibleAndPassedAppearElements();

    appearElements.forEach((el) => {
      if (el.classList.contains('is-waiting')) {
        appearObserver.observe(el);
      }
    });

    attachAppearScrollListener();
  }

  primeAppearElements();

  /* ========================================================================
     3. Stage 1 -> Stage 2 Seal Gate Flow (Zero Auto-Open Hijack)
     ======================================================================== */
  let isOpened = false;
  let revealTimers = [];

  function clearRevealTimers() {
    revealTimers.forEach((id) => clearTimeout(id));
    revealTimers = [];
  }

  function settleEditorialSpread() {
    if (!unifiedStage) return;
    unifiedStage.classList.add('phase-flap', 'phase-dismiss', 'is-settled');
    if (envelopeLayer) {
      envelopeLayer.setAttribute('aria-hidden', 'true');
    }
    if (stdCardFrame) {
      stdCardFrame.setAttribute('aria-hidden', 'false');
    }
    activateAppearObserver();
    revealVisibleAndPassedAppearElements();
    if (
      stdCardFrame &&
      typeof stdCardFrame.focus === 'function' &&
      (!musicDock || !musicDock.contains(document.activeElement))
    ) {
      stdCardFrame.focus({ preventScroll: true });
    }
  }

  function openSaveTheDate({ immediate = false, playMusic = true } = {}) {
    if (isOpened) return;
    isOpened = true;
    clearRevealTimers();

    if (playMusic && !isMusicPlaying) {
      startMusicWithFade(immediate || prefersReducedMotion() ? 450 : 1600);
    }

    if (immediate || prefersReducedMotion()) {
      settleEditorialSpread();
      return;
    }

    if (unifiedStage) {
      unifiedStage.classList.add('phase-flap');
    }

    revealTimers.push(
      setTimeout(() => {
        if (unifiedStage) {
          unifiedStage.classList.add('phase-dismiss');
        }
        if (stdCardFrame) {
          stdCardFrame.setAttribute('aria-hidden', 'false');
        }
        activateAppearObserver();
      }, 520)
    );

    revealTimers.push(
      setTimeout(() => {
        settleEditorialSpread();
      }, 1550)
    );
  }

  function replayEnvelope() {
    clearRevealTimers();
    isOpened = false;

    if (appearObserver) {
      appearObserver.disconnect();
      appearObserver = null;
    }
    detachAppearScrollListener();

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });

    if (unifiedStage) {
      unifiedStage.classList.remove('phase-flap', 'phase-dismiss', 'is-settled');
    }
    if (envelopeLayer) {
      envelopeLayer.setAttribute('aria-hidden', 'false');
    }
    if (stdCardFrame) {
      stdCardFrame.setAttribute('aria-hidden', 'true');
    }

    primeAppearElements();

    requestAnimationFrame(() => {
      if (openCardBtn) {
        openCardBtn.focus();
      }
    });
  }

  if (openCardBtn) {
    openCardBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSaveTheDate({ immediate: false, playMusic: true });
    });
  }

  if (luxuryEnvelope) {
    luxuryEnvelope.addEventListener('click', () => {
      openSaveTheDate({ immediate: false, playMusic: true });
    });
    luxuryEnvelope.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openSaveTheDate({ immediate: false, playMusic: true });
      }
    });
  }

  if (skipToDetailsBtn) {
    skipToDetailsBtn.addEventListener('click', () => {
      openSaveTheDate({ immediate: true, playMusic: true });
    });
  }

  if (replayEnvelopeBtn) {
    replayEnvelopeBtn.addEventListener('click', replayEnvelope);
  }

  /* ========================================================================
     4. Interactive Dress-Code Swatches
     ======================================================================== */
  swatchButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const wasActive = btn.getAttribute('aria-pressed') === 'true';
      swatchButtons.forEach((other) => other.setAttribute('aria-pressed', 'false'));

      if (wasActive) {
        if (swatchCaption) {
          swatchCaption.textContent = 'Select a shade above to preview our botanical attire palette';
        }
      } else {
        btn.setAttribute('aria-pressed', 'true');
        const shade = btn.getAttribute('data-shade') || btn.textContent.trim();
        if (swatchCaption) {
          swatchCaption.textContent = `Selected attire shade: ${shade}`;
        }
      }
    });
  });

  /* ========================================================================
     5. Stage 3: Accessible Botanical Keepsake Note Modal
     ======================================================================== */
  let lastFocusedElement = null;

  function getModalFocusableElements() {
    if (!warningModal) return [];
    const selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(warningModal.querySelectorAll(selector)).filter(
      (el) => !el.hasAttribute('hidden') && el.offsetParent !== null
    );
  }

  function setBackgroundInert(inertState) {
    const targets = [unifiedStage, musicDock];
    targets.forEach((el) => {
      if (!el) return;
      if ('inert' in el) {
        el.inert = inertState;
      }
      if (inertState) {
        el.setAttribute('aria-hidden', 'true');
      } else {
        el.removeAttribute('aria-hidden');
      }
    });
  }

  function openWarningModal() {
    if (!warningModal) return;
    lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (acknowledgedNote) {
      acknowledgedNote.classList.remove('is-visible');
      acknowledgedNote.setAttribute('hidden', '');
    }
    if (acknowledgeBtn) {
      acknowledgeBtn.textContent = 'I Understand';
      acknowledgeBtn.setAttribute('aria-pressed', 'false');
    }

    setBackgroundInert(true);
    warningModal.classList.add('is-open');
    warningModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      if (closeModalBtn) {
        closeModalBtn.focus();
      } else if (acknowledgeBtn) {
        acknowledgeBtn.focus();
      }
    });
  }

  function closeWarningModal() {
    if (!warningModal || !warningModal.classList.contains('is-open')) return;
    warningModal.classList.remove('is-open');
    warningModal.setAttribute('aria-hidden', 'true');
    setBackgroundInert(false);
    document.body.style.overflow = '';

    const restoreTarget = lastFocusedElement || doneViewingBtn;
    if (restoreTarget && typeof restoreTarget.focus === 'function') {
      requestAnimationFrame(() => restoreTarget.focus());
    }
    lastFocusedElement = null;
  }

  if (doneViewingBtn) {
    doneViewingBtn.addEventListener('click', openWarningModal);
  }

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', closeWarningModal);
  }

  if (closeModalSecondaryBtn) {
    closeModalSecondaryBtn.addEventListener('click', closeWarningModal);
  }

  if (warningModal) {
    warningModal.addEventListener('click', (e) => {
      if (e.target === warningModal) {
        closeWarningModal();
      }
    });
  }

  if (acknowledgeBtn) {
    acknowledgeBtn.addEventListener('click', () => {
      acknowledgeBtn.textContent = 'Thank You';
      acknowledgeBtn.setAttribute('aria-pressed', 'true');
      if (acknowledgedNote) {
        acknowledgedNote.removeAttribute('hidden');
        requestAnimationFrame(() => {
          acknowledgedNote.classList.add('is-visible');
        });
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!warningModal || !warningModal.classList.contains('is-open')) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      closeWarningModal();
      return;
    }

    if (e.key === 'Tab') {
      const focusable = getModalFocusableElements();
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !warningModal.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !warningModal.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });
});
