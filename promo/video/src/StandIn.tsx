import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadFraunces } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadInter } from "@remotion/google-fonts/InterTight";
import { loadFont as loadMono } from "@remotion/google-fonts/IBMPlexMono";
import { CLIPS, WORDS, SCENES as AT, END } from "./words";

const { fontFamily: SERIF } = loadFraunces("normal", { weights: ["600", "700"], subsets: ["latin"] });
const { fontFamily: SANS } = loadInter("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
const { fontFamily: MONO } = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] });

export const FPS = 30;
const VO = 0.4;
const fr = (t: number) => Math.round((t + VO) * FPS);
export const DURATION = fr(END) + Math.round(3.2 * FPS);

// Stand-In palette: warm paper, ink, evergreen, stamp red.
const C = {
  paper: "#F4EFE6", paper2: "#EBE4D6", card: "#FFFDF8", ink: "#1D1B17", ink2: "#4A463E", muted: "#7A7366",
  line: "#D9D0BF", green: "#1F5A45", greenBg: "#E1EEE6", red: "#B53A26", redBg: "#F6DDD5", amber: "#9A6512", amberBg: "#F6E8C9", marker: "#F3D77A",
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const prog = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });
const pop = (t: number, at: number, damping = 13) =>
  spring({ frame: Math.round((t - at) * FPS), fps: FPS, config: { damping, stiffness: 170, mass: 0.8 } });
const useT = (from: number) => (useCurrentFrame() + from) / FPS - VO;
const W = (word: string, after: number) =>
  WORDS.find((w) => w.s >= after && w.t.replace(/[^A-Za-z0-9-]/g, "").toLowerCase().startsWith(word.toLowerCase()))?.s ?? after;

/* ---------- captions ---------- */
const SENTENCES = (() => {
  const out: { s: number; words: { t: string; s: number; e: number }[] }[] = [];
  let cur: { t: string; s: number; e: number }[] = [];
  for (const w of WORDS) {
    cur.push(w);
    if (/[.!?:]$/.test(w.t) || cur.length >= 9) {
      out.push({ s: cur[0].s, words: cur });
      cur = [];
    }
  }
  if (cur.length) out.push({ s: cur[0].s, words: cur });
  return out;
})();

const Captions: React.FC<{ from: number }> = ({ from }) => {
  const t = useT(from);
  const i = SENTENCES.findIndex((x, k) => t >= x.s - 0.05 && t < (SENTENCES[k + 1]?.s ?? 99) - 0.05);
  if (i < 0 || t > END) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 34, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 10, padding: "0 180px" }}>
      {SENTENCES[i].words.map((w, k) => {
        const p = pop(t, w.s - 0.04, 15);
        const live = t >= w.s - 0.02 && t <= w.e + 0.12;
        return (
          <span key={k} style={{ fontFamily: SANS, fontWeight: 700, fontSize: 40, letterSpacing: "-0.015em", color: C.ink, opacity: p, transform: `translateY(${(1 - p) * 14}px)`, background: live ? C.marker : "transparent", padding: "1px 9px", borderRadius: 8 }}>
            {w.t}
          </span>
        );
      })}
    </div>
  );
};

/* ---------- pieces ---------- */
const Stamp: React.FC<{ text: string; color?: string; size?: number; rot?: number; style?: React.CSSProperties }> = ({ text, color = C.red, size = 34, rot = -7, style }) => (
  <span style={{ display: "inline-block", fontFamily: MONO, fontWeight: 500, fontSize: size, letterSpacing: "0.22em", color, border: `${size * 0.11}px solid ${color}`, borderRadius: size * 0.22, padding: `${size * 0.12}px ${size * 0.35}px`, transform: `rotate(${rot}deg)`, ...style }}>
    {text}
  </span>
);

const Chip: React.FC<{ children: React.ReactNode; t: number; at: number; tone?: "green" | "ink" }> = ({ children, t, at, tone = "green" }) => {
  const p = pop(t, at, 12);
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 12, background: tone === "green" ? C.green : C.ink, color: C.paper, fontFamily: MONO, fontWeight: 500, fontSize: 24, letterSpacing: "0.04em", padding: "10px 20px", borderRadius: 999, opacity: p, transform: `translateY(${(1 - p) * 20}px) scale(${0.9 + p * 0.1})`, boxShadow: "0 12px 30px -12px rgba(30,25,10,.45)" }}>
      {children}
    </div>
  );
};

