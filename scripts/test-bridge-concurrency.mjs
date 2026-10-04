// Disposable local PostgreSQL only: no ports, network, credentials or live data.
import { spawn, execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const container = `globeplay-bridge-test-${process.pid}`;
const image = "public.ecr.aws/supabase/postgres:17.11.0.002";
const owner = "11111111-1111-4111-8111-111111111111";
const run = (args, input) =>
  execFileSync("docker", args, {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
const args = [
  "exec",
  "-i",
  container,
  "psql",
  "-h",
  "/tmp",
  "-U",
  "postgres",
  "-d",
  "postgres",
  "-At",
  "-v",
  "ON_ERROR_STOP=1",
];
const sql = (input) => run(args, input);
const pause = () => new Promise((resolve) => setTimeout(resolve, 100));
async function until(check) {
  const deadline = Date.now() + 15000;
  while (!(await check())) {
    if (Date.now() > deadline)
      throw new Error("Local concurrency check timed out");
    await pause();
  }
}
function session() {
  const child = spawn("docker", args, { stdio: ["pipe", "pipe", "pipe"] });
  let output = "";
  let failure = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    failure += chunk;
  });
  const done = new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (code) =>
      code === 0 ? resolve(output) : reject(new Error(failure)),
    );
  });
  // Attach immediately so a failed subprocess cannot become an unhandled rejection.
  done.catch(() => {});
  return { child, done, output: () => output };
}
const modern = (id) =>
  `select public.globeplay_record_discovery('${id}','FRA','search','2026-10-03T12:00:00Z');`;
const angular =
  "update country_discoveries set interaction_count=interaction_count+1 where country_code='FRA';";
