import { useEffect, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";

// Both values are set by the GitHub workflow. Local builds skip the check.
const repo = import.meta.env.VITE_REPO;
const build = Number(import.meta.env.VITE_BUILD);

export function UpdateNotice() {
  const [next, setNext] = useState<{ tag: string; url: string }>();
  useEffect(() => {
    if (!repo || !build) return;
    const check = () => fetch(`https://api.github.com/repos/${repo}/releases/latest`)
      .then(r => (r.ok ? r.json() : undefined))
      .then(r => {
        if (r && Number(r.tag_name.split(".").pop()) > build) setNext({ tag: r.tag_name, url: r.html_url });
      })
      .catch(() => {}); // offline: try again later
    check();
    const timer = setInterval(check, 6 * 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  if (!next) return null;
  return (
    <div role="status" className="row chip run" style={{ justifyContent: "center", borderRadius: 0 }}>
      New version {next.tag} is available.
      <button className="btn pri" onClick={() => openUrl(next.url)}>Download</button>
    </div>
  );
}
