import type { Config, Context } from "@netlify/functions";
import { db, sha256, newKey, slugFor, allow } from "../lib/db.ts";
import { buildHandoff, stressTest, askStandIn, welcomeBack, type Handoff } from "../lib/ai.ts";

type Standin = {
  id: number;
  slug: string;
  admin_hash: string;
  name: string;
  role: string;
  away_from: string;
  away_to: string;
  raw_notes: string;
  handoff: Handoff;
  is_demo: boolean;
  created_at: string;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const fail = (message: string, status = 400) => json({ error: message }, status);

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const day = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

// Global daily ceiling on model calls, so a public demo cannot drain the credit balance.
const DAILY_AI_CAP = 1500;

async function aiBudget(ip: string, kind: string, perHour: number) {
  if (!(await allow(`ip:${sha256(ip).slice(0, 16)}:${kind}`, perHour, 3600))) return "Slow down a little: hourly limit reached for this action. Try again later.";
  if (!(await allow("global:ai", DAILY_AI_CAP, 86400))) return "The stand-in desk hit its daily AI budget. Please try again tomorrow (UTC).";
  return null;
}

async function load(slug: string) {
  const rows = await db().sql<Standin>`SELECT id, slug, admin_hash, name, role, away_from::text AS away_from, away_to::text AS away_to, raw_notes, handoff, is_demo, created_at
    FROM standins WHERE slug = ${slug}`;
  return rows[0] ?? null;
}

function owns(s: Standin, req: Request) {
  const key = req.headers.get("x-admin-key") ?? "";
  return key.length > 0 && sha256(key) === s.admin_hash;
}

function publicView(s: Standin) {
  return {
    slug: s.slug,
    name: s.name,
    role: s.role,
    away_from: day(s.away_from),
    away_to: day(s.away_to),
    handoff: s.handoff,
    is_demo: s.is_demo,
  };
}

async function createStandin(req: Request, ip: string) {
  const body = await req.json().catch(() => ({}));
  const name = clip(body.name, 60);
  const role = clip(body.role, 80);
  const awayFrom = clip(body.awayFrom, 10);
  const awayTo = clip(body.awayTo, 10);
  const notes = clip(body.notes, 8000);
  if (!name) return fail("Add your name.");
  if (!isDate(awayFrom) || !isDate(awayTo) || awayTo < awayFrom) return fail("Pick valid away dates.");
  if (notes.length < 80) return fail("Write a bit more in the brain dump (80+ characters) so your stand-in has something to work with.");
  const blocked = await aiBudget(ip, "create", 6);
  if (blocked) return fail(blocked, 429);

  const handoff = await buildHandoff({ name, role, awayFrom, awayTo, notes });
  const key = newKey();
  const slug = slugFor(name);
  const [row] = await db().sql<{ id: number }>`
    INSERT INTO standins (slug, admin_hash, name, role, away_from, away_to, raw_notes, handoff)
    VALUES (${slug}, ${sha256(key)}, ${name}, ${role}, ${awayFrom}, ${awayTo}, ${notes}, ${JSON.stringify(handoff)}::jsonb)
    RETURNING id`;
  try {
    const gaps = await stressTest(handoff, name, role);
    for (const g of gaps) {
      await db().sql`INSERT INTO gaps (standin_id, question, verdict, why) VALUES (${row.id}, ${g.question}, ${g.verdict}, ${g.why})`;
    }
  } catch (e) {
    console.error("stress test failed", e);
  }
  return json({ slug, adminKey: key }, 201);
}

async function ask(s: Standin, req: Request, ip: string) {
  const body = await req.json().catch(() => ({}));
  const question = clip(body.question, 500);
  const asker = clip(body.asker, 40);
  if (question.length < 4) return fail("Type a question first.");
  const blocked = await aiBudget(ip, `ask:${s.id}`, 30);
  if (blocked) return fail(blocked, 429);

  const facts = await db().sql<{ question: string; answer: string }>`
    SELECT question, answer FROM facts WHERE standin_id = ${s.id} ORDER BY created_at DESC LIMIT 60`;
  const result = await askStandIn({ owner: s.name, awayTo: day(s.away_to), handoff: s.handoff, facts, question });
  const [q] = await db().sql<{ id: number }>`
    INSERT INTO questions (standin_id, asker, question, answer, status, topic)
    VALUES (${s.id}, ${asker}, ${question}, ${result.answer}, ${result.status}, ${clip(result.topic, 80)})
    RETURNING id`;
  return json({ id: q.id, ...result });
}

async function board(s: Standin) {
  const [stats] = await db().sql<{ total: number; answered: number; waiting: number }>`
    SELECT COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'answered' OR owner_reply IS NOT NULL)::int AS answered,
           COUNT(*) FILTER (WHERE status <> 'answered' AND owner_reply IS NULL)::int AS waiting
    FROM questions WHERE standin_id = ${s.id}`;
  const replies = await db().sql`
    SELECT question, owner_reply, asker, resolved_at FROM questions
    WHERE standin_id = ${s.id} AND owner_reply IS NOT NULL ORDER BY resolved_at DESC LIMIT 5`;
  return { stats, replies };
}

async function desk(s: Standin) {
  const [questions, gaps, facts, briefings] = await Promise.all([
    db().sql`SELECT id, asker, question, answer, status, topic, owner_reply, created_at, resolved_at
             FROM questions WHERE standin_id = ${s.id} ORDER BY created_at DESC LIMIT 200`,
    db().sql`SELECT id, question, verdict, why, patched FROM gaps WHERE standin_id = ${s.id} ORDER BY
             CASE verdict WHEN 'missing' THEN 0 WHEN 'thin' THEN 1 ELSE 2 END, id`,
    db().sql`SELECT id, question, answer, source, created_at FROM facts WHERE standin_id = ${s.id} ORDER BY created_at DESC`,
    db().sql`SELECT body, question_count, created_at FROM briefings WHERE standin_id = ${s.id} ORDER BY created_at DESC LIMIT 1`,
  ]);
  return json({ standin: publicView(s), questions, gaps, facts, briefing: briefings[0] ?? null });
}

async function reply(s: Standin, req: Request) {
  const body = await req.json().catch(() => ({}));
  const id = Number(body.questionId);
  const text = clip(body.reply, 1200);
  if (!Number.isInteger(id) || !text) return fail("Write a reply.");
  const rows = await db().sql<{ question: string }>`
    UPDATE questions SET owner_reply = ${text}, resolved_at = NOW()
    WHERE id = ${id} AND standin_id = ${s.id} RETURNING question`;
  if (!rows[0]) return fail("Question not found.", 404);
  // The reply becomes knowledge: the stand-in answers the next person who asks.
  await db().sql`INSERT INTO facts (standin_id, question, answer, source) VALUES (${s.id}, ${rows[0].question}, ${text}, 'reply')`;
  return json({ ok: true });
}

async function patch(s: Standin, req: Request) {
  const body = await req.json().catch(() => ({}));
  const id = Number(body.gapId);
  const text = clip(body.answer, 1200);
  if (!Number.isInteger(id) || !text) return fail("Write the missing answer.");
  const rows = await db().sql<{ question: string }>`
    UPDATE gaps SET patched = TRUE WHERE id = ${id} AND standin_id = ${s.id} RETURNING question`;
  if (!rows[0]) return fail("Gap not found.", 404);
  await db().sql`INSERT INTO facts (standin_id, question, answer, source) VALUES (${s.id}, ${rows[0].question}, ${text}, 'patch')`;
  return json({ ok: true });
}

async function restress(s: Standin, ip: string) {
  const blocked = await aiBudget(ip, `stress:${s.id}`, 6);
  if (blocked) return fail(blocked, 429);
  const facts = await db().sql<{ question: string; answer: string }>`SELECT question, answer FROM facts WHERE standin_id = ${s.id}`;
  const enriched: Handoff = facts.length
    ? { ...s.handoff, sections: [...s.handoff.sections, { title: "Extra answers", cover: "", summary: "Answers added later by the owner", details: facts.map((f) => `${f.question} -> ${f.answer}`) }] }
    : s.handoff;
  const gaps = await stressTest(enriched, s.name, s.role);
  await db().sql`DELETE FROM gaps WHERE standin_id = ${s.id}`;
  for (const g of gaps) {
    await db().sql`INSERT INTO gaps (standin_id, question, verdict, why) VALUES (${s.id}, ${g.question}, ${g.verdict}, ${g.why})`;
  }
  return json({ ok: true });
}

async function briefing(s: Standin, ip: string) {
  const rows = await db().sql<{ asker: string; question: string; status: string; topic: string; created_at: Date; owner_reply: string | null }>`
    SELECT asker, question, status, topic, created_at, owner_reply FROM questions WHERE standin_id = ${s.id} ORDER BY created_at ASC LIMIT 150`;
  if (rows.length === 0) return fail("No questions yet. Your briefing appears once colleagues start asking.");
  const blocked = await aiBudget(ip, `brief:${s.id}`, 8);
  if (blocked) return fail(blocked, 429);
  const body = await welcomeBack({
    owner: s.name,
    handoff: s.handoff,
    questions: rows.map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString(), resolved: r.owner_reply !== null })),
  });
  await db().sql`INSERT INTO briefings (standin_id, body, question_count) VALUES (${s.id}, ${JSON.stringify(body)}::jsonb, ${rows.length})`;
  return json({ body, question_count: rows.length, created_at: new Date().toISOString() });
}

