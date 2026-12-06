import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, awayState, fmtDay, ago, type Standin, type Status } from "../api";
import { HandoffView } from "../components/HandoffView";

type Board = {
  standin: Standin;
  stats: { total: number; answered: number; waiting: number };
  replies: { question: string; owner_reply: string; asker: string; resolved_at: string }[];
};
type Msg = { role: "q" | "a"; text: string; status?: Status; askInstead?: string; topic?: string };

const STATUS_LABEL: Record<Status, string> = { answered: "answered", partial: "partly answered", unknown: "saved for later" };

export default function PublicPage() {
  const { slug = "" } = useParams();
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState("");
  const [asker, setAsker] = useState(() => localStorage.getItem("standin:asker") ?? "");
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const refresh = () => api<Board>(`standins/${slug}`).then(setBoard).catch((e) => setError(e.message));
  useEffect(() => {
    refresh();
  }, [slug]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msgs]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    localStorage.setItem("standin:asker", asker);
    setMsgs((m) => [...m, { role: "q", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const r = await api<{ status: Status; answer: string; ask_instead: string; topic: string }>(`standins/${slug}/ask`, {
        body: { question, asker },
      });
      setMsgs((m) => [...m, { role: "a", text: r.answer, status: r.status, askInstead: r.ask_instead, topic: r.topic }]);
      refresh();
    } catch (e) {
      setMsgs((m) => [...m, { role: "a", text: (e as Error).message, status: "unknown" }]);
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <section className="wrap narrow center pad">
        <h1>Nobody's at this desk.</h1>
        <p className="lede">{error}</p>
        <Link to="/new" className="btn">Build a stand-in</Link>
      </section>
    );
  }
  if (!board) return <section className="wrap pad"><p className="muted mono">Finding the desk…</p></section>;

  const s = board.standin;
  const first = s.name.split(" ")[0];
  const state = awayState(s.away_from, s.away_to);
  const suggestions = s.is_demo
    ? ["Can I merge the network-v2 Terraform branch?", "Who approves a hotfix if Priya is sick?", "A customer was charged twice. Who refunds it?"]
    : s.handoff.sections.slice(0, 3).map((sec) => `What's the status of ${sec.title.toLowerCase()}?`);

  return (
    <section className="wrap public pad">
      <div className="public-left">
        <div className="sign big">
          <div className="sign-top">
            <span className="mono">{s.is_demo ? "DEMO · FICTIONAL" : "OUT OF OFFICE"}</span>
            <span className={`stamp stamp-${state.phase}`}>{state.phase === "back" ? "BACK" : "AWAY"}</span>
          </div>
          <h1 className="sign-name">{s.name}</h1>
          <p className="mono small">{s.role && `${s.role} · `}{fmtDay(s.away_from)} → {fmtDay(s.away_to)} · {state.label}</p>
          <p className="headline">“{s.handoff.headline}”</p>
          <p className="mono small muted">
            {board.stats.total} questions so far · {board.stats.answered} handled · {board.stats.waiting} waiting for {first}
          </p>
        </div>
        <HandoffView handoff={s.handoff} />
      </div>

      <div className="public-right">
        <div className="chat">
          <div className="chat-head">
            <h2>Ask {first}'s stand-in</h2>
            <p className="small muted">It answers only from {first}'s handoff. If it doesn't know, it says so and saves your question for {first}.</p>
          </div>
          <div className="chat-body">
            {msgs.length === 0 && (
              <div className="suggest">
                {suggestions.map((t) => (
                  <button key={t} className="pill" onClick={() => ask(t)}>{t}</button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`bubble ${m.role}`}>
                {m.text}
                {m.role === "a" && m.status && (
                  <div className="bubble-meta">
                    <span className={`chip chip-${m.status}`}>{STATUS_LABEL[m.status]}</span>
                    {m.topic && m.topic !== "Other" && <span className="mono small muted">{m.topic}</span>}
                  </div>
                )}
                {m.askInstead && <div className="ask-instead small">Ask now: {m.askInstead}</div>}
              </div>
            ))}
            {busy && <div className="bubble a typing"><span /><span /><span /></div>}
            <div ref={endRef} />
          </div>
          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault();
              ask(q);
            }}
          >
            <input className="asker" value={asker} onChange={(e) => setAsker(e.target.value)} placeholder="Your name" maxLength={40} aria-label="Your name" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Ask ${first} anything work-related…`} maxLength={500} aria-label="Question" />
            <button className="btn" disabled={busy || q.trim().length < 4}>Ask</button>
          </form>
        </div>

        {board.replies.length > 0 && (
          <div className="replies">
            <p className="mono eyebrow">Answered by {first} since</p>
            {board.replies.map((r, i) => (
              <div key={i} className="reply">
                <p className="small"><b>{r.asker || "Someone"} asked:</b> {r.question}</p>
                <p>{r.owner_reply}</p>
                <p className="mono small muted">{ago(r.resolved_at)}</p>
              </div>
            ))}
          </div>
        )}

        {s.is_demo && (
          <p className="small muted demo-note">
            This is a demo with fictional people. Open <Link to="/s/robin-demo/desk#demo">Robin's desk</Link> to see the stress test, the question log and the
            welcome-back briefing.
          </p>
        )}
      </div>
    </section>
  );
}
