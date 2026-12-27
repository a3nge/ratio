/* Pastille de couleur compacte : un appui ouvre le même choix de couleur que partout ailleurs
   (couleurs de Ratio, nuancier, couleur personnalisée : grille, spectre, curseurs, HEX). */
import { useState } from 'react';
import Sheet from './Sheet.jsx';
import ColorField from './ColorField.jsx';
import { Icon } from './ui.jsx';

export default function ColorButton({ value, onChange, label = 'Couleur', size = 30, className = '' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={'color-btn ' + className} style={{ '--sz': size + 'px', background: value }} aria-label={`${label} : changer la couleur`}
        onClick={(e) => { e.stopPropagation(); setOpen(true); }} />
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setOpen(false)}><Icon name="close" size={18} /></button><b>{label}</b><span /></div>
            <ColorField label={label} value={value} onChange={onChange} />
            <div className="q-foot"><button type="button" className="btn primary q-main" onClick={() => setOpen(false)}>Terminé</button></div>
          </div>
        </Sheet>
      )}
    </>
  );
}