type Region = { x: number; y: number; w: number };
const BOX_W = 1500;
const BOX_H = (BOX_W * 9) / 16;
// A window onto a real 1600×900 app screenshot, panning/zooming between two regions.
const Shot: React.FC<{ src: string; t: number; a: number; b: number; from: Region; to?: Region; enter?: number }> = ({ src, t, a, b, from, to = from, enter }) => {
  const p = prog(t, a, b);
  const r = { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, w: from.w + (to.w - from.w) * p };
  const s = BOX_W / r.w;
  const e = enter === undefined ? 1 : pop(t, enter, 16);
  return (
    <div style={{ position: "absolute", left: (1920 - BOX_W) / 2, top: 54, width: BOX_W, height: BOX_H, borderRadius: 22, overflow: "hidden", background: C.paper, border: `1px solid ${C.line}`, boxShadow: "0 40px 80px -40px rgba(60,45,20,.55)", opacity: e, transform: `translateY(${(1 - e) * 40}px) scale(${0.97 + 0.03 * e})` }}>
      <Img src={staticFile(`shots/${src}.png`)} style={{ position: "absolute", width: 1600 * s, height: 900 * s, left: -r.x * s, top: -r.y * s }} />
    </div>
  );
};

const Fade: React.FC<{ t: number; a: number; b?: number; children: React.ReactNode }> = ({ t, a, b = 999, children }) => {
  const o = Math.min(prog(t, a, a + 0.35), 1 - prog(t, b - 0.3, b));
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

/* ---------- scenes ---------- */
const Hook: React.FC<{ t: number }> = ({ t }) => {
  const card = pop(t, 0.2);
  const qs = [
    { q: "Who approves hotfixes now?", x: 180, y: 250, at: W("And", 0) },
    { q: "Where's the churn query?", x: 1330, y: 210, at: W("And", 0) + 0.35 },
    { q: "Can I merge this branch?", x: 140, y: 690, at: W("And", 0) + 0.7 },
    { q: "Who renews the contract??", x: 1290, y: 640, at: W("And", 0) + 1.0 },
    { q: "Is Lucia covering?", x: 760, y: 790, at: W("guessing", 0) },
  ];
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 610, top: 280, width: 700, background: C.card, border: `1px solid ${C.line}`, borderRadius: 20, padding: "34px 40px", boxShadow: "0 40px 80px -40px rgba(60,45,20,.5)", transform: `rotate(${-1.5 * card}deg) scale(${0.85 + 0.15 * card})`, opacity: card }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: MONO, fontSize: 22, color: C.muted }}>
          <span>AUTO-REPLY</span>
          <Stamp text="AWAY" size={26} />
        </div>
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 52, color: C.ink, marginTop: 18, lineHeight: 1.1 }}>Out of office.</div>
        <div style={{ fontFamily: SANS, fontSize: 32, color: C.ink2, marginTop: 10 }}>
          Back <span style={{ background: t > W("January", 0) ? C.marker : "transparent", padding: "0 6px", borderRadius: 6 }}>January 5</span>. Limited access to email.
        </div>
      </div>
      {qs.map((q, i) => {
        const p = pop(t, q.at, 11);
        return (
          <div key={i} style={{ position: "absolute", left: q.x, top: q.y, background: C.paper2, borderRadius: 18, borderBottomRightRadius: 4, padding: "14px 22px", fontFamily: SANS, fontWeight: 600, fontSize: 30, color: C.ink, opacity: p, transform: `scale(${0.6 + 0.4 * p}) rotate(${(i % 2 ? 2 : -2) * p}deg)`, boxShadow: "0 16px 30px -18px rgba(30,25,10,.5)" }}>
            {q.q}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Title: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const p = pop(t, at);
  const s = pop(t, W("out-of-office", at) - 0.1);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 26 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 28, opacity: p, transform: `scale(${0.8 + 0.2 * p})` }}>
        <div style={{ width: 120, height: 120, borderRadius: "50%", background: C.green, color: C.paper, display: "grid", placeItems: "center", fontFamily: MONO, fontWeight: 500, fontSize: 40, outline: `4px dashed ${C.green}`, outlineOffset: 6 }}>SI</div>
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 150, color: C.ink, letterSpacing: "-0.03em" }}>Stand-In</div>
      </div>
      <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 52, color: C.ink2, opacity: s, transform: `translateY(${(1 - s) * 20}px)` }}>an out-of-office that actually answers</div>
    </AbsoluteFill>
  );
};

const Labels: React.FC<{ t: number; items: { at: number; text: React.ReactNode; tone?: "green" | "ink" }[] }> = ({ t, items }) => (
  <div style={{ position: "absolute", right: 120, top: 92, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
    {items.map((it, i) => (
      <Chip key={i} t={t} at={it.at} tone={it.tone}>{it.text}</Chip>
    ))}
  </div>
);

const Close: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const p = pop(t, at);
  const u = pop(t, at + 1.4);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 30 }}>
      <Stamp text="BACK" color={C.green} size={44} style={{ opacity: p, transform: `rotate(-8deg) scale(${1.6 - 0.6 * p})` }} />
      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 110, color: C.ink, letterSpacing: "-0.03em", opacity: p, textAlign: "center", lineHeight: 1.05 }}>
        Leave a stand-in,
        <br />
        not a mess.
      </div>
      <div style={{ fontFamily: MONO, fontSize: 40, color: C.green, opacity: u, transform: `translateY(${(1 - u) * 16}px)` }}>standin-desk.netlify.app</div>
      <div style={{ display: "flex", gap: 14, opacity: u }}>
        <span style={{ fontFamily: MONO, fontSize: 24, background: C.ink, color: C.paper, padding: "8px 18px", borderRadius: 999 }}>Netlify Database</span>
        <span style={{ fontFamily: MONO, fontSize: 24, background: C.green, color: C.paper, padding: "8px 18px", borderRadius: 999 }}>Netlify AI Gateway</span>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- main ---------- */
