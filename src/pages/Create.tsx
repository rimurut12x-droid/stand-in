import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, deskKeyStore } from "../api";

const SAMPLE = `Off from Dec 20 to Jan 5, no laptop.
- Q4 analytics dashboard: done except the churn chart. Lucia can finish it, the query is in the "churn v2" notebook. Don't publish to execs before I'm back.
- Vendor contract with Brightdata renews Jan 1. Finance (Omar) already approved, nothing to do unless they email about price changes, then forward to Omar.
- Weekly KPI email goes out Mondays, it's scheduled in Mailchimp. If numbers look off it's usually the Stripe sync lagging, wait a day.
- Interns: Kai finishes the data cleanup task, ask Lucia if stuck.
- Emergencies: text Lucia first. Only call me if the board deck numbers are wrong.`;

const STEPS = ["Reading your brain dump", "Writing the handoff", "Pulling out owners and contacts", "Stress-testing it with your team's questions", "Setting up your desk"];

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function Create() {
  const nav = useNavigate();
  const today = new Date();
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [awayFrom, setFrom] = useState(iso(new Date(today.getTime() + 7 * 864e5)));
  const [awayTo, setTo] = useState(iso(new Date(today.getTime() + 21 * 864e5)));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!busy) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2600);
    return () => clearInterval(t);
  }, [busy]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api<{ slug: string; adminKey: string }>("standins", { body: { name, role, awayFrom, awayTo, notes } });
      deskKeyStore.set(r.slug, r.adminKey);
      nav(`/s/${r.slug}/desk?new=1#${r.adminKey}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (busy) {
    return (
      <section className="wrap narrow pad">
        <div className="working">
          <span className="stamp stamp-away spin">AWAY</span>
          <h2>Briefing your stand-in…</h2>
          <ol className="progress">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>{s}</li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section className="wrap create pad">
      <div>
        <p className="eyebrow mono">New stand-in</p>
        <h1>Empty your head.</h1>
        <p className="lede">Write it the way you'd tell a teammate over coffee. Messy is fine. The stand-in only ever answers from what you write here, plus anything you add later.</p>
        <form onSubmit={submit} className="form">
          <div className="grid2">
            <label>
              Your name
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alex Moreno" maxLength={60} required />
            </label>
            <label>
              Role (optional)
              <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Data lead, Growth team" maxLength={80} />
            </label>
            <label>
              Away from
              <input type="date" value={awayFrom} onChange={(e) => setFrom(e.target.value)} required />
            </label>
            <label>
              Back on
              <input type="date" value={awayTo} min={awayFrom} onChange={(e) => setTo(e.target.value)} required />
            </label>
          </div>
          <label>
            <span className="row between">
              Brain dump
              <button type="button" className="link" onClick={() => setNotes(SAMPLE)}>Use a sample</button>
            </span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={14}
              maxLength={8000}
              placeholder="What's in flight, who covers what, where things live, what must not be touched, what counts as an emergency…"
              required
            />
            <span className="mono small muted">{notes.length} / 8000 · no passwords or secrets, please</span>
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn" disabled={notes.trim().length < 80 || !name.trim()}>Build my stand-in</button>
        </form>
      </div>
      <aside className="tips">
        <p className="mono eyebrow">What makes a good stand-in</p>
        <ul>
          <li><b>Who covers what.</b> Names beat "the team".</li>
          <li><b>Where things live.</b> Doc names, dashboards, channels.</li>
          <li><b>What must wait.</b> Things nobody should touch until you're back.</li>
          <li><b>What counts as an emergency</b> and who to call first.</li>
          <li><b>Status of anything half-done.</b> "70% done, paused" saves a day of archaeology.</li>
        </ul>
        <p className="small muted">You'll get a private desk link. Keep it: it's the only key to your stand-in's question log.</p>
      </aside>
    </section>
  );
}
