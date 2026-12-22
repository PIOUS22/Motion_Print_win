import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import * as pdfjs from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
pdfjs.GlobalWorkerOptions.workerSrc = worker;

type Side = [number | null, number | null];
type Sheet = [Side, Side];

function App() {
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [range, setRange] = useState("1-");
  const [sig, setSig] = useState(0);
  const [rtl, setRtl] = useState(false);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!doc) return;
    let task: pdfjs.RenderTask | undefined, stale = false;
    doc.getPage(page).then(p => {
      if (stale) return;
      const viewport = p.getViewport({ scale: zoom });
      const c = canvas.current!;
      c.width = viewport.width; c.height = viewport.height;
      task = p.render({ canvasContext: c.getContext("2d")!, viewport });
      task.promise.catch(() => {});
    });
    return () => { stale = true; task?.cancel(); };
  }, [doc, page, zoom]);

  useEffect(() => setSheets([]), [doc, range, sig, rtl]);

  async function open(file?: File) {
    if (!file) return;
    try {
      const next = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      doc?.destroy();
      setDoc(next); setPage(1); setError("");
    } catch (e) {
      setError((e as Error).name === "PasswordException" ? "This PDF is password-protected." : "Could not open this PDF.");
    }
  }

  async function plan() {
    try {
      setSheets(await invoke<Sheet[]>("plan_booklet", { range, total: doc!.numPages, sig, rtl }));
      setError("");
    } catch (e) { setSheets([]); setError(String(e)); }
  }

  const side = (s: Side) => s.map(p => p ?? "blank").join(" | ");
  return (
    <main style={{ fontFamily: "Segoe UI, sans-serif", padding: 16 }}>
      <h2>MOTION PRINT</h2>
      <input type="file" accept=".pdf" onChange={e => open(e.target.files?.[0])} />
      <p role="alert" style={{ color: "crimson" }}>{error}</p>
      {doc && <>
        <p>
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button> Page {page} of {doc.numPages}{" "}
          <button disabled={page >= doc.numPages} onClick={() => setPage(page + 1)}>Next</button>{" "}
          <button onClick={() => setZoom(Math.max(0.25, zoom - 0.25))}>Zoom out</button>{" "}
          <button onClick={() => setZoom(Math.min(3, zoom + 0.25))}>Zoom in</button>
        </p>
        <div style={{ overflow: "auto", maxHeight: "60vh" }}><canvas ref={canvas} /></div>
        <h3>Booklet plan</h3>
        <label>Pages <input value={range} onChange={e => setRange(e.target.value)} /></label>{" "}
        <label>Sheets per signature (0 = one) <input type="number" min={0} value={sig} onChange={e => setSig(Math.max(0, Math.floor(+e.target.value)))} /></label>{" "}
        <label><input type="checkbox" checked={rtl} onChange={e => setRtl(e.target.checked)} /> Right-to-left</label>{" "}
        <button onClick={plan}>Show sheets</button>
        <ol>{sheets.map((s, i) => <li key={i}>Front: {side(s[0])} · Back: {side(s[1])}</li>)}</ol>
      </>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