export const StandIn: React.FC = () => {
  const t = useT(0);
  const S = AT;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1400px 600px at 85% -10%, #E6DCC6 0%, transparent 60%), ${C.paper}` }}>
      <Audio src={staticFile("music.mp3")} volume={(f) => interpolate(f, [0, 20, DURATION - 60, DURATION], [0, 0.13, 0.13, 0], clamp)} />
      {CLIPS.map((c, i) => (
        <Sequence key={i} from={fr(c.at)}>
          <Audio src={staticFile(c.src)} volume={1} />
        </Sequence>
      ))}

      <Fade t={t} a={-1} b={S.title}><Hook t={t} /></Fade>
      <Fade t={t} a={S.title} b={S.create}><Title t={t} at={S.title + 0.1} /></Fade>

      <Fade t={t} a={S.create} b={S.stress}>
        {t < W("Netlify", S.create) + 1.6 ? (
          <Shot src="create" t={t} a={S.create + 0.6} b={S.create + 3.2} from={{ x: 0, y: 0, w: 1600 }} to={{ x: 200, y: 416, w: 860 }} enter={S.create} />
        ) : (
          <Shot src="working" t={t} a={0} b={1} from={{ x: 300, y: 60, w: 1000 }} />
        )}
        <Labels t={t} items={[{ at: W("Netlify", S.create), text: "Netlify AI Gateway · claude-haiku-5-5" }, { at: W("strips", S.create), text: "passwords → removed", tone: "ink" }]} />
      </Fade>

      <Fade t={t} a={S.stress} b={S.ask}>
        <Shot src="desk-stress" t={t} a={S.stress + 1.2} b={S.stress + 6.5} from={{ x: 220, y: 0, w: 1160 }} to={{ x: 220, y: 230, w: 1160 }} enter={S.stress} />
        <Labels t={t} items={[{ at: W("covered", S.stress), text: "covered · thin · missing" }, { at: W("Patch", S.stress), text: "each patch = a fact in Netlify Database", tone: "ink" }]} />
      </Fade>

      <Fade t={t} a={S.ask} b={S.learn}>
        {t < W("When", S.ask) ? (
          <Shot src="ask-answered" t={t} a={S.ask + 0.5} b={S.ask + 3} from={{ x: 0, y: 0, w: 1600 }} to={{ x: 688, y: 100, w: 800 }} enter={S.ask} />
        ) : (
          <Shot src="ask-unknown" t={t} a={W("When", S.ask)} b={W("When", S.ask) + 2.5} from={{ x: 688, y: 100, w: 800 }} to={{ x: 688, y: 340, w: 800 }} />
        )}
        <Labels t={t} items={[{ at: W("answers", S.ask), text: "answers only from the handoff" }, { at: W("saves", S.ask), text: "saved for later → Netlify Database", tone: "ink" }]} />
      </Fade>

      <Fade t={t} a={S.learn} b={S.back}>
        {t < W("next", S.learn) ? (
          <Shot src="desk-reply-typed" t={t} a={S.learn} b={S.learn + 2} from={{ x: 220, y: 120, w: 1160 }} to={{ x: 240, y: 300, w: 900 }} enter={S.learn} />
        ) : (
          <Shot src="ask-learned" t={t} a={W("next", S.learn)} b={W("next", S.learn) + 2} from={{ x: 688, y: 100, w: 800 }} to={{ x: 688, y: 140, w: 800 }} />
        )}
        <Labels t={t} items={[{ at: W("learns", S.learn), text: "reply → fact → next answer" }]} />
      </Fade>

      <Fade t={t} a={S.back} b={S.close}>
        <Shot src="briefing" t={t} a={S.back + 1} b={S.back + 6.5} from={{ x: 220, y: 0, w: 1160 }} to={{ x: 220, y: 230, w: 1160 }} enter={S.back} />
        <Labels t={t} items={[{ at: W("reads", S.back), text: "whole question log → AI Gateway" }, { at: W("open", S.back), text: "open loops, with names", tone: "ink" }]} />
      </Fade>

      <Fade t={t} a={S.close}><Close t={t} at={S.close + 0.1} /></Fade>
      <Captions from={0} />
    </AbsoluteFill>
  );
};
