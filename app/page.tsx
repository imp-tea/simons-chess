"use client";

import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;
const FILE_COLORS = ["#ef5a43", "#d99113", "#619f44", "#2a9f92", "#347ab7", "#695bb3", "#a64b8b", "#be5548"];

type Mode = "learn" | "flow";
type Level = "guided" | "classic" | "master";
type Direction = "w" | "a" | "s" | "d";
type Square = `${(typeof FILES)[number]}${(typeof RANKS)[number]}`;

type FlowToken = {
  id: number;
  square: Square;
  direction: Direction;
};

const LEVELS: Record<Level, { label: string; note: string; duration: number; tolerance: number }> = {
  guided: { label: "Guided", note: "Color + target hint", duration: 5600, tolerance: 0.14 },
  classic: { label: "Classic", note: "Coordinates only", duration: 4300, tolerance: 0.105 },
  master: { label: "Master", note: "No board labels", duration: 3300, tolerance: 0.075 },
};

const DIRECTION_META: Record<Direction, { arrow: string; label: string }> = {
  w: { arrow: "↓", label: "Top to bottom" },
  a: { arrow: "←", label: "Right to left" },
  s: { arrow: "→", label: "Left to right" },
  d: { arrow: "↑", label: "Bottom to top" },
};

function randomSquare(exclude?: Square): Square {
  let next: Square;
  do {
    next = `${FILES[Math.floor(Math.random() * 8)]}${RANKS[Math.floor(Math.random() * 8)]}` as Square;
  } while (next === exclude);
  return next;
}

function randomToken(previous?: FlowToken | null): FlowToken {
  const directions: Direction[] = ["w", "a", "s", "d"];
  return {
    id: Date.now() + Math.random(),
    square: randomSquare(previous?.square),
    direction: directions[Math.floor(Math.random() * directions.length)],
  };
}

