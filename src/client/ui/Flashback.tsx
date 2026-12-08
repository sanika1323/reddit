import { useEffect, useState } from 'react';
import { CARDS, flashback, onFlashback } from '../interior/flashback';

/**
 * The memory sequence of the climax: one card at a time, like old film. Each
 * card is a scene (photograph, snow, headlights, a ringing telephone) with the
 * date, a title and one plain sentence of what happened; her voice and its
 * subtitles play over it.
 */
export const Flashback = () => {
  const [state, setState] = useState({ card: flashback.card, id: flashback.id });
  useEffect(() => onFlashback(() => setState({ card: flashback.card, id: flashback.id })), []);
  const c = state.card >= 0 ? CARDS[state.card] : undefined;
  if (!c) return null;
  return (
    <div className={`noge-fb noge-fb-${c.scene}`} role="dialog" aria-label={`${c.when} ${c.title}`}>
      <div key={state.id} className="noge-fb-card">
        <div className="noge-fb-art" aria-hidden>
          {c.image && (
            <figure className="noge-fb-photo">
              <img src={c.image} alt="" />
            </figure>
          )}
          {c.scene === 'wires' && (
            <div className="noge-fb-wires">
              <i style={{ background: '#b3261e' }} />
              <i style={{ background: '#2d7a3a' }} />
              <i style={{ background: '#d6b42a' }} />
              <i style={{ background: '#2f5fb3' }} />
            </div>
          )}
          {c.scene === 'phone' && <div className="noge-fb-ring" />}
          {(c.scene === 'snow' || c.scene === 'door' || c.scene === 'cold' || c.scene === 'sleep') && <div className="noge-fb-snow" />}
          {c.scene === 'door' && <div className="noge-fb-lights" />}
        </div>
        <div className="noge-fb-text">
          {c.when && <p className="noge-fb-when">{c.when}</p>}
          <h2 className="noge-fb-title">{c.title}</h2>
          {c.told && <p className="noge-fb-told">{c.told}</p>}
        </div>
      </div>
      <div className="noge-grain" aria-hidden />
    </div>
  );
};
