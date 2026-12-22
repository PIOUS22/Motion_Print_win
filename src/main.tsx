import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import * as pdfjs from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjs.GlobalWorkerOptions.workerSrc = worker;

import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./theme.css";
import { UpdateNotice } from "./update";

type Side = [number | null, number | null];
type Sheet = [Side, Side];

const NAV = ["Dashboard", "Normal Print", "Book Print", "Imposition", "Print Queue", "Print Monitor", "PDF Tools", "Printers", "Print History", "Settings"];

function Page({ doc, n }: { doc: pdfjs.PDFDocumentProxy; n: number | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (n === null) return;
    let task: pdfjs.RenderTask | undefined, stale = false;
    doc.getPage(n).then(p => {
      if (stale) return;
      const c = ref.current!;
      const viewport = p.getViewport({ scale: 600 / p.getViewport({ scale: 1 }).width });
      c.width = viewport.width; c.height = viewport.height;
      task = p.render({ canvasContext: c.getContext("2d")!, viewport });
      task.promise.catch(() => {});
    });
    return () => { stale = true; task?.cancel(); };
  }, [doc, n]);
  return <div className="paper" style={{ flex: 1, aspectRatio: "148/210" }}>{n === null ? "Blank" : <canvas key={n} ref={ref} />}</div>;
}

function App() {
  const [view, setView] = useState("Book Print");
  const [dark, setDark] = useState(false);
  const [file, setFile] = useState<{ doc: pdfjs.PDFDocumentProxy; name: string }>();
  const [range, setRange] = useState("1-");
  const [sig, setSig] = useState(4);
  const [rtl, setRtl] = useState(false);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [current, setCurrent] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  async function open(f?: File) {
    if (!f) return;
    try {
      const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
      file?.doc.destroy();
      setFile({ doc, name: f.name }); setPage(1); setRange("1-"); setError("");
    } catch (e) {
      setError((e as Error).name === "PasswordException" ? "This PDF is password-protected." : "Could not open this PDF.");
    }
  }

  useEffect(() => {
    let stale = false;
    setSheets([]); setCurrent(0); setError("");
    if (file) invoke<Sheet[]>("plan_booklet", { range, total: file.doc.numPages, sig, rtl })
      .then(s => { if (!stale) setSheets(s); }, e => { if (!stale) setError(String(e)); });
    return () => { stale = true; };
  }, [file, range, sig, rtl]);

  const sheet = sheets[current];
  const label = (s: Side) => s.map(p => p ?? "–").join(" | ");
  const pages = <label className="lbl">Pages<input className="in" value={range} onChange={e => setRange(e.target.value)} /></label>;

  return (
    <div className={dark ? "mp dark" : "mp"} style={{ display: "flex", height: "100%" }}>
      <nav aria-label="Main" style={{ width: 220, flex: "none", background: "var(--sf)", borderRight: "1px solid var(--ln)", padding: "14px 10px", display: "flex", flexDirection: "column", gap: 2, overflow: "auto" }}>
        <div style={{ padding: "4px 10px 16px" }}>
          <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: ".08em" }}>MOTION PRINT</div>
          <div style={{ width: 64, height: 4, marginTop: 6, background: "linear-gradient(90deg,#00a3e0 25%,#e5007e 0 50%,#ffd500 0 75%,#111418 0)" }} />
        </div>
        {NAV.map(v => <button key={v} className={v === view ? "btn on" : "btn"} style={{ justifyContent: "flex-start", borderColor: "transparent", flex: "none" }} onClick={() => setView(v)}>{v}</button>)}
      </nav>
      <main style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <UpdateNotice />
        <header className="row" style={{ justifyContent: "space-between", padding: "14px 20px", background: "var(--sf)", borderBottom: "1px solid var(--ln)" }}>
          <div><h1 style={{ margin: 0, fontSize: 20 }}>{view}</h1><div className="mu">{file ? `${file.name} · ${file.doc.numPages} pages` : "No PDF open"}</div></div>
          <div className="row">
            <button className="btn" onClick={() => setDark(!dark)}>{dark ? "Light" : "Dark"}</button>
            <label className="btn">Open PDF<input type="file" accept=".pdf" hidden onChange={e => open(e.target.files?.[0])} /></label>
            <button className="btn pri" disabled title="Printing is not built yet">Print</button>
          </div>
        </header>
        <div style={{ flex: 1, minHeight: 0, overflow: "auto", padding: 16 }}>
          {error && <p role="alert" className="chip bad">{error}</p>}
          {!["Book Print", "Normal Print"].includes(view) ? <section className="card">This screen is not built yet.</section>
          : !file ? <section className="card">Open a PDF to begin.</section>
          : view === "Normal Print" ? (
            <div style={{ display: "grid", gridTemplateColumns: "300px minmax(0,1fr)", gap: 16 }}>
              <section className="card">
                <h2 className="h">Preview</h2>
                <div className="row">
                  <button className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                  <span className="num">{page} / {file.doc.numPages}</span>
                  <button className="btn" disabled={page >= file.doc.numPages} onClick={() => setPage(page + 1)}>Next</button>
                </div>
              </section>
              <section className="card" style={{ alignItems: "center" }}><div style={{ display: "flex", width: "min(100%, 480px)" }}><Page doc={file.doc} n={page} /></div></section>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "260px minmax(0,1fr) 170px", gap: 16, height: "100%" }}>
              <section className="card" style={{ overflow: "auto" }}>
                <h2 className="h">Book layout</h2>
                {pages}
                <label className="lbl">Direction<select className="in" value={rtl ? 1 : 0} onChange={e => setRtl(e.target.value === "1")}><option value={0}>Left to right</option><option value={1}>Right to left</option></select></label>
                <label className="lbl">Signature<select className="in" value={sig} onChange={e => setSig(+e.target.value)}><option value={2}>8 pages</option><option value={4}>16 pages</option><option value={8}>32 pages</option><option value={0}>Whole book</option></select></label>
                <div className="g2">{["Inner margin", "Outer margin", "Top", "Bottom", "Gutter", "Creep"].map(m => <label key={m} className="lbl">{m} (mm)<input className="in" disabled placeholder="Soon" /></label>)}</div>
              </section>
              <section className="card" style={{ overflow: "auto" }}>
                {sheet && <>
                  <h2 className="h">Sheet {current + 1} of {sheets.length}</h2>
                  <div className="row" style={{ gap: 20 }}>
                    {sheet.map((s, i) => <div key={i} style={{ flex: 1, minWidth: 0 }}><strong>{i ? "Back" : "Front"}</strong><div style={{ display: "flex" }}>{s.map((n, j) => <Page key={j} doc={file.doc} n={n} />)}</div></div>)}
                  </div>
                  <div className="mu">Print on both sides, flip on the short edge, then fold at the centre.</div>
                </>}
              </section>
              <section className="card" style={{ overflow: "auto", padding: 10, gap: 8 }}>
                <h2 className="h">Sheet sequence</h2>
                {sheets.map((s, i) => <button key={i} className={i === current ? "btn on" : "btn"} style={{ height: "auto", padding: 10, flexDirection: "column", gap: 2, flex: "none" }} onClick={() => setCurrent(i)}><strong>Sheet {i + 1}</strong><span className="num">F {label(s[0])}</span><span className="num">B {label(s[1])}</span></button>)}
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