function visualPosition(square: Square, flipped: boolean) {
  const fileIndex = FILES.indexOf(square[0] as (typeof FILES)[number]);
  const rankIndex = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
  return {
    x: ((flipped ? 7 - fileIndex : fileIndex) + 0.5) / 8,
    y: ((flipped ? rankIndex : 7 - rankIndex) + 0.5) / 8,
  };
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("learn");
  const [level, setLevel] = useState<Level>("guided");
  const [flipped, setFlipped] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [prompt, setPrompt] = useState<Square>("e4");
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [errors, setErrors] = useState(0);
  const [feedback, setFeedback] = useState("Find the square");

  const [flowStarted, setFlowStarted] = useState(false);
  const [flowToken, setFlowToken] = useState<FlowToken | null>(null);
  const [flowProgress, setFlowProgress] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const livesRef = useRef(3);
  const flowStartedRef = useRef(false);
  const nextTimerRef = useRef<number | null>(null);

  const files = useMemo(() => (flipped ? [...FILES].reverse() : [...FILES]), [flipped]);
  const ranks = useMemo(() => (flipped ? [...RANKS] : [...RANKS].reverse()), [flipped]);

  useEffect(() => {
    livesRef.current = lives;
  }, [lives]);

  useEffect(() => {
    flowStartedRef.current = flowStarted;
  }, [flowStarted]);

  const playTone = useCallback(
    (kind: "good" | "bad" | "tick") => {
      if (!soundOn || typeof window === "undefined") return;
      const AudioContextClass = window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = kind === "bad" ? "sawtooth" : "sine";
      oscillator.frequency.value = kind === "good" ? 660 : kind === "bad" ? 165 : 390;
      gain.gain.setValueAtTime(0.07, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.12);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.12);
      window.setTimeout(() => void context.close(), 180);
    },
    [soundOn],
  );

  const speakPrompt = useCallback(() => {
    if (!soundOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${prompt[0]} ${prompt[1]}`);
    utterance.rate = 0.9;
    utterance.pitch = 0.9;
    window.speechSynthesis.speak(utterance);
  }, [prompt, soundOn]);

  const nextLearnPrompt = useCallback(() => {
    setPrompt((current) => randomSquare(current));
    setFeedback("Find the square");
  }, []);

  const handleSquareClick = (square: Square) => {
    if (mode !== "learn") return;
    if (square === prompt) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((best) => Math.max(best, nextStreak));
      setScore((current) => current + 100 + Math.min(streak, 10) * 10);
      setFeedback("Perfect square");
      playTone("good");
      window.setTimeout(nextLearnPrompt, 380);
    } else {
      setStreak(0);
      setErrors((current) => current + 1);
      setFeedback(`${square} is not it — try again`);
      playTone("bad");
    }
  };

  const queueFlowToken = useCallback((previous: FlowToken | null, delay = 360) => {
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    nextTimerRef.current = window.setTimeout(() => {
      if (flowStartedRef.current) setFlowToken(randomToken(previous));
    }, delay);
  }, []);

  const loseLife = useCallback(
    (message: string, previous: FlowToken | null) => {
      const nextLives = Math.max(0, livesRef.current - 1);
      livesRef.current = nextLives;
      setLives(nextLives);
      setStreak(0);
      setErrors((current) => current + 1);
      setFeedback(message);
      setFlowToken(null);
      playTone("bad");
      if (nextLives === 0) {
        flowStartedRef.current = false;
        setFlowStarted(false);
        setGameOver(true);
      } else {
        queueFlowToken(previous, 560);
      }
    },
    [playTone, queueFlowToken],
  );

  useEffect(() => {
    if (!flowStarted || !flowToken) return;
    const start = performance.now();
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / LEVELS[level].duration);
      setFlowProgress(progress);
      if (progress >= 1) {
        loseLife(`Missed ${flowToken.square}`, flowToken);
        return;
      }
      frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [flowStarted, flowToken, level, loseLife]);

  const targetProgress = useCallback(
    (token: FlowToken) => {
      const { x, y } = visualPosition(token.square, flipped);
      if (token.direction === "w") return y;
      if (token.direction === "d") return 1 - y;
      if (token.direction === "s") return x;
      return 1 - x;
    },
    [flipped],
  );

  const hitFlow = useCallback(
    (direction: Direction) => {
      if (!flowStarted || !flowToken) return;
      if (direction !== flowToken.direction) {
        loseLife(`Wrong lane — use ${flowToken.direction.toUpperCase()}`, flowToken);
        return;
      }
      const distance = Math.abs(flowProgress - targetProgress(flowToken));
      if (distance <= LEVELS[level].tolerance) {
        const quality = distance < LEVELS[level].tolerance * 0.38 ? "Perfect!" : "Good!";
        const points = quality === "Perfect!" ? 250 : 150;
        const nextStreak = streak + 1;
        setScore((current) => current + points + Math.min(streak, 10) * 10);
        setStreak(nextStreak);
        setBestStreak((best) => Math.max(best, nextStreak));
        setFeedback(`${quality} ${flowToken.square}`);
        playTone("good");
        const previous = flowToken;
        setFlowToken(null);
        queueFlowToken(previous, 260);
      } else {
        const timing = flowProgress < targetProgress(flowToken) ? "Too early" : "Too late";
        loseLife(`${timing} on ${flowToken.square}`, flowToken);
      }
    },
    [flowProgress, flowStarted, flowToken, level, loseLife, playTone, queueFlowToken, streak, targetProgress],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (mode !== "flow" || event.repeat) return;
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d"].includes(key)) {
        event.preventDefault();
        hitFlow(key as Direction);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hitFlow, mode]);

  useEffect(() => {
    return () => {
      if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    };
  }, []);

  const startFlow = () => {
    if (nextTimerRef.current) window.clearTimeout(nextTimerRef.current);
    livesRef.current = 3;
    flowStartedRef.current = true;
    setLives(3);
    setScore(0);
    setStreak(0);
    setErrors(0);
    setGameOver(false);
    setFeedback("Watch the lane, then hit the key");
    setFlowProgress(0);
    setFlowStarted(true);
    setFlowToken(randomToken());
  };

  const changeMode = (nextMode: Mode) => {
    setMode(nextMode);
    setFeedback(nextMode === "learn" ? "Find the square" : "Ready for the rhythm?");
    if (nextMode === "learn") {
      flowStartedRef.current = false;
      setFlowStarted(false);
      setFlowToken(null);
    }
  };

  const flowStyle = useMemo(() => {
    if (!flowToken) return undefined;
    const { x, y } = visualPosition(flowToken.square, flipped);
    let left = x;
    let top = y;
    if (flowToken.direction === "w") top = flowProgress;
    if (flowToken.direction === "d") top = 1 - flowProgress;
    if (flowToken.direction === "s") left = flowProgress;
    if (flowToken.direction === "a") left = 1 - flowProgress;
    return { "--token-x": `${left * 100}%`, "--token-y": `${top * 100}%` } as CSSProperties;
  }, [flowProgress, flowToken, flipped]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Simon’s Chess home">
          <span className="brand-mark" aria-hidden="true">♞</span>
          <span><strong>SIMON’S</strong> CHESS</span>
          <small>COORDINATE LAB</small>
        </a>
        <div className="header-actions">
          <button className="text-button" onClick={() => setFlipped((value) => !value)}>
            <span aria-hidden="true">↻</span> {flipped ? "Black side" : "White side"}
          </button>
          <button className="icon-button" onClick={() => setSoundOn((value) => !value)} aria-label={soundOn ? "Mute sound" : "Turn sound on"}>
            {soundOn ? "◖))" : "◖×"}
          </button>
        </div>
      </header>

      <section className="game-wrap" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span /> THINK IN SQUARES</div>
          <h1>See it. Say it.<br /><em>Own the board.</em></h1>
          <p>Train chess coordinates until <strong>“knight to g3”</strong> feels as natural as your own name.</p>
        </div>

        <div className="mode-tabs" role="tablist" aria-label="Game mode">
          <button role="tab" aria-selected={mode === "learn"} className={mode === "learn" ? "active" : ""} onClick={() => changeMode("learn")}>
            <span>01</span> Square Sprint <small>Learn the board</small>
          </button>
          <button role="tab" aria-selected={mode === "flow"} className={mode === "flow" ? "active" : ""} onClick={() => changeMode("flow")}>
            <span>02</span> Chess Flow <small>Rhythm mode</small>
          </button>
        </div>

        <div className="game-layout">
          <section className={`board-stage ${mode === "flow" ? "flow-stage" : ""}`} aria-label="Chess training board">
            {mode === "flow" && <LaneKey direction="w" active={flowToken?.direction === "w"} onHit={hitFlow} />}
            {mode === "flow" && <LaneKey direction="a" active={flowToken?.direction === "a"} onHit={hitFlow} />}
            {mode === "flow" && <LaneKey direction="s" active={flowToken?.direction === "s"} onHit={hitFlow} />}
            {mode === "flow" && <LaneKey direction="d" active={flowToken?.direction === "d"} onHit={hitFlow} />}

            <div className="board-frame">
              <div className={`chessboard level-${level}`}>
                {ranks.flatMap((rank, rowIndex) =>
                  files.map((file, columnIndex) => {
                    const square = `${file}${rank}` as Square;
                    const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 1;
                    const isTarget = mode === "learn" ? square === prompt : flowToken?.square === square;
                    const showTarget = level === "guided" && isTarget;
                    return (
                      <button
                        type="button"
                        className={`square ${isLight ? "light" : "dark"} ${showTarget ? "target" : ""}`}
                        key={square}
                        aria-label={`Square ${square}`}
                        onClick={() => handleSquareClick(square)}
                        disabled={mode === "flow"}
                      >
                        {level !== "master" && (
                          <span className="cell-coordinate" style={level === "guided" ? { color: FILE_COLORS[FILES.indexOf(file)] } : undefined}>
                            {square}
                          </span>
                        )}
                        {columnIndex === 0 && level !== "master" && <span className="rank-label">{rank}</span>}
                        {rowIndex === 7 && level !== "master" && <span className="file-label">{file}</span>}
                      </button>
                    );
                  }),
                )}
              </div>
              {mode === "flow" && flowToken && (
                <div className={`flow-token dir-${flowToken.direction}`} style={flowStyle} aria-hidden="true">
                  <span>{flowToken.square}</span>
                </div>
              )}
              {mode === "flow" && !flowStarted && (
                <div className="board-overlay">
                  <span className="overlay-knight">♞</span>
                  <strong>{gameOver ? "Run complete" : "Find the beat"}</strong>
                  <p>{gameOver ? `You scored ${score.toLocaleString()} points.` : "A coordinate will cross the board. Hit its lane key as it reaches the named square."}</p>
                  <button onClick={startFlow}>{gameOver ? "Play again" : "Start Chess Flow"} <span>→</span></button>
                </div>
              )}
            </div>
          </section>

          <aside className="control-panel">
            <div className="score-row">
              <div><span>SCORE</span><strong>{score.toLocaleString().padStart(4, "0")}</strong></div>
              <div><span>STREAK</span><strong>{streak}<small>×</small></strong></div>
              <div><span>{mode === "flow" ? "LIVES" : "MISSES"}</span><strong className={mode === "flow" ? "lives" : ""}>{mode === "flow" ? "●".repeat(lives) + "○".repeat(3 - lives) : errors}</strong></div>
            </div>

            {mode === "learn" ? (
              <div className="prompt-card">
                <span className="prompt-kicker">SIMON SAYS</span>
                <div className="prompt-square">{prompt}</div>
                <p>Tap this square on the board</p>
                <button className="listen-button" onClick={speakPrompt}><span aria-hidden="true">◖))</span> Hear callout</button>
              </div>
            ) : (
              <div className="flow-instruction">
                <span className="prompt-kicker">NOW PLAYING</span>
                <div className="flow-prompt">
                  <strong>{flowToken?.square ?? "—"}</strong>
                  <span>{flowToken ? `${flowToken.direction.toUpperCase()} ${DIRECTION_META[flowToken.direction].arrow}` : "Press start"}</span>
                </div>
                <p>Hit the matching lane key when the tile crosses its square.</p>
                {flowStarted && <button className="stop-button" onClick={() => { flowStartedRef.current = false; setFlowStarted(false); setFlowToken(null); }}>End run</button>}
              </div>
            )}

            <div className={`feedback ${feedback.includes("Perfect") || feedback.includes("Good") ? "positive" : ""}`} aria-live="polite">
              <span aria-hidden="true">{feedback.includes("Perfect") || feedback.includes("Good") ? "◆" : "◇"}</span> {feedback}
            </div>

            <div className="difficulty-block">
              <div className="section-label"><span>DIFFICULTY</span><small>BEST STREAK {bestStreak}</small></div>
              <div className="level-options">
                {(Object.keys(LEVELS) as Level[]).map((option) => (
                  <button key={option} className={level === option ? "active" : ""} onClick={() => setLevel(option)}>
                    <span className="radio-dot" />
                    <strong>{LEVELS[option].label}</strong>
                    <small>{LEVELS[option].note}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="tip-card">
              <span>COACH’S NOTE</span>
              <p>{mode === "learn" ? "Say each coordinate out loud before you click. Sound + sight makes it stick." : "Don’t chase the tile. Fix your eyes on the target square and let it come to you."}</p>
            </div>
          </aside>
        </div>
      </section>

      <footer>
        <p><span>♞</span> Built to turn 64 squares into second nature.</p>
        <p>Mouse · Touch · W A S D</p>
      </footer>
    </main>
  );
}

function LaneKey({ direction, active, onHit }: { direction: Direction; active: boolean; onHit: (direction: Direction) => void }) {
  return (
    <button
      className={`lane-key lane-${direction} ${active ? "active" : ""}`}
      onClick={() => onHit(direction)}
      aria-label={`${direction.toUpperCase()} lane, ${DIRECTION_META[direction].label}`}
    >
      <strong>{direction.toUpperCase()}</strong>
      <span>{DIRECTION_META[direction].arrow}</span>
    </button>
  );
}
