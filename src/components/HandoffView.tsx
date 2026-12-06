import { useState } from "react";
import type { Handoff } from "../api";

export function HandoffView({ handoff }: { handoff: Handoff }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="handoff">
      <p className="mono eyebrow">The handoff</p>
      {handoff.sections.map((s, i) => (
        <div key={i} className={`section ${open === i ? "open" : ""}`}>
          <button className="section-head" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
            <span>{s.title}</span>
            <span className="mono small muted">{s.cover ? `cover: ${s.cover}` : ""}</span>
          </button>
          {open === i && (
            <div className="section-body">
              <p>{s.summary}</p>
              {s.details.length > 0 && (
                <ul>
                  {s.details.map((d, j) => (
                    <li key={j}>{d}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ))}
      <div className="handoff-foot">
        {handoff.do_not_touch.length > 0 && (
          <div className="dnt">
            <p className="mono eyebrow">Do not touch</p>
            <ul>
              {handoff.do_not_touch.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        )}
        {handoff.contacts.length > 0 && (
          <div>
            <p className="mono eyebrow">Who to ask</p>
            <ul className="contacts">
              {handoff.contacts.map((c, i) => (
                <li key={i}>
                  <b>{c.name}</b> <span className="muted">{c.covers}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {handoff.emergency && (
          <div className="emergency">
            <p className="mono eyebrow">If it's truly urgent</p>
            <p>{handoff.emergency}</p>
          </div>
        )}
      </div>
    </div>
  );
}