async function globalStats() {
  const [row] = await db().sql<{ standins: number; questions: number; handled: number; learned: number }>`
    SELECT (SELECT COUNT(*)::int FROM standins) AS standins,
           (SELECT COUNT(*)::int FROM questions) AS questions,
           (SELECT COUNT(*)::int FROM questions WHERE status = 'answered') AS handled,
           (SELECT COUNT(*)::int FROM facts) AS learned`;
  return json(row);
}

export default async (req: Request, context: Context) => {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const ip = context.ip || "unknown";
  try {
    if (parts[0] === "stats" && req.method === "GET") return await globalStats();
    if (parts[0] !== "standins") return fail("Not found", 404);
    if (parts.length === 1 && req.method === "POST") return await createStandin(req, ip);

    const s = parts[1] ? await load(parts[1]) : null;
    if (!s) return fail("This stand-in does not exist (or was deleted).", 404);
    const action = parts[2] ?? "";

    if (!action && req.method === "GET") return json({ standin: publicView(s), ...(await board(s)) });
    if (action === "ask" && req.method === "POST") return await ask(s, req, ip);

    if (!owns(s, req)) return fail("That desk key does not match this stand-in.", 403);
    if (action === "desk" && req.method === "GET") return await desk(s);
    if (action === "reply" && req.method === "POST") return await reply(s, req);
    if (action === "patch" && req.method === "POST") return await patch(s, req);
    if (action === "stress" && req.method === "POST") return await restress(s, ip);
    if (action === "briefing" && req.method === "POST") return await briefing(s, ip);
    if (!action && req.method === "DELETE") {
      if (s.is_demo) return fail("The demo stand-in can't be deleted.", 403);
      await db().sql`DELETE FROM standins WHERE id = ${s.id}`;
      return json({ ok: true });
    }
    return fail("Not found", 404);
  } catch (e) {
    console.error(e);
    return fail("Something went wrong on our side. Try again in a moment.", 500);
  }
};

export const config: Config = { path: ["/api/*"] };
