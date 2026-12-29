/* Ratio — Feuille d'export PDF commune : prépare le fichier, puis Partager (iPhone) ou Télécharger.
   Le partage se fait au toucher du bouton : iOS l'exige (il refuse un partage lancé après un chargement). */
import { useEffect, useState } from 'react';
import Sheet from './Sheet.jsx';
import { Icon } from './ui.jsx';

export default function PdfSheet({ title = 'Exporter en PDF', what = 'Le PDF', build, onClose, children }) {
  const [file, setFile] = useState(null);
  const [err, setErr] = useState('');
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true;
    setFile(null); setErr('');
    Promise.resolve().then(build).then((f) => { if (alive) setFile(f); }).catch((e) => { console.error(e); if (alive) setErr('Impossible de créer le PDF. Réessaie dans un instant.'); });
    return () => { alive = false; };
  }, [nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  async function share() {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: file.name }); onClose(); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    download();
  }
  function download() {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    onClose();
  }
  function open() { window.open(URL.createObjectURL(file), '_blank', 'noopener'); }
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span /></div>
        {children && <div className="stack" style={{ gap: 10 }}>{children({ rebuild: () => setNonce((n) => n + 1) })}</div>}
        {err ? <p className="minus" style={{ margin: 0 }}>{err}</p> : !file ? (
          <p className="muted row" style={{ margin: 0, gap: 8 }}><span className="btn-spin" aria-hidden="true" />Préparation du PDF…</p>
        ) : (
          <>
            <div className="pdf-file"><span className="pdf-file-ic" aria-hidden="true">PDF</span><span className="grow"><b>{what}</b><small className="muted">{file.name} · {Math.max(1, Math.round(file.size / 1024))} Ko</small></span></div>
            <button className="btn primary block" onClick={share}><Icon name="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" size={18} />Partager ou enregistrer</button>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn grow" onClick={open}><Icon name="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" size={17} />Ouvrir</button>
              <button className="btn grow" onClick={download}>Télécharger</button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
