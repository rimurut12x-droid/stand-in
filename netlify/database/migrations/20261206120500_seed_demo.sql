-- Demo stand-in so judges and visitors can try the app without writing a handoff.
-- Fictional person and company. Desk key for the demo is "demo".
INSERT INTO standins (slug, admin_hash, name, role, away_from, away_to, raw_notes, handoff, is_demo)
VALUES (
  'robin-demo',
  '2a97516c354b68848cdbd8f54a226a0a55b21ed138e207ad6c5cbb9c00aa5aea',
  'Robin Vale',
  'Platform engineer, Larkspur Payments',
  '2026-12-04',
  '2027-01-04',
  'Demo stand-in (fictional).',
  $json${
    "headline": "On leave until Jan 4. Most things can wait; here is what can't.",
    "sections": [
      {
        "title": "Holiday code freeze",
        "cover": "Priya Shah",
        "summary": "Freeze runs Dec 19 to Jan 3. Only hotfixes ship, and Priya approves each one.",
        "details": [
          "Hotfix PRs need the label 'freeze-exception' plus Priya's approval.",
          "The deploy button in #deploys is locked; Priya and Marco can unlock it.",
          "Feature flags may still be flipped, but log every change in #ops-log."
        ]
      },
      {
        "title": "Billing migration (Stripe v3 webhooks)",
        "cover": "Marco Ruiz",
        "summary": "Paused at 70%. EU accounts are migrated, US accounts are not. Do not resume during the freeze.",
        "details": [
          "Status board: Notion page 'Billing v3 cutover'.",
          "If an EU invoice looks wrong, check the 'webhook_v3_failures' dashboard first.",
          "Marco owns rollback; the runbook is in the repo under docs/billing-rollback.md."
        ]
      },
      {
        "title": "On-call and incidents",
        "cover": "Rotation in PagerDuty",
        "summary": "Robin is removed from the rotation. Dana covers Dec 18 to 27, then Marco Dec 28 to Jan 4.",
        "details": [
          "Sev1: page the on-call, then post in #incident with the template pinned there.",
          "The database failover drill scheduled for Dec 22 is cancelled.",
          "Status page access: on-call has it; ask Dana for the login, never share it in chat."
        ]
      },
      {
        "title": "Weekly infra cost report",
        "cover": "Automated",
        "summary": "The report posts itself every Monday at 09:00 UTC to #infra-costs.",
        "details": [
          "If it doesn't post, the job is 'cost-report' in the scheduler; re-run it once.",
          "Spikes over 20% week over week: tag Marco, not finance."
        ]
      },
      {
        "title": "New hire onboarding (Sam)",
        "cover": "Dana Kim",
        "summary": "Sam starts Jan 5. Laptop is ordered; accounts are not created yet.",
        "details": [
          "Dana creates the GitHub and cloud accounts on Jan 2.",
          "The onboarding checklist is the 'Platform onboarding' doc, steps 1 to 12."
        ]
      }
    ],
    "contacts": [
      { "name": "Priya Shah", "covers": "Code freeze approvals and hotfixes" },
      { "name": "Marco Ruiz", "covers": "Billing migration, rollback, cost spikes, on-call Dec 28 to Jan 4" },
      { "name": "Dana Kim", "covers": "On-call Dec 18 to 27, Sam's onboarding" }
    ],
    "do_not_touch": [
      "Do not resume the US billing migration before Jan 5.",
      "Do not rotate the payments API keys during the freeze.",
      "Do not merge the Terraform 'network-v2' branch."
    ],
    "emergency": "Page the PagerDuty on-call. Only call Robin if a Sev1 lasts longer than 2 hours and touches billing."
  }$json$::jsonb,
  TRUE
);

INSERT INTO gaps (standin_id, question, verdict, why, patched)
SELECT id, q, v, w, p FROM standins,
  (VALUES
    ('Who can approve a hotfix during the freeze if Priya is out sick?', 'missing', 'Only Priya is named as approver; there is no backup.', FALSE),
    ('A customer says an EU invoice was charged twice. What do I do?', 'thin', 'The handoff points to a dashboard but not to who can issue refunds.', FALSE),
    ('Where is the billing rollback runbook?', 'covered', 'docs/billing-rollback.md, owned by Marco.', FALSE),
    ('Can I flip the new checkout feature flag for a demo?', 'covered', 'Flags are allowed during the freeze if logged in #ops-log.', FALSE),
    ('What happens if the Monday cost report job fails twice?', 'thin', 'It says re-run once, but not who to tell after a second failure.', FALSE),
    ('Who gives Sam access to the staging database on day one?', 'missing', 'Accounts are covered, staging DB access is not mentioned.', FALSE)
  ) AS g(q, v, w, p)
WHERE slug = 'robin-demo';

INSERT INTO questions (standin_id, asker, question, answer, status, topic, owner_reply, created_at, resolved_at)
SELECT id, a, q, ans, st, t, r, NOW() - (h || ' hours')::interval, CASE WHEN r IS NULL THEN NULL ELSE NOW() - ((h - 2) || ' hours')::interval END
FROM standins,
  (VALUES
    ('Lena', 'Can I ship a one-line copy fix on the pricing page during the freeze?', 'Only hotfixes ship during the freeze. If it is urgent, open a PR with the freeze-exception label and get Priya to approve it.', 'answered', 'Holiday code freeze', NULL, 140),
    ('Tom', 'Who is on call on Dec 24?', 'Dana Kim covers on-call from Dec 18 to 27, so Dana is on call on Dec 24.', 'answered', 'On-call and incidents', NULL, 132),
    ('Aisha', 'An EU customer got two invoices for December. Can we refund one?', 'Start with the webhook_v3_failures dashboard to see if a webhook fired twice. The handoff does not say who can issue refunds, so Robin will see this when back. Marco owns the billing migration in the meantime.', 'partial', 'Billing migration (Stripe v3 webhooks)', 'Refunds go through Support Ops (Jules) in the Stripe dashboard. Tag Marco if more than 3 customers are hit.', 118),
    ('Ben', 'What is the password for the status page?', 'I can''t share credentials. The on-call has status page access, so ask Dana for the login directly.', 'answered', 'On-call and incidents', NULL, 96),
    ('Lena', 'Is the Terraform network-v2 branch safe to merge? It has two approvals.', 'No. The handoff says not to merge the Terraform network-v2 branch while Robin is away.', 'answered', 'Other', NULL, 80),
    ('Priya', 'If I''m out sick, who can approve hotfixes?', 'The handoff only names you as the freeze approver, so there is no backup listed. Robin will see this question when back on Jan 4.', 'unknown', 'Holiday code freeze', NULL, 70),
    ('Tom', 'The cost report did not post on Monday. I re-ran it and it failed again. Now what?', 'The handoff says to re-run the cost-report job once, which you did. It does not say what to do after a second failure. Marco handles cost spikes, so he is the best person to ask now.', 'partial', 'Weekly infra cost report', NULL, 50),
    ('Dana', 'Does Sam need VPN access on day one, and who requests it?', 'The handoff covers GitHub and cloud accounts for Sam but not VPN access. Robin will see this question when back.', 'unknown', 'New hire onboarding (Sam)', NULL, 26)
  ) AS x(a, q, ans, st, t, r, h)
WHERE slug = 'robin-demo';

INSERT INTO facts (standin_id, question, answer, source)
SELECT id, 'An EU customer got two invoices for December. Can we refund one?', 'Refunds go through Support Ops (Jules) in the Stripe dashboard. Tag Marco if more than 3 customers are hit.', 'reply'
FROM standins WHERE slug = 'robin-demo';
