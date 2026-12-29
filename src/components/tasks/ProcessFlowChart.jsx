// components/tasks/ProcessFlowChart.jsx
import { useCallback, useEffect, useRef, useState } from "react";

// [id, type, x, y, label, sublabel]
const NODES = [
  ["deck", "start", 495, 36, "Decker"],
  ["g1", "gw", 495, 100, "✕"],
  ["par", "gw", 495, 170, "+"],
  ["qe", "task", 260, 240, "Quality Evaluator"],
  ["se", "se", 730, 240, "S&E"],
  ["gq", "gw", 260, 310, "✕"],
  ["chk", "task", 260, 390, "Checker"],
  ["sup", "task", 260, 480, "Supervisor"],
  ["g2", "gw", 260, 550, "✕"],
  ["qa", "task", 260, 620, "QA Admin"],
  ["g6", "gw", 260, 690, "✕"],
  ["lrd", "task", 260, 760, "LRD Chief Admin"],
  ["odr", "claim", 260, 840, "OD Receiving", "needs claim"],
  ["g7", "gw", 260, 910, "✕"],
  ["ods", "claim", 260, 980, "OD Signature Facilitator", "needs claim"],
  ["odrel", "claim", 260, 1060, "OD Releasing", "needs claim"],
  ["g8", "gw", 260, 1130, "✕"],
  ["end", "end", 260, 1205, "End"],
  ["a1", "conn", 357, 550, "A"],
  ["a2", "conn", 357, 690, "A"],
  ["a3", "conn", 357, 910, "A"],
  ["a4", "conn", 357, 1130, "A"],
  ["ain", "conn", 130, 240, "A"],
  ["gs", "gw", 730, 310, "✕"],
  ["sec", "se", 730, 390, "S&E Checker"],
  ["ses", "se", 730, 560, "S&E Supervisor"],
  ["g4", "gw", 730, 630, "✕"],
  ["end2", "end", 730, 710, "Done"],
  ["c1", "conn", 812, 630, "C"],
  ["b1", "conn", 640, 630, "B"],
  ["bin", "conn", 600, 240, "B"],
  ["cin", "conn", 600, 390, "C"],
];

// [id, from, to, path, kind, label, labelX, labelY]
const EDGES = [
  ["deck_g1", "deck", "g1", "M495,59 V86", "main", "Needs S&E?", 506, 74],
  ["g1_par", "g1", "par", "M495,114 V156", "main", "Yes", 507, 138],
  ["g1_qe", "g1", "qe", "M481,100 H260 V217", "main", "No", 372, 93],
  ["par_qe", "par", "qe", "M481,170 H260 V217", "main"],
  ["par_se", "par", "se", "M509,170 H730 V217", "se"],
  ["qe_gq", "qe", "gq", "M260,263 V296", "main"],
  ["gq_chk", "gq", "chk", "M260,324 V367", "main", "Via checker", 272, 346],
  [
    "chk_qe",
    "chk",
    "qe",
    "M350,390 H395 V240 H352",
    "main",
    "return",
    403,
    318,
  ],
  [
    "gq_sup",
    "gq",
    "sup",
    "M246,310 H120 V480 H168",
    "main",
    "Direct",
    132,
    440,
  ],
  ["sup_g2", "sup", "g2", "M260,503 V536", "main"],
  ["g2_qa", "g2", "qa", "M260,564 V597", "main", "Approved", 272, 582],
  ["qa_g6", "qa", "g6", "M260,643 V676", "main"],
  ["g6_lrd", "g6", "lrd", "M260,704 V737", "main", "Approved", 272, 722],
  ["lrd_odr", "lrd", "odr", "M260,783 V817", "main"],
  ["odr_g7", "odr", "g7", "M260,863 V896", "main"],
  ["g7_ods", "g7", "ods", "M260,924 V957", "main", "Accepted", 272, 942],
  ["ods_odrel", "ods", "odrel", "M260,1003 V1037", "main"],
  ["odrel_g8", "odrel", "g8", "M260,1083 V1116", "main"],
  ["g8_end", "g8", "end", "M260,1144 V1182", "main", "Released", 272, 1163],
  ["g2_a1", "g2", "a1", "M274,550 H344", "ret", "Return", 309, 541],
  ["g6_a2", "g6", "a2", "M274,690 H344", "ret", "Return", 309, 681],
  ["g7_a3", "g7", "a3", "M274,910 H344", "ret", "Return", 309, 901],
  ["g8_a4", "g8", "a4", "M274,1130 H344", "ret", "Return", 309, 1121],
  ["ain_qe", "ain", "qe", "M143,240 H168", "ret"],
  ["se_gs", "se", "gs", "M730,263 V296", "se"],
  ["gs_sec", "gs", "sec", "M730,324 V367", "se", "Via checker", 742, 346],
  ["gs_ses", "gs", "ses", "M716,310 H570 V560 H638", "se", "Direct", 582, 440],
  ["sec_se", "sec", "se", "M820,390 H865 V240 H822", "se", "return", 873, 318],
  ["ses_g4", "ses", "g4", "M730,583 V616", "se"],
  ["g4_end2", "g4", "end2", "M730,644 V687", "se", "Approved", 742, 668],
  [
    "end2_qe",
    "end2",
    "qe",
    "M710,710 H460 V255 H352",
    "se",
    "Back to Evaluator",
    468,
    700,
  ],
  ["g4_c1", "g4", "c1", "M744,630 H799", "ret", "Return", 771, 621],
  ["g4_b1", "g4", "b1", "M716,630 H653", "ret", "Return", 684, 621],
  ["bin_se", "bin", "se", "M613,240 H638", "ret"],
  ["cin_sec", "cin", "sec", "M613,390 H638", "ret"],
];

