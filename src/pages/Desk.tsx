import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, ago, awayState, deskKeyStore, fmtDay, type Briefing, type Fact, type Gap, type Question, type Standin } from "../api";

type DeskData = {
  standin: Standin;
  questions: Question[];
  gaps: Gap[];
  facts: Fact[];
  briefing: { body: Briefing; question_count: number; created_at: string } | null;
};
type Tab = "before" | "away" | "back";

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-ghost btn-small"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

function Inline({ placeholder, cta, onSave }: { placeholder: string; cta: string; onSave: (text: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form
      className="inline"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        setErr("");
        try {
          await onSave(text);
          setText("");
        } catch (x) {
          setErr((x as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} maxLength={1200} />
      <button className="btn btn-small" disabled={busy || !text.trim()}>{busy ? "Saving…" : cta}</button>
      {err && <span className="error small">{err}</span>}
    </form>
  );
}

export default function Desk() {
  const { slug = "" } = useParams();
  const loc = useLocation();
  const nav = useNavigate();
  const isNew = new URLSearchParams(loc.search).has("new");
  const [key, setKey] = useState(() => {
    const fromHash = decodeURIComponent(loc.hash.replace(/^#/, ""));
    if (fromHash) deskKeyStore.set(slug, fromHash);
    return fromHash || deskKeyStore.get(slug);
  });
  const [keyInput, setKeyInput] = useState("");
  const [data, setData] = useState<DeskData | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab | null>(null);
  const [filter, setFilter] = useState<"waiting" | "all">("waiting");
  const [working, setWorking] = useState<"" | "stress" | "brief">("");
  const [actionErr, setActionErr] = useState("");

  const load = () =>
    api<DeskData>(`standins/${slug}/desk`, { key })
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    if (key) load();
  }, [key, slug]);

  useEffect(() => {
    if (!data || tab) return;
    const phase = awayState(data.standin.away_from, data.standin.away_to).phase;
    setTab(isNew ? "before" : phase === "before" ? "before" : data.standin.is_demo ? "away" : phase === "away" ? "away" : "back");
  }, [data]);

  async function run(kind: "stress" | "brief") {
    setWorking(kind);
    setActionErr("");
    try {
      await api(`standins/${slug}/${kind === "stress" ? "stress" : "briefing"}`, { key, body: {} });
      await load();
    } catch (e) {
      setActionErr((e as Error).message);
    } finally {
      setWorking("");
    }
  }

  const [autoStressed, setAutoStressed] = useState(false);
  useEffect(() => {
    // First visit after building: run the stress test right away so the holes show up.
    if (data && !data.standin.is_demo && data.gaps.length === 0 && !autoStressed && working === "") {
      setAutoStressed(true);
      run("stress");
    }
  }, [data]);

  const waiting = useMemo(() => (data?.questions ?? []).filter((q) => q.status !== "answered" && !q.owner_reply), [data]);

  if (!key || (error && !data)) {
    return (
      <section className="wrap narrow pad">
        <p className="eyebrow mono">Private desk</p>
        <h1>Unlock your desk.</h1>
        <p className="lede">Paste the desk key from the link you saved when you built this stand-in.</p>
        {error && <p className="error">{error}</p>}
        <form
          className="inline"
          onSubmit={(e) => {
            e.preventDefault();
            deskKeyStore.set(slug, keyInput.trim());
            setKey(keyInput.trim());
          }}
        >
          <input value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="Desk key" />
          <button className="btn btn-small">Open desk</button>
        </form>
      </section>
    );
  }
  if (!data) return <section className="wrap pad"><p className="muted mono">Opening the desk…</p></section>;

  const s = data.standin;
  const first = s.name.split(" ")[0];
  const publicUrl = `${location.origin}/s/${s.slug}`;
  const deskUrl = `${location.origin}/s/${s.slug}/desk#${key}`;
  const holes = data.gaps.filter((g) => g.verdict !== "covered" && !g.patched);
  const answeredCount = data.questions.filter((q) => q.status === "answered").length;
  const shown = filter === "waiting" ? waiting : data.questions;

  return (
    <section className="wrap desk pad">
      <div className="desk-head">
        <div>
          <p className="eyebrow mono">{s.is_demo ? "Demo desk · fictional data" : "Your private desk"}</p>
          <h1>{first}'s desk</h1>
          <p className="mono small">{fmtDay(s.away_from)} → {fmtDay(s.away_to)} · {awayState(s.away_from, s.away_to).label}</p>
        </div>
        <div className="row gap wrap-row">
          <Link to={`/s/${s.slug}`} className="btn btn-ghost btn-small">Open public page</Link>
          <Copy text={publicUrl} label="Copy team link" />
        </div>
      </div>

      {isNew && !s.is_demo && (
        <div className="callout">
          <p><b>Your stand-in is ready.</b> Two links, keep both:</p>
          <p className="row gap wrap-row"><span className="mono small">Team link (share it in your OOO reply):</span> <code>{publicUrl}</code> <Copy text={publicUrl} label="Copy" /></p>
          <p className="row gap wrap-row"><span className="mono small">Desk link (private, the only key, we can't recover it):</span> <code>{deskUrl.replace(key, key.slice(0, 4) + "…")}</code> <Copy text={deskUrl} label="Copy" /></p>
        </div>
      )}

      <div className="kpis">
        <div><b>{holes.length}</b><span>holes left in handoff</span></div>
        <div><b>{data.questions.length}</b><span>questions asked</span></div>
        <div><b>{answeredCount}</b><span>handled by the stand-in</span></div>
        <div><b>{waiting.length}</b><span>waiting for {first}</span></div>
        <div><b>{data.facts.length}</b><span>answers learned</span></div>
      </div>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "before"} className={tab === "before" ? "on" : ""} onClick={() => setTab("before")}>
          <span className="mono">01</span> Before you leave
        </button>
        <button role="tab" aria-selected={tab === "away"} className={tab === "away" ? "on" : ""} onClick={() => setTab("away")}>
          <span className="mono">02</span> While you're away {waiting.length > 0 && <span className="count">{waiting.length}</span>}
        </button>
        <button role="tab" aria-selected={tab === "back"} className={tab === "back" ? "on" : ""} onClick={() => setTab("back")}>
          <span className="mono">03</span> Welcome back
        </button>
      </div>
      {actionErr && <p className="error">{actionErr}</p>}

      {tab === "before" && (
        <div className="panel">
          <div className="row between wrap-row">
            <div>
              <h2>Stress test</h2>
              <p className="muted">The questions your team is most likely to ask, graded against your handoff. Patch the holes before you go: each patch teaches the stand-in.</p>
            </div>
            <button className="btn btn-ghost btn-small" onClick={() => run("stress")} disabled={working !== ""}>
              {working === "stress" ? "Re-testing…" : "Re-run stress test"}
            </button>
          </div>
          <div className="gaps">
            {data.gaps.map((g) => (
              <div key={g.id} className={`gap gap-${g.patched ? "patched" : g.verdict}`}>
                <div className="row between">
                  <p className="gap-q">{g.question}</p>
                  <span className={`chip chip-${g.patched ? "answered" : g.verdict === "covered" ? "answered" : g.verdict === "thin" ? "partial" : "unknown"}`}>
                    {g.patched ? "patched" : g.verdict}
                  </span>
                </div>
                <p className="small muted">{g.why}</p>
                {!g.patched && g.verdict !== "covered" && (
                  <Inline
                    placeholder="Write the answer your team will need…"
                    cta="Patch"
                    onSave={async (t) => {
                      await api(`standins/${slug}/patch`, { key, body: { gapId: g.id, answer: t } });
                      await load();
                    }}
                  />
                )}
              </div>
            ))}
            {working === "stress" && (
              <p className="working-line mono">Imagining what your team will ask, then grading your handoff against it…</p>
            )}
            {data.gaps.length === 0 && working !== "stress" && <p className="muted">No stress test yet. Run one.</p>}
          </div>
        </div>
      )}

      {tab === "away" && (
        <div className="panel">
          <div className="row between wrap-row">
            <div>
              <h2>Question log</h2>
              <p className="muted">Everything your team asked. Reply to anything the stand-in couldn't answer: the asker sees your reply on the team page, and the stand-in uses it from now on.</p>
            </div>
            <div className="seg">
              <button className={filter === "waiting" ? "on" : ""} onClick={() => setFilter("waiting")}>Waiting ({waiting.length})</button>
              <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>All ({data.questions.length})</button>
            </div>
          </div>
          <div className="log">
            {shown.map((q) => (
              <div key={q.id} className="log-item">
                <div className="row between">
                  <p className="small"><b>{q.asker || "Someone"}</b> <span className="muted">· {q.topic || "Other"} · {ago(q.created_at)}</span></p>
                  <span className={`chip chip-${q.owner_reply ? "answered" : q.status}`}>{q.owner_reply ? "you replied" : q.status}</span>
                </div>
                <p className="log-q">{q.question}</p>
                <p className="small muted">Stand-in: {q.answer}</p>
                {q.owner_reply ? (
                  <p className="owner-reply">You: {q.owner_reply}</p>
                ) : (
                  q.status !== "answered" && (
                    <Inline
                      placeholder={`Reply to ${q.asker || "them"} (the stand-in learns it too)…`}
                      cta="Reply"
                      onSave={async (t) => {
                        await api(`standins/${slug}/reply`, { key, body: { questionId: q.id, reply: t } });
                        await load();
                      }}
                    />
                  )
                )}
              </div>
            ))}
            {shown.length === 0 && (
              <p className="muted">{filter === "waiting" ? "Nothing waiting for you. Enjoy the break." : `No questions yet. Share the team link: ${publicUrl}`}</p>
            )}
          </div>
        </div>
      )}

      {tab === "back" && (
        <div className="panel">
          <div className="row between wrap-row">
            <div>
              <h2>Welcome-back briefing</h2>
              <p className="muted">Your whole question log, read for you: what people needed, what's still open, and what to fix in your next handoff.</p>
            </div>
            <button className="btn btn-small" onClick={() => run("brief")} disabled={working !== "" || data.questions.length === 0}>
              {working === "brief" ? "Reading the log…" : data.briefing ? "Refresh briefing" : "Write my briefing"}
            </button>
          </div>
          {data.briefing ? (
            <div className="briefing">
              <p className="opener">{data.briefing.body.opener}</p>
              <p className="mono small muted">From {data.briefing.question_count} questions · written {ago(data.briefing.created_at)}</p>
              <div className="themes">
                {data.briefing.body.themes.map((t, i) => (
                  <div key={i} className="theme">
                    <p className="mono small muted">{t.count} question{t.count === 1 ? "" : "s"}</p>
                    <h3>{t.title}</h3>
                    <p>{t.what_people_needed}</p>
                    <p className="next">→ {t.next_step}</p>
                  </div>
                ))}
              </div>
              <div className="grid2">
                <div>
                  <p className="mono eyebrow">Open loops</p>
                  <ol>{data.briefing.body.open_loops.map((x, i) => <li key={i}>{x}</li>)}</ol>
                </div>
                <div>
                  <p className="mono eyebrow">Fix in your next handoff</p>
                  <ul>{data.briefing.body.handoff_fixes.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              </div>
            </div>
          ) : (
            <p className="muted">{data.questions.length === 0 ? "Your briefing appears once colleagues start asking." : "No briefing yet."}</p>
          )}
        </div>
      )}

      {!s.is_demo && (
        <p className="danger-zone small">
          Done with this stand-in?{" "}
          <button
            className="link danger"
            onClick={async () => {
              if (!confirm("Delete this stand-in, its handoff and every question? This can't be undone.")) return;
              await api(`standins/${slug}`, { key, method: "DELETE" });
              deskKeyStore.drop(slug);
              nav("/");
            }}
          >
            Delete it and all its data
          </button>
        </p>
      )}
    </section>
  );
}
