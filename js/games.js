/**
 * MindLab — Game Definitions & Engines
 * Six self-contained cognitive games with clean teardown hooks.
 */
(function () {
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatSeconds(sec) {
    const s = Math.max(0, sec);
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return mins > 0 ? `${mins}:${String(rem).padStart(2, '0')}` : `${rem}s`;
  }

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  // =========================================================================
  // 1. Memory Match
  // =========================================================================
  const MEMORY_SYMBOLS = [
    'leaf', 'sun', 'moon', 'star', 'wave', 'flame',
    'diamond', 'heart', 'anchor', 'compass', 'bell', 'key',
  ];

  const MEMORY_GLYPHS = {
    leaf: '🌿',
    sun: '☀️',
    moon: '🌙',
    star: '⭐',
    wave: '🌊',
    flame: '🔥',
    diamond: '💎',
    heart: '❤️',
    anchor: '⚓',
    compass: '🧭',
    bell: '🔔',
    key: '🔑',
  };

  function startMemoryGame(ctx) {
    let difficulty = '4x4';
    let cards = [];
    let flipped = [];
    let matchedCount = 0;
    let moves = 0;
    let seconds = 0;
    let lock = false;
    let timerId = null;
    let started = false;

    const DIFFS = {
      '4x3': { pairs: 6, cols: 'cols-4', label: 'Easy (4×3)' },
      '4x4': { pairs: 8, cols: 'cols-4', label: 'Classic (4×4)' },
      '6x4': { pairs: 12, cols: 'cols-6', label: 'Challenge (6×4)' },
    };

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function updateHud() {
      const cfg = DIFFS[difficulty];
      ctx.setHud([
        { label: 'Moves', value: String(moves) },
        { label: 'Pairs', value: `${matchedCount}/${cfg.pairs}` },
        { label: 'Time', value: formatSeconds(seconds) },
      ]);
    }

    function renderBoard() {
      stopTimer();
      const cfg = DIFFS[difficulty];
      const chosen = shuffle(MEMORY_SYMBOLS).slice(0, cfg.pairs);
      cards = shuffle([...chosen, ...chosen]).map((sym, idx) => ({
        id: idx,
        sym,
        matched: false,
      }));
      flipped = [];
      matchedCount = 0;
      moves = 0;
      seconds = 0;
      lock = false;
      started = false;
      updateHud();

      ctx.surface.innerHTML = '';

      const diffRow = makeEl('div', 'difficulty-row');
      Object.entries(DIFFS).forEach(([key, d]) => {
        const btn = makeEl('button', `diff-btn${key === difficulty ? ' is-active' : ''}`, d.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          window.MindSound.click();
          difficulty = key;
          renderBoard();
        });
        diffRow.appendChild(btn);
      });
      ctx.surface.appendChild(diffRow);

      const board = makeEl('div', `memory-board ${cfg.cols}`);
      cards.forEach((card) => {
        const btn = makeEl('button', 'memory-card');
        btn.type = 'button';
        btn.setAttribute('aria-label', 'Hidden card');
        btn.dataset.id = String(card.id);

        const inner = makeEl('div', 'memory-card-inner');
        const front = makeEl('div', 'memory-face memory-front', '?');
        const back = makeEl('div', 'memory-face memory-back', MEMORY_GLYPHS[card.sym]);
        inner.appendChild(front);
        inner.appendChild(back);
        btn.appendChild(inner);

        btn.addEventListener('click', () => handleFlip(card, btn));
        board.appendChild(btn);
      });
      ctx.surface.appendChild(board);
      ctx.setHint('Match all pairs in as few moves as possible.');
    }

    function handleFlip(card, btn) {
      if (lock || card.matched || flipped.some((f) => f.card.id === card.id)) return;

      if (!started) {
        started = true;
        timerId = setInterval(() => {
          seconds += 1;
          updateHud();
        }, 1000);
      }

      window.MindSound.flip();
      btn.classList.add('is-flipped');
      btn.setAttribute('aria-label', card.sym);
      flipped.push({ card, btn });

      if (flipped.length < 2) return;

      moves += 1;
      const [a, b] = flipped;
      updateHud();

      if (a.card.sym === b.card.sym) {
        a.card.matched = true;
        b.card.matched = true;
        a.btn.classList.add('is-matched');
        b.btn.classList.add('is-matched');
        flipped = [];
        matchedCount += 1;
        window.MindSound.match();
        updateHud();

        if (matchedCount === DIFFS[difficulty].pairs) {
          stopTimer();
          const score = moves;
          const display = `${moves} moves`;
          setTimeout(() => {
            window.MindSound.win();
            const isBest = window.MindStorage.record('memory', score, display, 'lower');
            ctx.finish({
              title: 'All pairs matched!',
              subtitle: `Completed ${DIFFS[difficulty].label} in ${formatSeconds(seconds)}.`,
              isBest,
              stats: [
                { label: 'Moves', value: String(moves) },
                { label: 'Time', value: formatSeconds(seconds) },
                { label: 'Pairs', value: String(matchedCount) },
                { label: 'Efficiency', value: `${Math.round((matchedCount / moves) * 100)}%` },
              ],
            });
          }, 420);
        }
      } else {
        lock = true;
        setTimeout(() => {
          a.btn.classList.remove('is-flipped');
          b.btn.classList.remove('is-flipped');
          a.btn.setAttribute('aria-label', 'Hidden card');
          b.btn.setAttribute('aria-label', 'Hidden card');
          flipped = [];
          lock = false;
        }, 680);
      }
    }

    renderBoard();

    return {
      cleanup: stopTimer,
    };
  }

  // =========================================================================
  // 2. Sequence Pulse (Simon 3x3)
  // =========================================================================
  function startSequenceGame(ctx) {
    let sequence = [];
    let playerIndex = 0;
    let level = 0;
    let isShowing = false;
    let isPlaying = false;
    const timeouts = new Set();

    function schedule(fn, ms) {
      const id = setTimeout(() => {
        timeouts.delete(id);
        fn();
      }, ms);
      timeouts.add(id);
    }

    function clearAll() {
      timeouts.forEach((id) => clearTimeout(id));
      timeouts.clear();
    }

    function updateHud() {
      const best = window.MindStorage.getGameBest('sequence');
      ctx.setHud([
        { label: 'Level', value: String(level) },
        { label: 'Sequence', value: String(sequence.length) },
        { label: 'Best', value: best ? best.display : '—' },
      ]);
    }

    ctx.surface.innerHTML = '';
    const wrap = makeEl('div', 'sequence-wrap');
    const status = makeEl('div', 'sequence-status', 'Press Start to watch the first pattern.');
    const grid = makeEl('div', 'sequence-grid');
    const pads = [];

    for (let i = 0; i < 9; i++) {
      const pad = makeEl('button', 'seq-pad');
      pad.type = 'button';
      pad.disabled = true;
      pad.setAttribute('aria-label', `Pad ${i + 1}`);
      pad.addEventListener('click', () => handlePadClick(i));
      pads.push(pad);
      grid.appendChild(pad);
    }

    const startBtn = makeEl('button', 'btn btn-primary', 'Start game');
    startBtn.type = 'button';
    startBtn.addEventListener('click', () => {
      window.MindSound.click();
      startBtn.hidden = true;
      sequence = [];
      level = 0;
      isPlaying = true;
      nextRound();
    });

    wrap.appendChild(status);
    wrap.appendChild(grid);
    wrap.appendChild(startBtn);
    ctx.surface.appendChild(wrap);
    ctx.setHint('Watch the pads light up, then repeat the sequence in order.');
    updateHud();

    function setPadsDisabled(disabled) {
      pads.forEach((p) => {
        p.disabled = disabled;
      });
    }

    function flashPad(idx, ms = 360) {
      const pad = pads[idx];
      if (!pad) return;
      pad.classList.add('is-lit');
      window.MindSound.pad(idx);
      schedule(() => pad.classList.remove('is-lit'), ms);
    }

    function nextRound() {
      level += 1;
      playerIndex = 0;
      sequence.push(Math.floor(Math.random() * 9));
      isShowing = true;
      setPadsDisabled(true);
      updateHud();
      status.textContent = `Watch level ${level}...`;

      const stepMs = Math.max(380, 620 - level * 18);
      sequence.forEach((padIdx, i) => {
        schedule(() => {
          flashPad(padIdx, Math.max(240, stepMs - 160));
        }, 480 + i * stepMs);
      });

      schedule(() => {
        isShowing = false;
        setPadsDisabled(false);
        status.textContent = 'Your turn — repeat the pattern.';
      }, 480 + sequence.length * stepMs + 80);
    }

    function handlePadClick(idx) {
      if (!isPlaying || isShowing) return;

      if (idx === sequence[playerIndex]) {
        flashPad(idx, 210);
        playerIndex += 1;

        if (playerIndex === sequence.length) {
          isShowing = true;
          setPadsDisabled(true);
          status.textContent = 'Nice! Next pattern coming...';
          schedule(() => nextRound(), 680);
        }
      } else {
        isPlaying = false;
        setPadsDisabled(true);
        pads[idx].classList.add('is-wrong');
        window.MindSound.error();
        const completed = Math.max(0, level - 1);
        status.textContent = `Oops — sequence ended at level ${level}.`;

        schedule(() => {
          const isBest = window.MindStorage.record('sequence', completed, `Lvl ${completed}`, 'higher');
          ctx.finish({
            title: completed >= 6 ? 'Impressive recall!' : 'Good session',
            subtitle: `You cleared ${completed} full level${completed === 1 ? '' : 's'}.`,
            isBest: completed > 0 && isBest,
            stats: [
              { label: 'Levels cleared', value: String(completed) },
              { label: 'Longest chain', value: `${sequence.length} pads` },
            ],
          });
        }, 520);
      }
    }

    return { cleanup: clearAll };
  }

  // =========================================================================
  // 3. Quick Math
  // =========================================================================
  function startMathGame(ctx) {
    const DURATION = 60;
    let difficulty = 'medium';
    let timeLeft = DURATION;
    let score = 0;
    let streak = 0;
    let bestStreak = 0;
    let attempted = 0;
    let correct = 0;
    let currentAnswer = 0;
    let timerId = null;
    let running = false;

    const DIFFS = {
      easy: { label: 'Easy' },
      medium: { label: 'Medium' },
      hard: { label: 'Hard' },
    };

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function generateProblem() {
      const ops = difficulty === 'easy' ? ['+', '-'] : ['+', '-', '×', '÷'];
      const op = ops[Math.floor(Math.random() * ops.length)];
      let a = 0;
      let b = 0;
      let ans = 0;

      if (op === '+') {
        const max = difficulty === 'easy' ? 20 : difficulty === 'medium' ? 50 : 99;
        a = randInt(2, max);
        b = randInt(2, max);
        ans = a + b;
      } else if (op === '-') {
        const max = difficulty === 'easy' ? 20 : difficulty === 'medium' ? 60 : 120;
        a = randInt(6, max);
        b = randInt(2, a - 1);
        ans = a - b;
      } else if (op === '×') {
        const maxA = difficulty === 'medium' ? 12 : 16;
        const maxB = difficulty === 'medium' ? 12 : 14;
        a = randInt(2, maxA);
        b = randInt(2, maxB);
        ans = a * b;
      } else {
        b = randInt(2, difficulty === 'medium' ? 12 : 15);
        ans = randInt(2, difficulty === 'medium' ? 12 : 15);
        a = b * ans;
      }

      currentAnswer = ans;
      return `${a} ${op} ${b}`;
    }

    function randInt(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function updateHud() {
      ctx.setHud([
        { label: 'Score', value: String(score) },
        { label: 'Streak', value: String(streak) },
        { label: 'Time', value: `${timeLeft}s`, urgent: timeLeft <= 10 && running },
      ]);
    }

    function renderIntro() {
      stopTimer();
      running = false;
      timeLeft = DURATION;
      score = 0;
      streak = 0;
      bestStreak = 0;
      attempted = 0;
      correct = 0;
      updateHud();

      ctx.surface.innerHTML = '';
      const panel = makeEl('div', 'intro-panel');
      const desc = makeEl('p', '', 'Solve as many arithmetic problems as you can in 60 seconds. Streaks boost your score.');

      const diffRow = makeEl('div', 'difficulty-row');
      diffRow.style.marginBottom = '4px';
      Object.entries(DIFFS).forEach(([key, d]) => {
        const btn = makeEl('button', `diff-btn${key === difficulty ? ' is-active' : ''}`, d.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          window.MindSound.click();
          difficulty = key;
          renderIntro();
        });
        diffRow.appendChild(btn);
      });

      const startBtn = makeEl('button', 'btn btn-primary', 'Start 60s sprint');
      startBtn.type = 'button';
      startBtn.addEventListener('click', () => {
        window.MindSound.go();
        startSession();
      });

      panel.appendChild(desc);
      panel.appendChild(diffRow);
      panel.appendChild(startBtn);
      ctx.surface.appendChild(panel);
      ctx.setHint('Type your answer and press Enter, or use the on-screen keypad.');
    }

    function startSession() {
      running = true;
      ctx.surface.innerHTML = '';

      const wrap = makeEl('div', 'math-wrap');
      const track = makeEl('div', 'math-progress-track');
      const fill = makeEl('div', 'math-progress-fill');
      fill.style.width = '100%';
      track.appendChild(fill);

      const expr = makeEl('div', 'math-expression', generateProblem());
      const inputRow = makeEl('form', 'math-input-row');
      const input = makeEl('input', 'math-input');
      input.type = 'number';
      input.inputMode = 'numeric';
      input.placeholder = 'Answer';
      input.setAttribute('aria-label', 'Math answer');

      const submitBtn = makeEl('button', 'btn btn-primary', 'Submit');
      submitBtn.type = 'submit';
      inputRow.appendChild(input);
      inputRow.appendChild(submitBtn);

      const numpad = makeEl('div', 'numpad');
      ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'C', '0', '⌫'].forEach((label) => {
        const key = makeEl('button', 'numpad-key', label);
        key.type = 'button';
        key.addEventListener('click', () => {
          if (label === 'C') input.value = '';
          else if (label === '⌫') input.value = input.value.slice(0, -1);
          else input.value += label;
          input.focus();
        });
        numpad.appendChild(key);
      });

      inputRow.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!running || input.value.trim() === '') return;

        const val = Number(input.value.trim());
        attempted += 1;

        if (val === currentAnswer) {
          correct += 1;
          streak += 1;
          bestStreak = Math.max(bestStreak, streak);
          score += 10 + Math.min(streak - 1, 5) * 2;
          window.MindSound.correct();
          input.classList.remove('is-wrong');
          input.classList.add('is-correct');
          setTimeout(() => input.classList.remove('is-correct'), 180);
          input.value = '';
          expr.textContent = generateProblem();
        } else {
          streak = 0;
          window.MindSound.error();
          input.classList.remove('is-correct');
          input.classList.add('is-wrong');
          setTimeout(() => input.classList.remove('is-wrong'), 260);
          input.select();
        }
        updateHud();
      });

      wrap.appendChild(track);
      wrap.appendChild(expr);
      wrap.appendChild(inputRow);
      wrap.appendChild(numpad);
      ctx.surface.appendChild(wrap);

      input.focus();
      updateHud();

      timerId = setInterval(() => {
        timeLeft -= 1;
        fill.style.width = `${(timeLeft / DURATION) * 100}%`;
        updateHud();

        if (timeLeft <= 0) {
          stopTimer();
          running = false;
          window.MindSound.win();
          const acc = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
          const isBest = window.MindStorage.record('math', score, `${score} pts`, 'higher');
          ctx.finish({
            title: 'Time is up!',
            subtitle: `Solved ${correct} problem${correct === 1 ? '' : 's'} on ${DIFFS[difficulty].label}.`,
            isBest: score > 0 && isBest,
            stats: [
              { label: 'Score', value: String(score) },
              { label: 'Accuracy', value: `${acc}%` },
              { label: 'Best streak', value: String(bestStreak) },
              { label: 'Solved', value: String(correct) },
            ],
          });
        }
      }, 1000);
    }

    renderIntro();
    return { cleanup: stopTimer };
  }

  // =========================================================================
  // 4. Color Clash (Stroop Test)
  // =========================================================================
  const STROOP_COLORS = [
    { name: 'Crimson', hex: '#DC2626' },
    { name: 'Cobalt', hex: '#2563EB' },
    { name: 'Forest', hex: '#16A34A' },
    { name: 'Amber', hex: '#D97706' },
    { name: 'Plum', hex: '#7E22CE' },
    { name: 'Slate', hex: '#334155' },
  ];

  function startStroopGame(ctx) {
    const DURATION = 45;
    let timeLeft = DURATION;
    let score = 0;
    let streak = 0;
    let correct = 0;
    let attempts = 0;
    let targetColor = null;
    let timerId = null;
    let running = false;

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function updateHud() {
      ctx.setHud([
        { label: 'Score', value: String(score) },
        { label: 'Streak', value: String(streak) },
        { label: 'Time', value: `${timeLeft}s`, urgent: timeLeft <= 10 && running },
      ]);
    }

    function renderIntro() {
      stopTimer();
      running = false;
      timeLeft = DURATION;
      score = 0;
      streak = 0;
      correct = 0;
      attempts = 0;
      updateHud();

      ctx.surface.innerHTML = '';
      const panel = makeEl('div', 'intro-panel');
      panel.appendChild(
        makeEl('p', '', 'Ignore what the word spells. Select the button matching the actual ink color as quickly as you can.')
      );
      const startBtn = makeEl('button', 'btn btn-primary', 'Start 45s test');
      startBtn.type = 'button';
      startBtn.addEventListener('click', () => {
        window.MindSound.go();
        startSession();
      });
      panel.appendChild(startBtn);
      ctx.surface.appendChild(panel);
      ctx.setHint('Tap the INK color, not the word text.');
    }

    function startSession() {
      running = true;
      ctx.surface.innerHTML = '';

      const wrap = makeEl('div', 'stroop-wrap');
      const prompt = makeEl('div', 'stroop-prompt', 'Tap the ink color');
      const stage = makeEl('div', 'stroop-stage');
      const wordEl = makeEl('div', 'stroop-word', '');
      stage.appendChild(wordEl);

      const optionsEl = makeEl('div', 'stroop-options');
      wrap.appendChild(prompt);
      wrap.appendChild(stage);
      wrap.appendChild(optionsEl);
      ctx.surface.appendChild(wrap);

      function nextCard() {
        const ink = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
        const others = STROOP_COLORS.filter((c) => c.name !== ink.name);
        // 80% chance word mismatches ink to create the Stroop effect
        const wordColor = Math.random() < 0.8
          ? others[Math.floor(Math.random() * others.length)]
          : ink;

        targetColor = ink;
        wordEl.textContent = wordColor.name.toUpperCase();
        wordEl.style.color = ink.hex;

        const distractors = shuffle(others).slice(0, 3);
        const choices = shuffle([ink, ...distractors]);

        optionsEl.innerHTML = '';
        choices.forEach((choice) => {
          const btn = makeEl('button', 'stroop-btn');
          btn.type = 'button';
          const swatch = makeEl('span', 'stroop-swatch');
          swatch.style.backgroundColor = choice.hex;
          btn.appendChild(swatch);
          btn.appendChild(makeEl('span', '', choice.name));

          btn.addEventListener('click', () => {
            if (!running) return;
            attempts += 1;
            if (choice.name === targetColor.name) {
              correct += 1;
              streak += 1;
              score += 10 + Math.min(streak - 1, 5) * 2;
              window.MindSound.correct();
              stage.classList.remove('is-wrong');
              stage.classList.add('is-correct');
              setTimeout(() => stage.classList.remove('is-correct'), 150);
            } else {
              streak = 0;
              window.MindSound.error();
              stage.classList.remove('is-correct');
              stage.classList.add('is-wrong');
              setTimeout(() => stage.classList.remove('is-wrong'), 180);
            }
            updateHud();
            nextCard();
          });
          optionsEl.appendChild(btn);
        });
      }

      nextCard();
      updateHud();

      timerId = setInterval(() => {
        timeLeft -= 1;
        updateHud();
        if (timeLeft <= 0) {
          stopTimer();
          running = false;
          window.MindSound.win();
          const acc = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
          const isBest = window.MindStorage.record('stroop', score, `${score} pts`, 'higher');
          ctx.finish({
            title: 'Focus test complete',
            subtitle: `You matched ${correct} ink colors in 45 seconds.`,
            isBest: score > 0 && isBest,
            stats: [
              { label: 'Score', value: String(score) },
              { label: 'Accuracy', value: `${acc}%` },
              { label: 'Correct', value: String(correct) },
              { label: 'Attempts', value: String(attempts) },
            ],
          });
        }
      }, 1000);
    }

    renderIntro();
    return { cleanup: stopTimer };
  }

  // =========================================================================
  // 5. Number Grid (Schulte Table)
  // =========================================================================
  function startSchulteGame(ctx) {
    let size = 5; // 4, 5, or 6
    let nextNum = 1;
    let mistakes = 0;
    let startTime = 0;
    let elapsed = 0;
    let timerId = null;

    function stopTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function updateHud() {
      const total = size * size;
      ctx.setHud([
        { label: 'Next', value: `${Math.min(nextNum, total)}/${total}` },
        { label: 'Mistakes', value: String(mistakes) },
        { label: 'Time', value: `${elapsed.toFixed(1)}s` },
      ]);
    }

    function renderBoard() {
      stopTimer();
      nextNum = 1;
      mistakes = 0;
      startTime = 0;
      elapsed = 0;
      const total = size * size;
      const numbers = shuffle(Array.from({ length: total }, (_, i) => i + 1));

      ctx.surface.innerHTML = '';

      const diffRow = makeEl('div', 'difficulty-row');
      [
        { s: 4, label: 'Easy (4×4)' },
        { s: 5, label: 'Classic (5×5)' },
        { s: 6, label: 'Hard (6×6)' },
      ].forEach((d) => {
        const btn = makeEl('button', `diff-btn${d.s === size ? ' is-active' : ''}`, d.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          window.MindSound.click();
          size = d.s;
          renderBoard();
        });
        diffRow.appendChild(btn);
      });
      ctx.surface.appendChild(diffRow);

      const wrap = makeEl('div', 'schulte-wrap');
      const targetBanner = makeEl('div', 'schulte-target');
      targetBanner.innerHTML = `Find number <strong id="schulte-next-val">1</strong>`;

      const grid = makeEl('div', 'schulte-grid');
      grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;

      numbers.forEach((num) => {
        const cell = makeEl('button', 'schulte-cell', String(num));
        cell.type = 'button';
        cell.addEventListener('click', () => {
          if (num < nextNum) return;

          if (!startTime) {
            startTime = performance.now();
            timerId = setInterval(() => {
              elapsed = (performance.now() - startTime) / 1000;
              updateHud();
            }, 100);
          }

          if (num === nextNum) {
            window.MindSound.click();
            cell.classList.add('is-found');
            nextNum += 1;
            const nextEl = document.getElementById('schulte-next-val');
            if (nextEl && nextNum <= total) nextEl.textContent = String(nextNum);
            updateHud();

            if (nextNum > total) {
              stopTimer();
              const finalSec = Number(((performance.now() - startTime) / 1000).toFixed(2));
              window.MindSound.win();
              const isBest = window.MindStorage.record('schulte', finalSec, `${finalSec.toFixed(1)}s`, 'lower');
              ctx.finish({
                title: 'Grid cleared!',
                subtitle: `Found 1 to ${total} in ascending order.`,
                isBest,
                stats: [
                  { label: 'Time', value: `${finalSec.toFixed(2)}s` },
                  { label: 'Mistakes', value: String(mistakes) },
                  { label: 'Grid', value: `${size}×${size}` },
                  { label: 'Pace', value: `${(total / finalSec).toFixed(1)}/s` },
                ],
              });
            }
          } else {
            mistakes += 1;
            window.MindSound.error();
            cell.classList.add('is-wrong');
            setTimeout(() => cell.classList.remove('is-wrong'), 240);
            updateHud();
          }
        });
        grid.appendChild(cell);
      });

      wrap.appendChild(targetBanner);
      wrap.appendChild(grid);
      ctx.surface.appendChild(wrap);
      ctx.setHint('Tap numbers in ascending order starting from 1. Timer begins on your first click.');
      updateHud();
    }

    renderBoard();
    return { cleanup: stopTimer };
  }

  // =========================================================================
  // 6. Reaction Timer
  // =========================================================================
  function startReactionGame(ctx) {
    const TOTAL_ROUNDS = 5;
    let state = 'idle'; // idle | waiting | ready | early | result
    let results = [];
    let waitTimeout = null;
    let readyTime = 0;

    function clearWait() {
      if (waitTimeout) {
        clearTimeout(waitTimeout);
        waitTimeout = null;
      }
    }

    ctx.surface.innerHTML = '';
    const wrap = makeEl('div', 'reaction-wrap');
    const pad = makeEl('button', 'reaction-pad state-idle');
    pad.type = 'button';
    pad.id = 'reaction-pad-btn';

    const mainText = makeEl('div', 'reaction-pad-main', 'Tap to start');
    const subText = makeEl('div', 'reaction-pad-sub', `Complete ${TOTAL_ROUNDS} rounds to measure your average reflex speed.`);
    pad.appendChild(mainText);
    pad.appendChild(subText);

    const roundsRow = makeEl('div', 'reaction-rounds');
    wrap.appendChild(pad);
    wrap.appendChild(roundsRow);
    ctx.surface.appendChild(wrap);
    ctx.setHint('You can also press Spacebar when the panel turns green.');

    function updateHud() {
      const avg = results.length
        ? `${Math.round(results.reduce((a, b) => a + b, 0) / results.length)} ms`
        : '—';
      const best = results.length ? `${Math.min(...results)} ms` : '—';
      ctx.setHud([
        { label: 'Round', value: `${Math.min(results.length + 1, TOTAL_ROUNDS)}/${TOTAL_ROUNDS}` },
        { label: 'Average', value: avg },
        { label: 'Fastest', value: best },
      ]);

      roundsRow.innerHTML = '';
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        const chip = makeEl('span', `reaction-chip${i < results.length ? ' is-done' : ''}`);
        chip.textContent = i < results.length ? `${results[i]} ms` : `R${i + 1}`;
        roundsRow.appendChild(chip);
      }
    }

    function setPad(newState, main, sub) {
      state = newState;
      pad.className = `reaction-pad state-${newState}`;
      mainText.textContent = main;
      subText.textContent = sub;
    }

    function beginRound() {
      clearWait();
      setPad('waiting', 'Wait for green…', 'Hold steady until the color changes.');
      const delay = 1400 + Math.random() * 2600;
      waitTimeout = setTimeout(() => {
        readyTime = performance.now();
        window.MindSound.go();
        setPad('ready', 'Tap now!', 'Click or press Spacebar immediately.');
      }, delay);
    }

    function handleTrigger() {
      if (state === 'idle' || state === 'early' || state === 'result') {
        if (results.length >= TOTAL_ROUNDS) return;
        beginRound();
      } else if (state === 'waiting') {
        clearWait();
        window.MindSound.error();
        setPad('early', 'Too soon!', 'Tap to try this round again.');
      } else if (state === 'ready') {
        const ms = Math.round(performance.now() - readyTime);
        results.push(ms);
        window.MindSound.correct();
        updateHud();

        if (results.length >= TOTAL_ROUNDS) {
          const avg = Math.round(results.reduce((a, b) => a + b, 0) / results.length);
          const fastest = Math.min(...results);
          const isBest = window.MindStorage.record('reaction', avg, `${avg} ms`, 'lower');
          window.MindSound.win();
          ctx.finish({
            title: avg < 240 ? 'Lightning reflexes!' : 'Reflex test complete',
            subtitle: `Average across ${TOTAL_ROUNDS} rounds.`,
            isBest,
            stats: [
              { label: 'Average', value: `${avg} ms` },
              { label: 'Fastest', value: `${fastest} ms` },
              { label: 'Slowest', value: `${Math.max(...results)} ms` },
              { label: 'Rounds', value: String(TOTAL_ROUNDS) },
            ],
          });
        } else {
          setPad('result', `${ms} ms`, 'Nice! Tap to start the next round.');
        }
      }
    }

    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        handleTrigger();
      }
    }

    pad.addEventListener('click', handleTrigger);
    window.addEventListener('keydown', onKeyDown);
    updateHud();

    return {
      cleanup() {
        clearWait();
        window.removeEventListener('keydown', onKeyDown);
      },
    };
  }

  // =========================================================================
  // Registry exported to app.js
  // =========================================================================
  window.MindGames = [
    {
      id: 'memory',
      title: 'Memory Match',
      category: 'memory',
      categoryLabel: 'Memory',
      description: 'Flip cards and recall symbol positions to clear every pair in the fewest moves.',
      iconSvg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>`,
      start: startMemoryGame,
    },
    {
      id: 'sequence',
      title: 'Sequence Pulse',
      category: 'memory',
      categoryLabel: 'Memory',
      description: 'Follow a growing light-and-tone sequence across a 3×3 pad grid to stretch working memory.',
      iconSvg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="18" cy="12" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>`,
      start: startSequenceGame,
    },
    {
      id: 'math',
      title: 'Quick Math',
      category: 'speed',
      categoryLabel: 'Speed',
      description: 'Race the 60-second clock solving adaptive arithmetic problems and building streaks.',
      iconSvg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="8" y2="12"/><line x1="5" y1="9" x2="11" y2="9"/><line x1="14" y1="9" x2="19" y2="9"/><line x1="6" y1="15" x2="10" y2="19"/><line x1="10" y1="15" x2="6" y2="19"/><line x1="14" y1="15.5" x2="19" y2="15.5"/><line x1="14" y1="18.5" x2="19" y2="18.5"/></svg>`,
      start: startMathGame,
    },
    {
      id: 'stroop',
      title: 'Color Clash',
      category: 'focus',
      categoryLabel: 'Focus',
      description: 'Resist automatic reading habits by tapping the ink color instead of the written word.',
      iconSvg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9c0-1.66-1.34-3-3-3h-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2z"/><circle cx="8" cy="11" r="1"/><circle cx="9.5" cy="15.5" r="1"/><circle cx="14.5" cy="15.5" r="1"/></svg>`,
      start: startStroopGame,
    },
    {
      id: 'schulte',
      title: 'Number Grid',
      category: 'focus',
      categoryLabel: 'Focus',
      description: 'Scan the shuffled table and tap numbers in order as fast as possible to sharpen visual attention.',
      iconSvg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/></svg>`,
      start: startSchulteGame,
    },
    {
      id: 'reaction',
      title: 'Reaction Timer',
      category: 'speed',
      categoryLabel: 'Speed',
      description: 'Wait for the panel to turn green and respond in milliseconds across five focused rounds.',
      iconSvg: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
      start: startReactionGame,
    },
  ];
})();