const NODE = Object.fromEntries(NODES.map((n) => [n[0], n]));
const EDGE = Object.fromEntries(EDGES.map((e) => [e[0], e]));

// Routes the certificates travel (edit these to change the animation)
const MAIN_ROUTE = [
  "deck_g1",
  "g1_par",
  "par_qe",
  "qe_gq",
  "gq_chk",
  "chk_qe",
  "qe_gq",
  "gq_sup",
  "sup_g2",
  "g2_qa",
  "qa_g6",
  "g6_lrd",
  "lrd_odr",
  "odr_g7",
  "g7_ods",
  "ods_odrel",
  "odrel_g8",
  "g8_end",
];
const SE_ROUTE = [
  "par_se",
  "se_gs",
  "gs_sec",
  "sec_se",
  "se_gs",
  "gs_ses",
  "ses_g4",
  "g4_end2",
  "end2_qe",
];
const RETURN_ROUTE = ["sup_g2", "g2_a1", "ain_qe"];

const STAMPS = { end: "RELEASED", end2: "S&E APPROVED" };
const CONFETTI = ["#f5b301", "#22c55e", "#d4d4d8", "#ec4899", "#a855f7"];
const SPEEDS = [0.6, 1, 1.8];

/* ── A certificate that travels along a route ── */
function Certificate({
  route,
  kind,
  delay = 0,
  pathRefs,
  playingRef,
  speedRef,
  onStart,
  onArrive,
  onDone,
  follow,
  holdBefore,
  releaseRef,
}) {
  const ref = useRef(null);
  const trailRef = useRef(null);

  useEffect(() => {
    let frameId;
    let last = performance.now();
    let step = 0;
    let dist = 0;
    let rest = delay;
    let started = false;
    const history = [];

    const frame = (now) => {
      const dt = Math.min(now - last, 50) / 1000;
      last = now;
      if (playingRef.current) {
        const speed = speedRef.current;
        if (rest > 0) {
          rest -= dt * speed;
        } else if (route[step] === holdBefore && !releaseRef.current) {
          // Parked here until the other track is finished
        } else {
          if (!started) {
            started = true;
            onStart?.(EDGE[route[0]][1]);
          }
          const path = pathRefs.current[route[step]];
          const length = path.getTotalLength();
          dist += dt * 150 * speed;
          const p = path.getPointAtLength(Math.min(dist, length));
          ref.current.setAttribute("transform", `translate(${p.x},${p.y})`);
          ref.current.style.opacity = 1;

          // Sparkles left behind
          history.unshift(p);
          history.length = Math.min(history.length, 30);
          [...trailRef.current.children].forEach((dot, i) => {
            const q = history[(i + 1) * 4] ?? p;
            dot.setAttribute("cx", q.x);
            dot.setAttribute("cy", q.y);
          });
          follow?.(ref.current);

          if (dist >= length) {
            trailRef.current
              .querySelectorAll("circle")
              .forEach((dot) => dot.setAttribute("cx", -60));
            onArrive?.(route[step]);
            step += 1;
            dist = 0;
            rest = 0.3;
            history.length = 0;
            if (step === route.length) {
              ref.current.style.opacity = 0;
              onDone?.();
              return;
            }
          }
        }
      }
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(frameId);
    // Runs once per certificate; a new run uses a new key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <g ref={trailRef} className={`trail ${kind}`}>
        {[5, 4, 3, 2].map((r, i) => (
          <circle key={r} r={r} cx="-60" cy="-60" opacity={0.55 - i * 0.12} />
        ))}
      </g>
      <g ref={ref} className={`token ${kind}`} style={{ opacity: 0 }}>
        <g className="cert">
          <g transform="scale(1.15)">
            <path className="paper" d="M-14,-18 H6 L14,-10 V18 H-14 Z" />
            <path className="fold" d="M6,-18 V-10 H14 Z" />
            <rect x="-8" y="-11" width="12" height="3" rx="1" fill="#52525b" />
            <path className="lines" d="M-8,-4 H9 M-8,0 H9 M-8,4 H2" />
            <path
              className="ribbon"
              d="M4,12 L1,23 L6,20 L8,24 L9,13 Z M10,13 L12,24 L14,20 L18,22 L14,11 Z"
            />
            <circle className="seal" cx="9" cy="10" r="6.5" />
            <path
              className="mark"
              d={
                kind === "ret"
                  ? "M12,12 C12,8 9,8 6,8 M8,5.5 L5.5,8 L8,10.5"
                  : "M6,10 L8.3,12.3 L12.3,7.8"
              }
            />
          </g>
        </g>
      </g>
    </>
  );
}

/* ── One step / gateway / connector ── */
function Node({ node, index, active, highlighted, onHover }) {
  const [id, type, x, y, label, sub] = node;
  const classes = ["node", `t-${type}`, active && "active", highlighted && "hl"]
    .filter(Boolean)
    .join(" ");

  return (
    <g
      className={classes}
      style={{ "--i": index }}
      tabIndex={0}
      onMouseEnter={() => onHover(id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(id)}
      onBlur={() => onHover(null)}
      onClick={() => onHover(id)}
    >
      <g className="pop">
        {type === "gw" ? (
          <polygon
            points={`${x},${y - 15} ${x + 15},${y} ${x},${y + 15} ${x - 15},${y}`}
          />
        ) : type === "conn" || type === "end" ? (
          <circle cx={x} cy={y} r={type === "end" ? 20 : 13} />
        ) : (
          <rect x={x - 90} y={y - 23} width="180" height="46" rx="12" />
        )}
        <text x={x} y={sub ? y - 7 : y}>
          {label}
        </text>
        {sub && (
          <text x={x} y={y + 9} className="small">
            {sub}
          </text>
        )}
      </g>
    </g>
  );
}

/* ── Ring, confetti and stamp when a certificate reaches an End ── */
function Celebration({ nodeId }) {
  const [, , x, y] = NODE[nodeId];
  return (
    <g className="celebrate">
      <circle className="burst" cx={x} cy={y} r="20" />
      {Array.from({ length: 22 }, (_, i) => {
        const angle = (i / 22) * Math.PI * 2;
        const reach = 45 + (i % 3) * 18;
        return (
          <rect
            key={i}
            className="confetti"
            x={x - 3}
            y={y - 3}
            width="6"
            height="9"
            rx="1.5"
            fill={CONFETTI[i % CONFETTI.length]}
            style={{
              "--dx": `${Math.cos(angle) * reach}px`,
              "--dy": `${Math.sin(angle) * reach}px`,
            }}
          />
        );
      })}
      <g transform={`translate(${x + 100},${y - 8})`}>
        <g className="stamp">
          <rect x="-66" y="-17" width="132" height="34" rx="6" />
          <text>{STAMPS[nodeId]}</text>
        </g>
      </g>
    </g>
  );
}

export default function ProcessFlowChart({ darkMode }) {
  const [playing, setPlaying] = useState(
    () => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const [speedIndex, setSpeedIndex] = useState(1);
  const [fit, setFit] = useState(false);
  const [following, setFollowing] = useState(true);
  const [run, setRun] = useState(0);
  const [waiting, setWaiting] = useState(false); // main track waiting for S&E
  const [demo, setDemo] = useState(0); // 0 = no return replay running
  const [active, setActive] = useState({});
  const [visited, setVisited] = useState({});
  const [celebrating, setCelebrating] = useState({});
  const [hover, setHover] = useState(null);
  const [nowAt, setNowAt] = useState("Decker");
  const [hand, setHand] = useState(false); // false = arrow, true = move (palm)
  const [dragging, setDragging] = useState(false);

  const scrollRef = useRef(null);
  const svgRef = useRef(null);
  const pan = useRef({ x: 0, y: 0 });
  const lastPoint = useRef(null);
  const pathRefs = useRef({});
  const playingRef = useRef(playing);
  const speedRef = useRef(SPEEDS[speedIndex]);
  const followRef = useRef(true);
  const finished = useRef(0);
  const seDone = useRef(false);
  const seGuide = useRef(false); // true while the main certificate waits
  playingRef.current = playing;
  speedRef.current = SPEEDS[speedIndex];
  followRef.current = following && !fit;

  const flash = useCallback((id) => {
    setActive((a) => ({ ...a, [id]: true }));
    setTimeout(() => setActive((a) => ({ ...a, [id]: false })), 900);
  }, []);

  const arrive = useCallback(
    (edgeId) => {
      const to = EDGE[edgeId][2];
      flash(to);
      setVisited((v) => ({ ...v, [edgeId]: true }));
      if (STAMPS[to]) {
        setCelebrating((c) => ({ ...c, [to]: true }));
        setTimeout(() => setCelebrating((c) => ({ ...c, [to]: false })), 2200);
      }
    },
    [flash],
  );

  const arriveMain = (edgeId) => {
    arrive(edgeId);
    if (edgeId === "par_qe" && !seDone.current) {
      seGuide.current = true;
      setWaiting(true);
    }
    const [, type, , , label, sub] = NODE[EDGE[edgeId][2]];
    if (type === "gw" || type === "conn") return;
    setNowAt(type === "end" ? "Released" : sub ? `${label} (${sub})` : label);
  };

  const startMain = (nodeId) => {
    setVisited({});
    setNowAt("Decker");
    flash(nodeId);
  };

  // Start over once both tracks have finished
  const done = () => {
    finished.current += 1;
    if (finished.current === 2) {
      finished.current = 0;
      seDone.current = false;
      setRun((r) => r + 1);
    }
  };

  const finishSE = () => {
    seDone.current = true;
    seGuide.current = false;
    setWaiting(false);
    done();
  };

  // Keep the main certificate in the middle of the screen
  const follow = useCallback((element) => {
    const box = scrollRef.current;
    if (!box || !followRef.current) return;
    const offset =
      element.getBoundingClientRect().top -
      box.getBoundingClientRect().top -
      box.clientHeight / 2;
    if (Math.abs(offset) > 20) box.scrollTop += offset * 0.08;
  }, []);

  const followSe = useCallback(
    (element) => seGuide.current && follow(element),
    [follow],
  );

  const movePan = (x, y) => {
    pan.current = { x, y };
    svgRef.current.style.transform = `translate(${x}px, ${y}px)`;
  };

  const startDrag = (e) => {
    if (!hand || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPoint.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
    setFollowing(false);
  };

  const drag = (e) => {
    if (!lastPoint.current) return;
    const dx = e.clientX - lastPoint.current.x;
    const dy = e.clientY - lastPoint.current.y;
    lastPoint.current = { x: e.clientX, y: e.clientY };

    const box = scrollRef.current;
    let { x, y } = pan.current;
    let rest = dy;
    // Undo any earlier vertical offset before scrolling
    if (y * rest < 0) {
      const used = Math.abs(rest) < Math.abs(y) ? rest : -y;
      y += used;
      rest -= used;
    }
    const before = box.scrollTop;
    box.scrollTop -= rest;
    // Whatever the scrollbar could not cover moves the chart itself
    movePan(x + dx, y + rest - (before - box.scrollTop));
  };

  const endDrag = () => {
    lastPoint.current = null;
    setDragging(false);
  };

  const connected = EDGES.filter((e) => e[1] === hover || e[2] === hover);
  const hlEdges = new Set(connected.map((e) => e[0]));
  const hlNodes = new Set([hover, ...connected.flatMap((e) => [e[1], e[2]])]);

  const common = { pathRefs, playingRef, speedRef };

  return (
    <div
      ref={scrollRef}
      className={`pf ${darkMode ? "dark" : ""} ${playing ? "" : "paused"}`}
      // Scrolling by hand stops the auto-follow
      onWheel={() => setFollowing(false)}
      onTouchMove={() => setFollowing(false)}
    >
      <style>{CSS}</style>

      <div className="toolbar">
        <div className="now">
          📍 <span key={nowAt}>{nowAt}</span>
          {waiting && " · waiting for S&E"}
        </div>
        <div className="controls">
          <button
            aria-pressed={!hand}
            title="Arrow: hover or click a step"
            onClick={() => setHand(false)}
          >
            ➤ Arrow
          </button>
          <button
            aria-pressed={hand}
            title="Palm: drag to move the chart"
            onClick={() => {
              setHand(true);
              setHover(null);
            }}
          >
            ✋ Move
          </button>
          <button
            aria-pressed={following && !fit}
            disabled={fit}
            onClick={() => {
              movePan(0, 0);
              setFollowing((f) => !f);
            }}
          >
            Follow
          </button>
          <button
            aria-pressed={fit}
            onClick={() => {
              movePan(0, 0);
              setFit((f) => !f);
            }}
          >
            {fit ? "Zoom in" : "Fit to screen"}
          </button>
          <button onClick={() => setPlaying((p) => !p)}>
            {playing ? "⏸ Pause" : "▶ Play"}
          </button>
          <button onClick={() => setSpeedIndex((i) => (i + 1) % SPEEDS.length)}>
            Speed {SPEEDS[speedIndex]}x
          </button>
          <button
            disabled={demo !== 0}
            onClick={() => {
              setPlaying(true);
              flash("sup");
              setDemo(Date.now());
            }}
          >
            ↩ Replay a return
          </button>
        </div>
      </div>

      <div className="legend">
        <span>
          <i className="main" />
          Main track
        </span>
        <span>
          <i className="se" />
          S&amp;E track
        </span>
        <span>
          <i className="claim" />
          Needs claim
        </span>
        <span>
          <i className="gate" />
          Decision (✕) or parallel (+)
        </span>
        <span>
          <i className="ret" />
          Return (same letter, same point)
        </span>
      </div>

      <div
        className={`stage ${hand ? "hand" : ""} ${dragging ? "dragging" : ""}`}
        onPointerDown={startDrag}
        onPointerMove={drag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <svg
          ref={svgRef}
          viewBox="0 0 1000 1250"
          className={`${fit ? "fit" : ""} ${hover ? "focus" : ""}`}
          role="img"
          aria-label="Task process flow with a main track and an S&E track"
        >
          <defs>
            <marker
              id="pf-arr"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0,1 L9,5 L0,9 z" className="head" />
            </marker>
            <marker
              id="pf-arr-ret"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0,1 L9,5 L0,9 z" className="head ret" />
            </marker>
          </defs>

          {EDGES.map(([id, , , d, kind, label, lx, ly]) => {
            const state = `${kind} ${hlEdges.has(id) ? "hl" : ""}`;
            return (
              <g key={id}>
                <path
                  ref={(el) => (pathRefs.current[id] = el)}
                  d={d}
                  pathLength="1"
                  className={`edge ${state}`}
                  markerEnd={`url(#pf-arr${kind === "ret" ? "-ret" : ""})`}
                />
                <path d={d} className={`flow ${state}`} />
                {visited[id] && (
                  <path d={d} pathLength="1" className={`trace ${state}`} />
                )}
                {label && (
                  <text
                    x={lx}
                    y={ly}
                    className={`lbl ${state}`}
                    textAnchor={kind === "ret" ? "middle" : "start"}
                  >
                    {label}
                  </text>
                )}
              </g>
            );
          })}
          <text x="72" y="150" className="lane main">
            MAIN TRACK
          </text>
          <text x="850" y="150" className="lane se">
            S&amp;E TRACK
          </text>

          {NODES.map((node, i) => (
            <Node
              key={node[0]}
              node={node}
              index={i}
              active={active[node[0]]}
              highlighted={hlNodes.has(node[0])}
              onHover={setHover}
            />
          ))}

          <Certificate
            key={`main-${run}`}
            {...common}
            route={MAIN_ROUTE}
            kind="main"
            delay={run ? 1.8 : 0.9}
            onStart={startMain}
            onArrive={arriveMain}
            onDone={done}
            follow={follow}
            holdBefore="qe_gq"
            releaseRef={seDone}
          />
          <Certificate
            key={`se-${run}`}
            {...common}
            route={SE_ROUTE}
            kind="se"
            delay={run ? 3.7 : 2.8}
            onArrive={arrive}
            onDone={finishSE}
            follow={followSe}
          />
          {demo !== 0 && (
            <Certificate
              key={demo}
              {...common}
              route={RETURN_ROUTE}
              kind="ret"
              onArrive={(edgeId) => flash(EDGE[edgeId][2])}
              onDone={() => setDemo(0)}
            />
          )}

          {waiting && (
            <g transform="translate(430,208)">
              <g className="waiting">
                <rect x="-70" y="-12" width="140" height="24" rx="12" />
                <text>⏳ Waiting for S&amp;E</text>
              </g>
            </g>
          )}

          {Object.keys(STAMPS).map(
            (id) => celebrating[id] && <Celebration key={id} nodeId={id} />,
          )}
        </svg>
      </div>
      <p className="hint">Hover or tap a step to trace its connections.</p>
    </div>
  );
}

const CSS = `
.pf {
  --bg:#f4f4f5; --panel:#fff; --fg:#18181b; --muted:#71717a; --line:#c4c4c8;
  --main:#52525b; --main-soft:#e4e4e7; --on-main:#fff; --se:#d97706; --se-soft:#fff4dc;
  --claim:#71717a; --claim-soft:#fafafa; --gate:#b45309; --gate-soft:#fde9b8;
  --ret:#e11d48; --ret-soft:#ffe4ea; --end:#15803d; --end-soft:#dcfce7; --start:#52525b;
  flex:1; min-height:0; overflow:auto; background:var(--bg); color:var(--fg); padding:0 16px 12px;
}
.pf.dark {
  --bg:#161616; --panel:#1e1e1e; --fg:#ededed; --muted:#9a9a9a; --line:#4a4a4a;
  --main:#d4d4d8; --main-soft:#2e2e31; --on-main:#18181b; --se:#fbbf24; --se-soft:#33260a;
  --claim:#a1a1aa; --claim-soft:#232326; --gate:#fbbf24; --gate-soft:#3a2c0b;
  --ret:#fb7185; --ret-soft:#3b1420; --end:#4ade80; --end-soft:#0f2e1d; --start:#d4d4d8;
}
.pf .toolbar { position:sticky; top:0; z-index:2; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; padding:10px 0; background:var(--bg); }
.pf .now { font-size:.85rem; font-weight:700; padding:6px 14px; border-radius:999px; background:var(--main-soft); color:var(--main); }
.pf .now span { display:inline-block; animation:pf-slide .35s ease-out; }
.pf .controls { display:flex; flex-wrap:wrap; gap:6px; }
.pf button { font-size:.75rem; font-weight:600; color:var(--fg); background:var(--panel); border:1px solid var(--line); border-radius:999px; padding:6px 12px; cursor:pointer; }
.pf button:hover:not(:disabled) { border-color:var(--main); }
.pf button:disabled { opacity:.45; cursor:default; }
.pf button[aria-pressed="true"] { background:var(--main); border-color:var(--main); color:var(--on-main); }
.pf .legend { display:flex; flex-wrap:wrap; gap:6px 16px; margin-bottom:10px; color:var(--muted); font-size:.75rem; }
.pf .legend span { display:inline-flex; align-items:center; gap:6px; }
.pf .legend i { width:11px; height:11px; border-radius:4px; border:1.5px solid; }
.pf i.main { border-color:var(--main); background:var(--main-soft); }
.pf i.se { border-color:var(--se); background:var(--se-soft); }
.pf i.claim { border:1.5px dashed var(--claim); background:var(--claim-soft); }
.pf i.gate { border-color:var(--gate); background:var(--gate-soft); transform:rotate(45deg) scale(.8); }
.pf i.ret { border-color:var(--ret); background:var(--ret-soft); border-radius:50%; }
.pf .stage { background:var(--panel); border:1px solid var(--line); border-radius:16px; overflow:hidden; }
.pf .stage.hand { cursor:grab; touch-action:none; user-select:none; }
.pf .stage.dragging { cursor:grabbing; }
.pf .stage.hand svg * { pointer-events:none; }
.pf svg { display:block; width:100%; min-width:760px; height:auto; }
.pf svg.fit { width:auto; min-width:0; max-width:100%; height:calc(92vh - 170px); margin:0 auto; }
.pf .hint { color:var(--muted); font-size:.75rem; margin:8px 2px 0; }

.pf .head { fill:var(--line); } .pf .head.ret { fill:var(--ret); }
.pf .edge { fill:none; stroke:var(--line); stroke-width:1.6; stroke-dasharray:1; animation:pf-draw .8s ease-out backwards; }
.pf .edge.ret { stroke:var(--ret); opacity:.75; }
.pf .flow { fill:none; stroke:var(--main); stroke-width:1.6; stroke-dasharray:3 9; stroke-linecap:round; opacity:.7; animation:pf-dash 1.1s linear infinite; }
.pf .flow.se { stroke:var(--se); } .pf .flow.ret { stroke:var(--ret); }
.pf .trace { fill:none; stroke:var(--main); stroke-width:3.5; stroke-linecap:round; stroke-dasharray:1; opacity:.8; animation:pf-draw .35s ease-out; filter:drop-shadow(0 0 4px var(--main)); }
.pf .trace.se { stroke:var(--se); filter:drop-shadow(0 0 4px var(--se)); }
.pf .lbl { font-size:10.5px; font-weight:500; fill:var(--muted); paint-order:stroke; stroke:var(--panel); stroke-width:4px; stroke-linejoin:round; }
.pf .lbl.ret { fill:var(--ret); }
.pf .lane { font-size:11px; font-weight:700; letter-spacing:.08em; }
.pf .lane.main { fill:var(--main); } .pf .lane.se { fill:var(--se); }

.pf .node { outline:none; transition:opacity .2s; transform-box:fill-box; transform-origin:center; }
.pf .node .pop { animation:pf-pop .55s cubic-bezier(.2,.8,.2,1) backwards; animation-delay:calc(var(--i) * 28ms); transform-box:fill-box; transform-origin:center; }
.pf .node text { font-size:12px; font-weight:600; text-anchor:middle; dominant-baseline:central; pointer-events:none; }
.pf .node text.small { font-size:9.5px; opacity:.8; }
.pf .t-task rect { fill:var(--main-soft); stroke:var(--main); stroke-width:1.5; } .pf .t-task text { fill:var(--main); }
.pf .t-start rect { fill:var(--start); } .pf .t-start text { fill:var(--on-main); }
.pf .t-se rect { fill:var(--se-soft); stroke:var(--se); stroke-width:1.5; } .pf .t-se text { fill:var(--se); }
.pf .t-claim rect { fill:var(--claim-soft); stroke:var(--claim); stroke-width:1.5; stroke-dasharray:5 4; } .pf .t-claim text { fill:var(--fg); }
.pf .t-gw polygon { fill:var(--gate-soft); stroke:var(--gate); stroke-width:1.8; } .pf .t-gw text { fill:var(--gate); font-size:13px; }
.pf .t-conn circle { fill:var(--ret-soft); stroke:var(--ret); stroke-width:1.5; } .pf .t-conn text { fill:var(--ret); font-size:11px; }
.pf .t-end circle { fill:var(--end-soft); stroke:var(--end); stroke-width:2; } .pf .t-end text { fill:var(--end); font-size:10.5px; }
.pf .node.active { animation:pf-pulse .7s ease-out; }
.pf .node.active rect, .pf .node.active polygon, .pf .node.active circle { stroke-width:3; filter:drop-shadow(0 0 9px var(--main)); }

.pf svg.focus .edge:not(.hl), .pf svg.focus .flow:not(.hl), .pf svg.focus .trace:not(.hl), .pf svg.focus .lbl:not(.hl) { opacity:.1; }
.pf svg.focus .node:not(.hl) { opacity:.3; }
.pf svg.focus .edge.hl { stroke-width:2.6; opacity:1; }

.pf .token, .pf .trail { pointer-events:none; --ink:#c28f0c; --seal:#f5b301; }
.pf .se.token, .pf .se.trail { --ink:#c2650a; --seal:#ea7a0c; }
.pf .ret.token, .pf .ret.trail { --ink:#e11d48; --seal:#e11d48; }
.pf .token { filter:drop-shadow(0 0 7px var(--seal)); }
.pf .trail circle { fill:var(--seal); }
.pf .cert { animation:pf-float 1.2s ease-in-out infinite; }
.pf .paper { fill:#fffdf4; stroke:var(--ink); stroke-width:1.6; stroke-linejoin:round; }
.pf .fold { fill:#fde9a8; stroke:var(--ink); stroke-width:1.2; stroke-linejoin:round; }
.pf .lines { fill:none; stroke:#94a3b8; stroke-width:1.3; stroke-linecap:round; }
.pf .ribbon { fill:var(--ink); }
.pf .seal { fill:var(--seal); stroke:#fff; stroke-width:1.2; }
.pf .mark { fill:none; stroke:#fff; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }

.pf .waiting { pointer-events:none; animation:pf-blink 1.4s ease-in-out infinite; }
.pf .waiting rect { fill:var(--se-soft); stroke:var(--se); stroke-width:1.5; }
.pf .waiting text { fill:var(--se); font-size:11px; font-weight:700; text-anchor:middle; dominant-baseline:central; }
.pf.paused .waiting { animation-play-state:paused; }
@keyframes pf-blink { 50% { opacity:.45; } }
.pf .celebrate { pointer-events:none; }
.pf .burst { fill:none; stroke:#f5b301; stroke-width:3; transform-box:fill-box; transform-origin:center; animation:pf-burst .9s ease-out forwards; }
.pf .confetti { animation:pf-confetti 1.3s cubic-bezier(.2,.7,.3,1) forwards; }
.pf .stamp { transform-box:fill-box; transform-origin:center; animation:pf-stamp 2.2s ease-out forwards; }
.pf .stamp rect { fill:var(--end-soft); stroke:var(--end); stroke-width:2.5; }
.pf .stamp text { fill:var(--end); font-size:13px; font-weight:800; letter-spacing:.08em; text-anchor:middle; dominant-baseline:central; }

.pf.paused .flow, .pf.paused .cert { animation-play-state:paused; }
@keyframes pf-dash { to { stroke-dashoffset:-12; } }
@keyframes pf-draw { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } }
@keyframes pf-pop { from { opacity:0; transform:scale(.7); } }
@keyframes pf-pulse { 35% { transform:scale(1.09); } }
@keyframes pf-float { 0%,100% { transform:rotate(-6deg) translateY(0); } 50% { transform:rotate(6deg) translateY(-3px); } }
@keyframes pf-burst { to { transform:scale(3); opacity:0; } }
@keyframes pf-confetti { to { transform:translate(var(--dx), var(--dy)) rotate(260deg); opacity:0; } }
@keyframes pf-stamp { 0% { opacity:0; transform:scale(2.4) rotate(-12deg); } 15% { opacity:1; transform:scale(1) rotate(-12deg); } 80% { opacity:1; transform:scale(1) rotate(-12deg); } 100% { opacity:0; transform:scale(1) rotate(-12deg); } }
@keyframes pf-slide { from { opacity:0; transform:translateY(8px); } }
`;
