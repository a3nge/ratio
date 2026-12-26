import { useEffect, useState } from 'react';
import Sheet from './Sheet.jsx';
import { onAsk } from '../lib/ask.js';
import { Icon } from './ui.jsx';

/** Affiche les confirmations demandées avec ask() */
export default function AskHost() {
  const [req, setReq] = useState(null);
  useEffect(() => onAsk((r) => setReq(r)), []);
  if (!req) return null;
  const done = (v) => { req.resolve(v); setReq(null); };
  return (
    <Sheet title={req.title} onClose={() => done(false)}>
      <div className="ask">
        {req.danger && <span className="ask-ico" aria-hidden="true"><Icon name="trash" size={22} /></span>}
        <h2 className="ask-title">{req.title}</h2>
        {req.text && <p className="ask-text">{req.text}</p>}
        <div className="ask-btns">
          <button type="button" className={'btn block big ' + (req.danger ? 'danger-fill' : 'primary')} onClick={() => done(true)} autoFocus>{req.ok}</button>
          <button type="button" className="btn block big" onClick={() => done(false)}>{req.cancel}</button>
        </div>
      </div>
    </Sheet>
  );
}
