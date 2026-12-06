import { Grain } from '../components/ui.jsx';

export default function Soon({ title, text }) {
  return (
    <main className="screen">
      <h1>{title}</h1>
      <div className="pop" style={{ borderRadius: 22, padding: 18, background: 'linear-gradient(140deg,#B5CE8A,#8DB051)', color: 'var(--ink)' }}>
        <Grain />
        <p className="caps" style={{ color: 'var(--ink)' }}>Bientôt</p>
        <p style={{ margin: '8px 0 0', fontSize: 15, lineHeight: 1.45 }}>{text}</p>
      </div>
    </main>
  );
}
