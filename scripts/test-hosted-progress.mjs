// Real hosted API acceptance tests. Only explicitly identified EMPTY test accounts.
// No admin/service key, no persisted sessions, no automatic cleanup/deletion.
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { loadEnvFile } from "node:process";
import { createClient } from "@supabase/supabase-js";

loadEnvFile(".env.local");
const anonymousOnly = process.argv.includes("--anonymous-only");
if (!anonymousOnly) loadEnvFile(".env.hosted-tests.local");
let stage = "configuration";
const clients = [];
function check(value, label) {
  if (!value) throw new Error(label);
}
function client() {
  const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  check(
    url.protocol === "https:" &&
      /^[a-z0-9]+\.supabase\.co$/.test(url.hostname) &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password,
    "Expected hosted Supabase URL",
  );
  check(
    /^sb_publishable_[A-Za-z0-9_-]+$/.test(key),
    "Publishable key required",
  );
  const value = createClient(url.origin, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(15000) }),
    },
  });
  clients.push(value);
  return value;
}
async function success(promise) {
  const result = await promise;
  check(!result.error, "API operation rejected");
  return result.data;
}
async function denied(promise) {
  const result = await promise;
  check(
    result.error?.code === "42501",
    "Expected permission denial, not missing schema or network failure",
  );
}
async function conflict(promise) {
  const result = await promise;
  check(
    result.error?.code === "P0001",
    "Expected explicit immutable/key conflict",
  );
}
async function count(c, table, column, value) {
  let query = c.from(table).select("*", { count: "exact", head: true });
  if (column) query = query.eq(column, value);
  const result = await query;
  check(!result.error && Number.isInteger(result.count), "Count unavailable");
  return result.count;
}
const privateTables = [
  "globeplay_quizzes",
  "globeplay_discoveries",
  "globeplay_discovery_events",
  "globeplay_delivery_receipts",
  "globeplay_migration_journal",
];
const time = new Date().toISOString();
function quiz(practice = false) {
  const id = randomUUID();
  return {
    schemaVersion: 1,
    id,
    data: {
      id,
      configuration: {
        mode: "capital-match",
        difficulty: "easy",
        questionCount: 1,
        practice,
      },
      questions: [
        {
          id: "hosted-test-q1",
          type: "capital-match",
          prompt: "Capital of France?",
          correctAnswer: "Paris",
        },
      ],
      results: [
        {
          questionId: "hosted-test-q1",
          selectedAnswer: "Paris",
          correctAnswer: "Paris",
          isCorrect: true,
          timeSpent: 2,
          pointsEarned: 100,
          streakAtTime: 1,
        },
      ],
      finalScore: 100,
      bestStreak: 1,
      completed: true,
      startTime: time,
      endTime: time,
    },
  };
}
const save = (c, q, key) =>
  c.rpc("globeplay_save_quiz", {
    p_key: key,
    p_session: q,
    p_content_version: "hosted-test-v1",
    p_scoring_version: "quiz-v1",
  });
const discover = (c, event, country = "FRA") =>
  c.rpc("globeplay_record_discovery", {
    p_event_id: event,
    p_country_id: country,
    p_source: "search",
    p_occurred_at: time,
  });
