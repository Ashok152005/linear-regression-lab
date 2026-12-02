import { useMemo, useRef, useState } from "react";

/* Chart geometry: x = hours studied (0-10), y = marks (0-100) */
const W = 640, H = 340, M = { l: 44, r: 16, t: 14, b: 38 };
const XMAX = 10, YMAX = 100;
const sx = (x) => M.l + (x / XMAX) * (W - M.l - M.r);
const sy = (y) => H - M.b - (y / YMAX) * (H - M.t - M.b);

const SAMPLE = [[1,35],[2,42],[2.5,50],[3,48],[4,58],[4.5,62],[5.5,66],[6,75],[7,78],[8,86],[9,90]];

/* Least squares: slope, intercept, R² and RMSE */
function fit(pts) {
  const n = pts.length;
  if (n < 2) return null;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0, sxx = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
  if (sxx === 0) return null;
  const m = sxy / sxx, b = my - m * mx;
  let ssr = 0, sst = 0;
  for (const [x, y] of pts) { ssr += (y - (m * x + b)) ** 2; sst += (y - my) ** 2; }
  return { m, b, r2: sst === 0 ? 1 : 1 - ssr / sst, rmse: Math.sqrt(ssr / n) };
}

export default function LinearRegressionLab({ onBack }) {
  const [pts, setPts] = useState(SAMPLE);
  const [hours, setHours] = useState(6);
  const [showErr, setShowErr] = useState(true);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef(null);
  const f = useMemo(() => fit(pts), [pts]);
  const pred = f ? f.m * hours + f.b : null;
  const v = (n, d = 2) => (f ? n.toFixed(d) : "-");

  const addPoint = (e) => {
    const r = svgRef.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const x = ((px - M.l) / (W - M.l - M.r)) * XMAX;
    const y = ((H - M.b - py) / (H - M.t - M.b)) * YMAX;
    if (x < 0 || x > XMAX || y < 0 || y > YMAX) return;
    setPts([...pts, [Math.round(x * 10) / 10, Math.round(y)]]);
  };

  const code = `import numpy as np
from sklearn.linear_model import LinearRegression

X = np.array([${pts.map((p) => p[0]).join(", ")}]).reshape(-1, 1)
y = np.array([${pts.map((p) => p[1]).join(", ")}])

model = LinearRegression().fit(X, y)
print("slope:", model.coef_[0])
print("intercept:", model.intercept_)
print("R2:", model.score(X, y))
print("prediction for ${hours} hours:", model.predict([[${hours}]])[0])`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { /* clipboard blocked: ignore */ }
  };

  return (
    <div className="lr">
      <style>{CSS}</style>
      <main className="lr-page">
        <a className="lr-back" href="/" onClick={onBack ? (e) => { e.preventDefault(); onBack(); } : undefined}>‹ All topics</a>

        <h1>Linear Regression <span className="lr-mark">Lab</span></h1>
        <p className="lr-sub">
          Predict exam marks from hours studied. Click the chart to add your own points and watch the
          best-fit line move.
        </p>

        <div className="lr-box">
          marks = slope × hours + intercept<br />
          {f ? <b>marks = {v(f.m)} × hours {f.b < 0 ? "−" : "+"} {Math.abs(f.b).toFixed(2)}</b> : "add two points to fit a line"}
        </div>

        <h2><span className="lr-h">Try it</span></h2>
        <div className="lr-chart">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="lr-svg" onClick={addPoint} role="img"
               aria-label="Scatter plot of hours studied against marks with a best-fit line">
            <defs><clipPath id="lr-clip"><rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} /></clipPath></defs>
            {[0, 20, 40, 60, 80, 100].map((t) => (
              <g key={t}>
                <line x1={M.l} x2={W - M.r} y1={sy(t)} y2={sy(t)} className="lr-grid" />
                <text x={M.l - 8} y={sy(t) + 3} textAnchor="end">{t}</text>
              </g>
            ))}
            {[0, 2, 4, 6, 8, 10].map((t) => <text key={t} x={sx(t)} y={H - M.b + 16} textAnchor="middle">{t}</text>)}
            <line x1={M.l} x2={M.l} y1={M.t} y2={H - M.b} className="lr-axis" />
            <line x1={M.l} x2={W - M.r} y1={H - M.b} y2={H - M.b} className="lr-axis" />
            <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle">Hours studied</text>
            <text transform="rotate(-90)" x={-(H - M.b + M.t) / 2} y={12} textAnchor="middle">Marks</text>

            {f && showErr && pts.map(([x, y], i) => (
              <line key={i} x1={sx(x)} x2={sx(x)} y1={sy(y)} y2={sy(f.m * x + f.b)} className="lr-err" clipPath="url(#lr-clip)" />
            ))}
            {f && <line x1={sx(0)} y1={sy(f.b)} x2={sx(XMAX)} y2={sy(f.m * XMAX + f.b)} className="lr-fit" clipPath="url(#lr-clip)" />}
            {f && pred >= 0 && pred <= YMAX && (
              <g>
                <line x1={sx(hours)} x2={sx(hours)} y1={H - M.b} y2={sy(pred)} className="lr-pred-line" />
                <circle cx={sx(hours)} cy={sy(pred)} r="6" className="lr-pred" />
              </g>
            )}
            {pts.map(([x, y], i) => (
              <circle key={i} cx={sx(x)} cy={sy(y)} r="5" className="lr-pt"
                      onClick={(e) => { e.stopPropagation(); setPts(pts.filter((_, j) => j !== i)); }}>
                <title>{x} hours, {y} marks (click to remove)</title>
              </circle>
            ))}
          </svg>
        </div>
        <p className="lr-hint">Click empty space to add a point. Click a point to remove it.</p>

        <div className="lr-row">
          <button onClick={() => setPts(SAMPLE)}>Reset sample</button>
          <button onClick={() => setPts([])}>Clear all</button>
          <label><input type="checkbox" checked={showErr} onChange={(e) => setShowErr(e.target.checked)} /> Show errors</label>
        </div>

        <div className="lr-stats">
          <div><span>Slope</span><b>{v(f?.m)}</b></div>
          <div><span>Intercept</span><b>{v(f?.b)}</b></div>
          <div><span>R²</span><b>{v(f?.r2)}</b></div>
          <div><span>RMSE</span><b>{v(f?.rmse)}</b></div>
        </div>

        <h2><span className="lr-h">Predict</span></h2>
        <div className="lr-pred-row">
          <label htmlFor="lr-hours">Hours studied: <b>{hours}</b></label>
          <input id="lr-hours" type="range" min="0" max="10" step="0.5" value={hours} onChange={(e) => setHours(+e.target.value)} />
        </div>
        <p className="lr-result">
          {f ? <>Predicted marks: <b>{pred.toFixed(1)}</b></> : "Add at least two points to predict."}
        </p>
        {f && (pred > 100 || pred < 0) && (
          <p className="lr-hint">Marks stay between 0 and 100, but a straight line keeps going. That is a limit of linear regression.</p>
        )}

        <h2><span className="lr-h">How it works</span></h2>
        <ol className="lr-steps">
          <li>Plot every student as a point (hours, marks).</li>
          <li>Find the average hours and the average marks.</li>
          <li>slope = Σ(x − x̄)(y − ȳ) ÷ Σ(x − x̄)²</li>
          <li>intercept = ȳ − slope × x̄</li>
          <li>Draw the line and score it with R², the share of variation in marks the line explains.</li>
        </ol>

        <h2><span className="lr-h">Reading the result</span></h2>
        <div className="lr-example">
          {f ? (
            <>Each extra hour of study adds about <b>{v(f.m, 1)} marks</b>. A student who studies 0 hours is
            predicted to score <b>{v(f.b, 1)}</b>. R² is {v(f.r2)}, so the line explains about{" "}
            <b>{Math.round(f.r2 * 100)}%</b> of the differences in marks. The typical miss (RMSE) is {v(f.rmse, 1)} marks.</>
          ) : "Add two points to see what the line says."}
        </div>

        <h2><span className="lr-h">Python code</span></h2>
        <div className="lr-code">
          <button onClick={copy}>{copied ? "Copied" : "Copy"}</button>
          <pre>{code}</pre>
        </div>

        <h2><span className="lr-h">Uses, advantages and limits</span></h2>
        <ul className="lr-list">
          <li><i style={{ background: "#101c4a" }} />Uses: predicting prices, sales, marks, temperatures and other numbers.</li>
          <li><i style={{ background: "#2f9e5b" }} />Advantages: simple, fast and easy to explain through its slope and intercept.</li>
          <li><i style={{ background: "#e0463a" }} />Limits: only fits straight lines, and a few extreme points can pull the line off course.</li>
        </ul>

        <div className="lr-box lr-short"><b>In short:</b> linear regression draws the straight line that sits closest to all the points.</div>

        <footer>Ashok Raja Pillai | 55019 | B.Sc. Data Science</footer>
      </main>
    </div>
  );
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Source+Serif+4:wght@400;600&family=Space+Mono:wght@400;700&display=swap');
.lr{min-height:100vh;background:#f8fafd;color:#101c4a;font-family:'Source Serif 4',Georgia,serif;padding:28px 16px 48px}
.lr *{box-sizing:border-box}
.lr-page{max-width:680px;margin:0 auto;padding:0 0 0 20px;border-left:2px solid #e0463a}
.lr a:focus-visible,.lr button:focus-visible,.lr input:focus-visible,.lr svg:focus-visible{outline:2px solid #e0463a;outline-offset:2px}
.lr-back{font:400 11px 'Space Mono',monospace;color:#101c4a;text-decoration:none}
.lr h1{font:700 34px/1.1 'Space Grotesk',sans-serif;margin:18px 0 10px}
.lr-mark{background:linear-gradient(transparent 35%,#ffe566 35%);padding:0 4px}
.lr-sub{color:#5b6b9a;font-size:14px;line-height:1.7;margin:0 0 18px}
.lr h2{margin:30px 0 12px;font-size:17px}
.lr-h{font:700 17px 'Space Grotesk',sans-serif;background:linear-gradient(transparent 62%,#ffe566 62%)}
.lr-box{border:1.5px solid #101c4a;background:#fff;box-shadow:3px 3px 0 #101c4a;padding:10px 12px;font:400 12px/1.7 'Space Mono',monospace}
.lr-chart{border:1.5px solid #101c4a;background:#fff}
.lr-svg{display:block;width:100%;height:auto;cursor:crosshair}
.lr-svg text{font:10px 'Space Mono',monospace;fill:#5b6b9a}
.lr-grid{stroke:#c9d2e8;stroke-dasharray:2 3}
.lr-axis{stroke:#101c4a;stroke-width:1.5}
.lr-fit{stroke:#e0463a;stroke-width:2.5}
.lr-err{stroke:#e0463a;stroke-width:1;stroke-dasharray:3 3;opacity:.6}
.lr-pt{fill:#101c4a;cursor:pointer}
.lr-pt:hover{fill:#e0463a}
.lr-pred{fill:#ffe566;stroke:#101c4a;stroke-width:1.5}
.lr-pred-line{stroke:#101c4a;stroke-dasharray:3 3}
.lr-hint{font-size:12px;color:#5b6b9a;margin:8px 0 0}
.lr-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:14px 0}
.lr-row button,.lr-code button{font:400 11px 'Space Mono',monospace;border:1.5px solid #101c4a;background:#fff;color:#101c4a;padding:6px 10px;cursor:pointer}
.lr-row button:hover{background:#ffe566}
.lr-row label{font:400 11px 'Space Mono',monospace;display:flex;gap:6px;align-items:center}
.lr-stats{display:grid;grid-template-columns:repeat(4,1fr);border-top:1.5px dotted #101c4a;border-bottom:1.5px dotted #101c4a}
.lr-stats div{padding:12px 4px}
.lr-stats span{display:block;font:400 10px 'Space Mono',monospace;color:#5b6b9a}
.lr-stats b{font:700 22px 'Space Grotesk',sans-serif}
.lr-pred-row{display:flex;flex-wrap:wrap;gap:14px;align-items:center;font:400 12px 'Space Mono',monospace}
.lr-pred-row input{flex:1;min-width:160px;accent-color:#e0463a}
.lr-result{font-size:16px;margin:10px 0 0}
.lr-result b{font:700 22px 'Space Grotesk',sans-serif;background:linear-gradient(transparent 55%,#ffe566 55%)}
.lr-steps{list-style:none;counter-reset:s;margin:0;padding:0}
.lr-steps li{counter-increment:s;display:flex;gap:10px;font-size:14px;line-height:1.7;padding:6px 0;border-bottom:1.5px dotted #c9d2e8}
.lr-steps li:before{content:counter(s) ".";font:700 11px 'Space Mono',monospace;color:#e0463a;padding-top:4px}
.lr-example{background:#fff0a0;border:1.5px solid #e6cf5a;padding:14px 16px;font-size:14px;line-height:1.75}
.lr-code{position:relative;background:#0e1a3d;border-radius:3px}
.lr-code pre{margin:0;padding:34px 14px 14px;overflow-x:auto;color:#dfe7ff;font:400 11px/1.7 'Space Mono',monospace}
.lr-code button{position:absolute;top:8px;right:8px;background:#0e1a3d;color:#dfe7ff;border-color:#5b6b9a;font-size:10px;padding:3px 8px}
.lr-list{list-style:none;margin:0;padding:0}
.lr-list li{display:flex;gap:10px;font-size:14px;line-height:1.7;padding:7px 0}
.lr-list i{flex:none;width:14px;height:14px;border-radius:50%;margin-top:5px}
.lr-short{margin-top:24px;font:400 13px/1.7 'Source Serif 4',serif}
.lr footer{margin-top:36px;padding-top:12px;border-top:1.5px dotted #101c4a;font:400 10px 'Space Mono',monospace;color:#5b6b9a}
@media (max-width:520px){.lr h1{font-size:28px}.lr-stats{grid-template-columns:repeat(2,1fr)}}
`;
