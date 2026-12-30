/**
 * MindLab — localStorage persistence for scores and session stats
 */
(function () {
  const STORAGE_KEY = 'mindlab_stats_v1';

  const DEFAULT_DATA = {
    totalPlays: 0,
    games: {},
  };

  function read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DATA);
      const parsed = JSON.parse(raw);
      return {
        totalPlays: Number(parsed.totalPlays) || 0,
        games: parsed.games && typeof parsed.games === 'object' ? parsed.games : {},
      };
    } catch {
      return structuredClone(DEFAULT_DATA);
    }
  }

  function write(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota or private mode failures
    }
  }

  window.MindStorage = {
    getAll() {
      return read();
    },
    getGameBest(gameId) {
      const data = read();
      return data.games[gameId] || null;
    },
    /**
     * Record a completed game result.
     * mode: 'higher' (score) or 'lower' (time in seconds / ms)
     * Returns true if this run beat the personal best.
     */
    record(gameId, value, displayText, mode = 'higher') {
      const data = read();
      data.totalPlays += 1;

      const prev = data.games[gameId];
      let isNewBest = false;

      if (!prev) {
        isNewBest = true;
      } else if (mode === 'higher' && value > prev.value) {
        isNewBest = true;
      } else if (mode === 'lower' && value < prev.value) {
        isNewBest = true;
      }

      if (isNewBest) {
        data.games[gameId] = {
          value,
          display: displayText,
          plays: prev ? prev.plays + 1 : 1,
        };
      } else {
        data.games[gameId].plays = (prev.plays || 0) + 1;
      }

      write(data);
      return isNewBest;
    },
    resetAll() {
      localStorage.removeItem(STORAGE_KEY);
    },
  };
})();