let started = false;
try {
  run([
    "run",
    "--detach",
    "--rm",
    "--network",
    "none",
    "--name",
    container,
    "--user",
    "postgres",
    "--entrypoint",
    "bash",
    image,
    "-c",
    "initdb -D /tmp/globeplay-pg --auth=trust >/tmp/init.log && exec postgres -D /tmp/globeplay-pg -k /tmp -c listen_addresses=''",
  ]);
  started = true;
  await until(() => {
    try {
      return sql("select 1;").trim() === "1";
    } catch {
      return false;
    }
  });
  sql(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
    insert into auth.users values('${owner}');
    create table quiz_sessions(id uuid primary key,user_id uuid not null,mode text,score integer,total_questions integer,correct_answers integer,incorrect_answers integer,best_streak integer,time_taken integer,completed boolean,start_time timestamptz,end_time timestamptz,results jsonb);
    insert into quiz_sessions values('99999999-9999-4999-8999-999999999999','${owner}','capital-match',0,1,0,1,0,2,true,'2026-10-02T12:00:00Z','2026-10-02T12:00:02Z','[]');
    create table country_discoveries(id uuid primary key default gen_random_uuid(),user_id uuid not null,country_code text,country_name text,discovery_method text,first_discovered_at timestamptz,last_interacted_at timestamptz,interaction_count integer,unique(user_id,country_code));
    insert into country_discoveries(user_id,country_code,country_name,discovery_method,first_discovered_at,last_interacted_at,interaction_count)
      values('${owner}','FRA','France','search','2026-10-02','2026-10-02',3);
    alter table quiz_sessions enable row level security;
    alter table country_discoveries enable row level security;
    create policy own on country_discoveries to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    create policy own on quiz_sessions to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
    grant all on quiz_sessions,country_discoveries to anon,authenticated;`);
  for (const file of [
    "supabase/migrations/202610020001_modern_progress.sql",
    "supabase/migrations/202610020002_country_catalog.sql",
    "supabase/bridges/install_angular_bridge.sql",
    "supabase/preflight/harden_legacy_permissions.sql",
  ])
    sql(await readFile(file, "utf8"));
  const deploymentAudit = sql(
    await readFile(
      "supabase/preflight/deployment_verify_read_only.sql",
      "utf8",
    ),
  ).trim();
  if (
    deploymentAudit !==
    "BEGIN\nSET\nSET\n1|1|1|1|239|0|0\n0\n0\n0|0|0|0\n6\n4\nt\n1\nROLLBACK"
  )
    throw new Error("Read-only deployment audit failed on the fresh fixture");
  const identity = `set role authenticated; select set_config('request.jwt.claim.sub','${owner}',false);`;
  const quizId = "44444444-4444-4444-8444-444444444444";
  const quiz = {
    schemaVersion: 1,
    id: quizId,
    data: {
      id: quizId,
      configuration: {
        mode: "capital-match",
        difficulty: "easy",
        questionCount: 1,
        practice: false,
      },
      questions: [
        {
          id: "q1",
          type: "capital-match",
          prompt: "Capital of France?",
          correctAnswer: "Paris",
        },
      ],
      results: [
        {
          questionId: "q1",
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
      startTime: "2026-10-03T12:00:00Z",
      endTime: "2026-10-03T12:00:02Z",
    },
  };
  const saveQuiz = (key) =>
    `select globeplay_save_quiz('${key}','${JSON.stringify(quiz)}'::jsonb,'countries-v1','quiz-v1');`;
  sql(`${identity} ${saveQuiz("quiz:seed")}`);
  const angularQuiz = `update quiz_sessions set score=score where id='${quizId}';`;
  for (const [firstWrite, secondWrite] of [
    [angular, modern("22222222-2222-4222-8222-222222222222")],
    [modern("33333333-3333-4333-8333-333333333333"), angular],
    [angularQuiz, saveQuiz("quiz:angular-first")],
    [saveQuiz("quiz:modern-first"), angularQuiz],
  ]) {
    const first = session();
    const second = session();
    try {
      first.child.stdin.write(
        `set statement_timeout='12s'; begin; ${identity} ${firstWrite} select 'GATE_HELD';\n`,
      );
      await until(() => first.output().includes("GATE_HELD"));
      second.child.stdin.end(
        `set statement_timeout='12s'; ${identity} ${secondWrite}`,
      );
      await until(
        () =>
          sql(
            "select count(*) from pg_stat_activity where wait_event_type='Lock' and lower(wait_event)='advisory';",
          ).trim() === "1",
      );
      first.child.stdin.end("commit;\n");
      await Promise.all([first.done, second.done]);
    } finally {
      first.child.stdin.destroy();
      second.child.stdin.destroy();
      first.child.kill();
      second.child.kill();
    }
  }
  const totals = sql(
    "select legacy_count+event_count, event_count, (select interaction_count from country_discoveries where country_code='FRA') from globeplay_discoveries where country_id='FRA';",
  ).trim();
  if (totals !== "7|2|7") throw new Error("Concurrent counts diverged");
  if (
    sql(
      "select count(*) from globeplay_quizzes where record->>'source'='native' and record#>>'{session,data,finalScore}'='100';",
    ).trim() !== "1"
  )
    throw new Error("Concurrent quiz writes changed native history");
  // Add real legacy Auth cascades and the proposed gate only inside this
  // disposable fixture. Both deletion attempts roll back; no live project exists.
  sql(`alter table quiz_sessions add foreign key(user_id) references auth.users(id) on delete cascade;
    alter table country_discoveries add foreign key(user_id) references auth.users(id) on delete cascade;`);
  sql(
    await readFile(
      "supabase/migrations/202610030001_account_deletion_gate.sql",
      "utf8",
    ),
  );
  for (const deletingFirst of [false, true]) {
    const first = session(),
      second = session();
    const eventId = deletingFirst
      ? "66666666-6666-4666-8666-666666666666"
      : "55555555-5555-4555-8555-555555555555";
    try {
      first.child.stdin.write(
        `set statement_timeout='12s'; begin; ${deletingFirst ? `delete from auth.users where id='${owner}';` : `${identity} ${modern(eventId)}`} select 'DELETE_GATE_HELD';\n`,
      );
      await until(() => first.output().includes("DELETE_GATE_HELD"));
      second.child.stdin.end(
        `set statement_timeout='12s'; ${deletingFirst ? `${identity} ${modern(eventId)}` : `begin; delete from auth.users where id='${owner}'; rollback;`}`,
      );
      await until(
        () =>
          sql(
            "select count(*) from pg_stat_activity where wait_event_type='Lock' and lower(wait_event)='advisory';",
          ).trim() === "1",
      );
      first.child.stdin.end(deletingFirst ? "rollback;\n" : "commit;\n");
      await Promise.all([first.done, second.done]);
    } finally {
      first.child.stdin.destroy();
      second.child.stdin.destroy();
      first.child.kill();
      second.child.kill();
    }
  }
  if (
    sql(`select count(*) from auth.users where id='${owner}';`).trim() !==
      "1" ||
    sql(
      "select legacy_count+event_count, event_count from globeplay_discoveries where country_id='FRA';",
    ).trim() !== "9|4"
  )
    throw new Error(
      "Auth cascade rollback/concurrent event preservation failed",
    );
  console.log(
    "PASS: bridge quiz/discovery writes and Auth deletion cascades in both lock orders wait at the shared gate without deadlock. Deletion rollbacks preserve the user/history; exactly 9 interactions / 4 native events remain. Scoped permissions applied successfully.",
  );
} finally {
  if (started) run(["stop", "--time", "5", container]);
}
