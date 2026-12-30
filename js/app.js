/**
 * MindLab — App Controller & View Router
 */
(function () {
  const hubView = document.getElementById('hub-view');
  const arenaView = document.getElementById('arena-view');
  const gamesGrid = document.getElementById('games-grid');
  const arenaCategory = document.getElementById('arena-category');
  const arenaTitle = document.getElementById('arena-title');
  const arenaHud = document.getElementById('arena-hud');
  const arenaSurface = document.getElementById('arena-surface');
  const arenaHint = document.getElementById('arena-hint');

  const headerPlayed = document.getElementById('header-played-count');
  const summaryBestTotal = document.getElementById('summary-best-total');
  const summaryTotalPlays = document.getElementById('summary-total-plays');

  const soundBtn = document.getElementById('sound-toggle-btn');
  const soundIconOn = document.getElementById('sound-icon-on');
  const soundIconOff = document.getElementById('sound-icon-off');

  const resultModal = document.getElementById('result-modal');
  const resultBadge = document.getElementById('result-badge');
  const resultTitle = document.getElementById('result-modal-title');
  const resultSubtitle = document.getElementById('result-modal-subtitle');
  const resultStats = document.getElementById('result-modal-stats');
  const resultPlayAgainBtn = document.getElementById('result-play-again-btn');
  const resultHubBtn = document.getElementById('result-hub-btn');

  let activeFilter = 'all';
  let activeGame = null;
  let activeInstance = null;

  function syncSoundIcon() {
    const on = window.MindSound.isEnabled();
    soundBtn.setAttribute('aria-pressed', String(on));
    soundIconOn.hidden = !on;
    soundIconOff.hidden = on;
  }

  function updateSummaryStats() {
    const data = window.MindStorage.getAll();
    const triedCount = Object.keys(data.games).length;
    headerPlayed.textContent = String(data.totalPlays);
    summaryBestTotal.textContent = `${triedCount}/${window.MindGames.length}`;
    summaryTotalPlays.textContent = String(data.totalPlays);
  }

  function renderHubCards() {
    gamesGrid.innerHTML = '';
    const filtered = activeFilter === 'all'
      ? window.MindGames
      : window.MindGames.filter((g) => g.category === activeFilter);

    filtered.forEach((game) => {
      const best = window.MindStorage.getGameBest(game.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'game-card';
      card.id = `card-${game.id}`;
      card.innerHTML = `
        <div class="game-card-top">
          <span class="game-icon cat-${game.category}" aria-hidden="true">${game.iconSvg}</span>
          <span class="game-cat-label">${game.categoryLabel}</span>
        </div>
        <h3 class="game-card-title">${game.title}</h3>
        <p class="game-card-desc">${game.description}</p>
        <div class="game-card-footer">
          <span class="game-best">${best ? `Best: <strong>${best.display}</strong>` : 'Not played yet'}</span>
          <span class="game-play-link">Play <span aria-hidden="true">&rarr;</span></span>
        </div>
      `;
      card.addEventListener('click', () => {
        window.MindSound.click();
        openGame(game);
      });
      gamesGrid.appendChild(card);
    });
  }

  function setHud(items) {
    arenaHud.innerHTML = '';
    items.forEach((item) => {
      const pill = document.createElement('div');
      pill.className = 'hud-pill';
      const label = document.createElement('span');
      label.className = 'hud-label';
      label.textContent = item.label;
      const val = document.createElement('span');
      val.className = `hud-value${item.urgent ? ' is-urgent' : ''}`;
      val.textContent = item.value;
      pill.appendChild(label);
      pill.appendChild(val);
      arenaHud.appendChild(pill);
    });
  }

  function teardownActiveGame() {
    if (activeInstance && typeof activeInstance.cleanup === 'function') {
      activeInstance.cleanup();
    }
    activeInstance = null;
  }

  function showResultModal({ title, subtitle, isBest, stats }) {
    resultBadge.hidden = !isBest;
    resultTitle.textContent = title;
    resultSubtitle.textContent = subtitle;
    resultStats.innerHTML = '';
    stats.forEach((s) => {
      const box = document.createElement('div');
      box.className = 'modal-stat-box';
      const v = document.createElement('span');
      v.className = 'modal-stat-value';
      v.textContent = s.value;
      const l = document.createElement('span');
      l.className = 'modal-stat-label';
      l.textContent = s.label;
      box.appendChild(v);
      box.appendChild(l);
      resultStats.appendChild(box);
    });
    resultModal.hidden = false;
    resultPlayAgainBtn.focus();
    updateSummaryStats();
  }

  function hideResultModal() {
    resultModal.hidden = true;
  }

  function openGame(game) {
    hideResultModal();
    teardownActiveGame();
    activeGame = game;

    hubView.hidden = true;
    arenaView.hidden = false;

    arenaCategory.textContent = game.categoryLabel;
    arenaTitle.textContent = game.title;
    arenaHint.textContent = '';

    activeInstance = game.start({
      surface: arenaSurface,
      setHud,
      setHint(text) {
        arenaHint.textContent = text;
      },
      finish(result) {
        showResultModal(result);
      },
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function returnToHub() {
    hideResultModal();
    teardownActiveGame();
    activeGame = null;
    arenaView.hidden = true;
    hubView.hidden = false;
    updateSummaryStats();
    renderHubCards();
  }

  // Event bindings
  document.getElementById('brand-home-btn').addEventListener('click', () => {
    window.MindSound.click();
    returnToHub();
  });

  document.getElementById('back-to-hub-btn').addEventListener('click', () => {
    window.MindSound.click();
    returnToHub();
  });

  document.getElementById('restart-game-btn').addEventListener('click', () => {
    if (!activeGame) return;
    window.MindSound.click();
    openGame(activeGame);
  });

  soundBtn.addEventListener('click', () => {
    window.MindSound.toggle();
    syncSoundIcon();
  });

  document.querySelectorAll('.filter-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      window.MindSound.click();
      document.querySelectorAll('.filter-chip').forEach((c) => c.classList.remove('is-active'));
      chip.classList.add('is-active');
      activeFilter = chip.dataset.filter;
      renderHubCards();
    });
  });

  resultPlayAgainBtn.addEventListener('click', () => {
    window.MindSound.click();
    if (activeGame) openGame(activeGame);
  });

  resultHubBtn.addEventListener('click', () => {
    window.MindSound.click();
    returnToHub();
  });

  document.getElementById('reset-stats-btn').addEventListener('click', () => {
    if (window.confirm('Reset all saved personal bests and play counts?')) {
      window.MindStorage.resetAll();
      updateSummaryStats();
      renderHubCards();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!resultModal.hidden) {
        hideResultModal();
      } else if (activeGame) {
        returnToHub();
      }
    }
  });

  // Init
  syncSoundIcon();
  updateSummaryStats();
  renderHubCards();
})();
