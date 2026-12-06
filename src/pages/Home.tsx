import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

type Stats = { standins: number; questions: number; handled: number; learned: number };

export default function Home() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    api<Stats>("stats").then(setStats).catch(() => {});
  }, []);

  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <p className="eyebrow mono">Out of office, but useful</p>
          <h1>
            Leave a stand-in,
            <br />
            not a mess.
          </h1>
          <p className="lede">
            Dump everything in your head before the holidays. Stand-In turns it into a handoff, finds the holes before you leave, answers your
            team while you're away, and hands you a welcome-back briefing when you return.
          </p>
          <div className="row gap">
            <Link to="/new" className="btn">Build my stand-in</Link>
            <Link to="/s/robin-demo" className="btn btn-ghost">Ask Robin's stand-in</Link>
          </div>
          {stats && (
            <p className="mono stats-line">
              {stats.standins} stand-ins on duty · {stats.questions} questions asked · {stats.handled} handled without a ping · {stats.learned} answers learned
            </p>
          )}
        </div>
        <div className="hero-card" aria-hidden>
          <div className="sign">
            <div className="sign-top">
              <span className="mono">AUTO-REPLY</span>
              <span className="stamp stamp-away">AWAY</span>
            </div>
            <p className="sign-name">Robin Vale</p>
            <p className="mono small">Dec 4 → Jan 4 · Platform</p>
            <div className="bubble q">Who's on call on Dec 24?</div>
            <div className="bubble a">
              Dana Kim covers on-call Dec 18–27, so Dana's on call on the 24th.
              <span className="chip chip-answered">answered</span>
            </div>
            <div className="bubble q">Does Sam need VPN on day one?</div>
            <div className="bubble a">
              Not in the handoff. I've put it on Robin's welcome-back pile.
              <span className="chip chip-unknown">saved for Robin</span>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap steps">
        <article>
          <p className="mono step-n">01 · Before you leave</p>
          <h3>Brain dump in, handoff out</h3>
          <p>Paste your messy notes. AI Gateway turns them into sections, owners, contacts and do-not-touch rules, and strips secrets.</p>
          <p>Then it stress-tests the handoff: the six questions your team will ask, graded covered, thin or missing. Patch the holes before you go.</p>
        </article>
        <article>
          <p className="mono step-n">02 · While you're away</p>
          <h3>Your team asks, it answers</h3>
          <p>Share one link. The stand-in answers only from your handoff and says so when it doesn't know. It never guesses.</p>
          <p>Every question lands in Netlify Database. Reply to one from your phone and the stand-in learns it for the next person.</p>
        </article>
        <article>
          <p className="mono step-n">03 · When you're back</p>
          <h3>A briefing, not 300 pings</h3>
          <p>One click turns the whole question log into themes, open loops with names, and fixes for your next handoff.</p>
          <p>Your first morning back takes ten minutes instead of a day of catch-up.</p>
        </article>
      </section>
    </>
  );
}