try {
  const anon = client();
  stage = "anonymous isolation";
  for (const table of [
    ...privateTables,
    "globeplay_country_catalog",
    "quiz_sessions",
    "country_discoveries",
  ])
    await denied(anon.from(table).select("*").limit(1));
  await denied(save(anon, quiz(), `hosted-test:${randomUUID()}`));
  await denied(discover(anon, randomUUID()));
  console.log(
    "PASS: unauthenticated API cannot read progress/catalog or execute write RPCs.",
  );
  if (anonymousOnly) {
    console.log(
      "Signed-in and concurrent tests NOT RUN: dedicated account credentials are required.",
    );
  } else {
    check(
      process.env.HOSTED_TEST_CONFIRM === "EMPTY_TEST_ACCOUNTS_ONLY",
      "Test-account consent required",
    );
    stage = "test account authentication";
    const accounts = [];
    for (const letter of ["A", "B"]) {
      const c = client();
      const email = process.env[`HOSTED_TEST_${letter}_EMAIL`];
      const password = process.env[`HOSTED_TEST_${letter}_PASSWORD`];
      const expected = process.env[`HOSTED_TEST_${letter}_USER_ID`];
      check(
        email && password && /^[0-9a-f-]{36}$/i.test(expected ?? ""),
        "Test credentials incomplete",
      );
      await success(c.auth.signInWithPassword({ email, password }));
      const verified = await success(c.auth.getUser());
      check(
        verified.user.id === expected,
        "Signed-in account does not match approved test ID",
      );
      accounts.push({ c, id: expected });
    }
    const [a, b] = accounts;
    check(a.id !== b.id, "Two distinct accounts required");
    stage = "empty-account safety check";
    for (const account of accounts) {
      for (const table of [
        ...privateTables,
        "quiz_sessions",
        "country_discoveries",
      ])
        check(
          (await count(account.c, table)) === 0,
          "Account is not empty or RLS exposes other history; no test writes permitted",
        );
      check(
        (await count(account.c, "globeplay_country_catalog")) === 239,
        "Country catalog mismatch",
      );
    }
    const qa = quiz();
    const qb = quiz(true);
    const key = `hosted-test:${randomUUID()}`;
    stage = "native quiz and retry";
    const receipt = await success(save(a.c, qa, key));
    check(
      receipt.ownerId === a.id && receipt.deliveryKey === key,
      "Receipt owner/key mismatch",
    );
    await success(save(a.c, qa, key));
    await success(save(b.c, qb, `hosted-test:${randomUUID()}`));
    check(
      (await count(a.c, "globeplay_quizzes")) === 1 &&
        (await count(b.c, "globeplay_quizzes")) === 1,
      "Quiz isolation/count mismatch",
    );
    check(
      (await count(a.c, "quiz_sessions")) === 1 &&
        (await count(b.c, "quiz_sessions")) === 0,
      "Quiz projection or practice isolation mismatch",
    );
    const changed = structuredClone(qa);
    changed.data.questions[0].prompt = "Changed test prompt";
    await conflict(save(a.c, changed, key));
    stage = "cross-account isolation";
    for (const [actor, other] of [
      [a, b],
      [b, a],
    ]) {
      for (const table of privateTables)
        check(
          (await count(actor.c, table, "owner_id", other.id)) === 0,
          "Cross-account modern read exposed",
        );
      for (const table of ["quiz_sessions", "country_discoveries"])
        check(
          (await count(actor.c, table, "user_id", other.id)) === 0,
          "Cross-account legacy read exposed",
        );
      const response = await success(
        actor.c
          .from("quiz_sessions")
          .update({ score: 0 })
          .eq("user_id", other.id)
          .select("id"),
      );
      check(response.length === 0, "Cross-account legacy update succeeded");
    }
    await denied(
      a.c
        .from("globeplay_quizzes")
        .insert({ owner_id: b.id, quiz_id: randomUUID(), record: {} }),
    );
    await denied(
      a.c.from("quiz_sessions").insert({
        id: randomUUID(),
        user_id: b.id,
        mode: "capital-match",
        score: 0,
        total_questions: 0,
        correct_answers: 0,
        incorrect_answers: 0,
        best_streak: 0,
        completed: false,
        start_time: time,
        results: [],
      }),
    );
    console.log(
      "PASS: signed-in A/B isolation, direct-write restrictions, quiz retry and practice projection.",
    );

    stage = "legacy discovery import";
    await success(
      a.c.from("country_discoveries").insert({
        user_id: a.id,
        country_code: "FRA",
        country_name: "France",
        discovery_method: "search",
        first_discovered_at: time,
        last_interacted_at: time,
        interaction_count: 1,
      }),
    );
    stage = "overlapping API writes";
    const legacyQuiz = () =>
      a.c
        .from("quiz_sessions")
        .update({ total_questions: 0 })
        .eq("id", qa.id)
        .select("id");
    const legacyDiscovery = () =>
      a.c
        .from("country_discoveries")
        .update({ country_name: "France" })
        .eq("user_id", a.id)
        .eq("country_code", "FRA")
        .select("id");
    const events = [randomUUID(), randomUUID()];
    // HTTP submission order is not a deterministic database lock schedule.
    // The local multi-connection PostgreSQL test supplies that stronger check.
    for (let i = 0; i < 2; i++) {
      const jobs = [
        () => legacyQuiz(),
        () => save(a.c, qa, key),
        () => legacyDiscovery(),
        () => discover(a.c, events[i]),
        () => discover(a.c, events[i]),
      ];
      if (i === 1) jobs.reverse();
      const results = await Promise.all(jobs.map((job) => job()));
      check(
        results.every((r) => !r.error),
        "Overlapping write failed; review without auto-retry",
      );
    }
    await conflict(discover(a.c, events[0], "CAN"));
    const modern = await success(
      a.c
        .from("globeplay_discoveries")
        .select("legacy_count,event_count")
        .eq("country_id", "FRA")
        .single(),
    );
    const legacy = await success(
      a.c
        .from("country_discoveries")
        .select("interaction_count")
        .eq("country_code", "FRA")
        .single(),
    );
    check(
      modern.legacy_count === 1 &&
        modern.event_count === 2 &&
        legacy.interaction_count === 3,
      "Discovery event retry/count mismatch",
    );
    const native = await success(
      a.c
        .from("globeplay_quizzes")
        .select("record")
        .eq("quiz_id", qa.id)
        .single(),
    );
    check(
      native.record.source === "native" &&
        isDeepStrictEqual(native.record.session, qa),
      "Quiz native snapshot changed",
    );
    check(
      (await count(a.c, "globeplay_discovery_events")) === 2 &&
        (await count(a.c, "globeplay_delivery_receipts")) === 3,
      "Unexpected durable counts",
    );
    for (const table of privateTables)
      check(
        (await count(b.c, table, "owner_id", a.id)) === 0,
        "Final cross-account read exposed",
      );
    console.log(
      "PASS: overlapping legacy/modern API writes in both submission orders; 2 exact native events, 3 total interactions, native quiz preserved.",
    );
    console.log(
      "Synthetic records remain ONLY in the two designated accounts. Do not reuse this runner on those populated accounts. Cleanup requires separate approval. App uploads remain disabled.",
    );
  }
} catch {
  // Never print Supabase error bodies, emails, passwords, session tokens or rows.
  console.error(
    `FAIL at ${stage}. Sensitive error details suppressed; no automated cleanup. Hosted acceptance is NOT approved.`,
  );
  process.exitCode = 1;
} finally {
  for (const c of clients) c.auth.stopAutoRefresh();
}
