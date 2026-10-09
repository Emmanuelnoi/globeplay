// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { COUNTRY_IDENTITIES } from "@/lib/countries/country-identities";
import { completedCloudSessionSchema, readModernQuiz } from "./modern-records";

describe(
  "modern model and optional bridge",
  { concurrent: false, shuffle: false },
  () => {
    let db: PGlite;
    const a = "11111111-1111-4111-8111-111111111111",
      b = "22222222-2222-4222-8222-222222222222";
    const quizId = "33333333-3333-4333-8333-333333333333";
    const eventId = "44444444-4444-4444-8444-444444444444";
    const time = "2026-10-02T12:00:00Z";
    const session = {
      schemaVersion: 1,
      id: quizId,
      data: {
        id: quizId,
        configuration: {
          mode: "capital-match",
          difficulty: "easy",
          questionCount: 1,
          seed: "fixture",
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
        startTime: time,
        endTime: time,
      },
    };
    async function actor(id: string | null, role = "authenticated") {
      await db.exec(`reset role; set role ${role}`);
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id ?? "",
      ]);
    }
    async function save(key = "quiz:first", value: unknown = session) {
      return db.query(
        "select public.globeplay_save_quiz($1,$2::jsonb,'countries-v1','quiz-v1') receipt",
        [key, JSON.stringify(value)],
      );
    }
    beforeAll(async () => {
      db = new PGlite();
      await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated,anon;
    grant execute on function auth.uid() to authenticated,anon;
    insert into auth.users values ('${a}'),('${b}');`);
      for (const file of [
        "202610020001_modern_progress.sql",
        "202610020002_country_catalog.sql",
      ])
        await db.exec(await readFile(`supabase/migrations/${file}`, "utf8"));
    }, 30_000);
    afterAll(async () => {
      await db.close();
    });

    it("installs independently of all Angular tables and seeds the canonical identity registry", async () => {
      const result = await db.query<{ country_id: string; alpha2: string }>(
        "select country_id,alpha2 from public.globeplay_country_catalog order by country_id",
      );
      expect(result.rows).toEqual(
        COUNTRY_IDENTITIES.map((c) => ({
          country_id: c.id,
          alpha2: c.alpha2,
        })).sort((x, y) => x.country_id.localeCompare(y.country_id)),
      );
      await actor(a);
      await save();
      await save();
      expect(
        (await db.query("select * from globeplay_quizzes")).rows,
      ).toHaveLength(1);
      expect(
        (await db.query("select * from globeplay_delivery_receipts")).rows,
      ).toHaveLength(1);
    });
    it("preserves rich snapshots and rejects completed-history/key conflicts atomically", async () => {
      await actor(a);
      const changed = structuredClone(session);
      changed.data.finalScore = 1;
      changed.data.results[0].pointsEarned = 1;
      await expect(save("quiz:first", changed)).rejects.toThrow(/key conflict/);
      await expect(save("different-key", changed)).rejects.toThrow(
        /history retained/,
      );
      const result = await db.query<{ record: { session: typeof session } }>(
        "select record from globeplay_quizzes",
      );
      expect(result.rows[0].record.session).toEqual(session);
      expect(
        (await db.query("select * from globeplay_delivery_receipts")).rows,
      ).toHaveLength(1);
    });
    it("rejects wrong JSON types and missing question fields before saving or acknowledging", async () => {
      await actor(a);
      const mutations = [
        (s: typeof session) => Object.assign(s, { schemaVersion: "1" }),
        (s: typeof session) => {
          s.id = s.data.id = "bbbbbbbb-bbbb-9bbb-8bbb-bbbbbbbbbbbb";
        },
        (s: typeof session) => Object.assign(s.data, { completed: "true" }),
        (s: typeof session) => Object.assign(s.data, { finalScore: "100" }),
        (s: typeof session) => Object.assign(s.data, { bestStreak: 1.5 }),
        (s: typeof session) =>
          Object.assign(s.data.configuration, { questionCount: "1" }),
        (s: typeof session) =>
          Object.assign(s.data.configuration, { seed: 123 }),
        (s: typeof session) =>
          Reflect.deleteProperty(s.data.questions[0], "type"),
        (s: typeof session) =>
          Object.assign(s.data.questions[0], { type: "unsupported" }),
        (s: typeof session) => Object.assign(s.data.questions[0], { id: 1 }),
        (s: typeof session) =>
          Object.assign(s.data.questions[0], { choices: [1] }),
        (s: typeof session) =>
          Object.assign(s.data.questions[0], { metadata: [] }),
        (s: typeof session) =>
          Object.assign(s.data.results[0], { streakAtTime: 1.5 }),
        (s: typeof session) => Object.assign(s.data, { startTime: "today" }),
      ];
      for (const [index, mutate] of mutations.entries()) {
        const invalid = structuredClone(session);
        invalid.id = invalid.data.id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
        mutate(invalid);
        expect(completedCloudSessionSchema.safeParse(invalid).success).toBe(
          false,
        );
        await expect(save(`invalid-type:${index}`, invalid)).rejects.toThrow();
      }
      expect(
        (
          await db.query(
            "select * from globeplay_quizzes where quiz_id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'",
          )
        ).rows,
      ).toHaveLength(0);
      expect(
        (
          await db.query(
            "select * from globeplay_delivery_receipts where delivery_key like 'invalid-type:%'",
          )
        ).rows,
      ).toHaveLength(0);
    });
    it("counts uniquely identified discovery events once and rejects altered replays", async () => {
      await actor(a);
      const sql =
        "select public.globeplay_record_discovery($1::uuid,'FRA',$2,$3::timestamptz)";
      await db.query(sql, [eventId, "search", time]);
      await db.query(sql, [eventId, "search", time]);
      await expect(db.query(sql, [eventId, "quiz", time])).rejects.toThrow(
        /conflict/,
      );
      expect(
        (
          await db.query<{ event_count: number }>(
            "select event_count from globeplay_discoveries",
          )
        ).rows[0].event_count,
      ).toBe(1);
    });
    it("enforces real PostgreSQL A/B/anonymous reads, RPC scope and no direct mutation grants", async () => {
      await actor(b);
      for (const table of [
        "globeplay_quizzes",
        "globeplay_discoveries",
        "globeplay_discovery_events",
        "globeplay_delivery_receipts",
        "globeplay_migration_journal",
      ])
        expect(
          (await db.query(`select * from public.${table}`)).rows,
        ).toHaveLength(0);
      await expect(db.exec("delete from globeplay_quizzes")).rejects.toThrow(
        /permission denied/,
      );
      await expect(
        db.exec("update globeplay_quizzes set record='{}'"),
      ).rejects.toThrow(/permission denied/);
      await expect(
        db.exec(
          `insert into globeplay_quizzes(owner_id,quiz_id,record) values('${a}','${quizId}','{}')`,
        ),
      ).rejects.toThrow(/permission denied/);
      await save("b-quiz");
      expect(
        (
          await db.query<{ owner_id: string }>(
            "select owner_id from globeplay_quizzes",
          )
        ).rows.map((r) => r.owner_id),
      ).toEqual([b]);
      await actor(null, "anon");
      await expect(save()).rejects.toThrow(/permission denied/);
      await expect(db.exec("select * from globeplay_quizzes")).rejects.toThrow(
        /permission denied/,
      );
    });

    it("installs an optional bridge, imports history repeatably and preserves unknown details", async () => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub','',false)");
      // Isolated test fixtures, never the destructive legacy rebuild script.
      await db.exec(`create table public.quiz_sessions(id uuid primary key,user_id uuid not null,mode text,score integer,total_questions integer,correct_answers integer,incorrect_answers integer,best_streak integer,time_taken integer,completed boolean,start_time timestamptz,end_time timestamptz,results jsonb,created_at timestamptz default now());
    create table public.country_discoveries(id uuid primary key default gen_random_uuid(),user_id uuid not null,country_code text,country_name text,discovery_method text,first_discovered_at timestamptz,last_interacted_at timestamptz,interaction_count integer,unique(user_id,country_code));
    insert into country_discoveries(user_id,country_code,country_name,discovery_method,first_discovered_at,last_interacted_at,interaction_count) values('${a}','FR','France','search','${time}','${time}',3);
    insert into quiz_sessions(id,user_id,mode,score,total_questions,correct_answers,incorrect_answers,best_streak,time_taken,completed,start_time,end_time,results) values('99999999-9999-4999-8999-999999999999','${a}','capital-match',0,1,0,1,0,2,true,'${time}','${time}','[]');`);
      await db.exec(
        await readFile("supabase/bridges/install_angular_bridge.sql", "utf8"),
      );
      await db.exec(
        "select globeplay_private.import_angular_discovery(to_jsonb(d)) from country_discoveries d",
      );
      const result = await db.query<{
        legacy_count: number;
        event_count: number;
      }>(
        "select legacy_count,event_count from globeplay_discoveries where owner_id=$1",
        [a],
      );
      expect(result.rows[0]).toEqual({ legacy_count: 2, event_count: 1 });
      expect(
        (await db.query("select * from globeplay_migration_journal")).rows,
      ).toHaveLength(2);
      const legacy = await db.query<{
        record: {
          source: string;
          summary: { difficulty: null; questions: null; practice: null };
        };
      }>(
        "select record from globeplay_quizzes where quiz_id='99999999-9999-4999-8999-999999999999'",
      );
      expect(legacy.rows[0].record).toMatchObject({
        source: "legacy",
        summary: { difficulty: null, questions: null, practice: null },
      });
      await db.exec(
        "select globeplay_private.import_angular_quiz(to_jsonb(q)) from quiz_sessions q",
      );
    });
    it("bridges native results both ways without echoes, practice inflation or rich-data loss", async () => {
      await actor(a);
      const next = structuredClone(session);
      next.id = next.data.id = "55555555-5555-4555-8555-555555555555";
      await save("bridge:quiz", next);
      await db.exec("reset role");
      expect(
        (await db.query("select * from quiz_sessions where id=$1", [next.id]))
          .rows,
      ).toHaveLength(1);
      await db.exec(
        "update quiz_sessions set created_at=now() where id='55555555-5555-4555-8555-555555555555'",
      );
      await expect(
        db.exec(
          "update quiz_sessions set score=0 where id='55555555-5555-4555-8555-555555555555'",
        ),
      ).rejects.toThrow(/conflicts/);
      await actor(a);
      const practice = structuredClone(next);
      practice.id = practice.data.id = "66666666-6666-4666-8666-666666666666";
      practice.data.configuration.practice = true;
      await save("bridge:practice", practice);
      await db.exec("reset role");
      expect(
        (
          await db.query("select * from quiz_sessions where id=$1", [
            practice.id,
          ])
        ).rows,
      ).toHaveLength(0);
      await actor(a);
      await db.query(
        "select globeplay_record_discovery('77777777-7777-4777-8777-777777777777','FRA','quiz',$1::timestamptz)",
        [time],
      );
      await db.exec("reset role");
      expect(
        (
          await db.query<{ interaction_count: number }>(
            "select interaction_count from country_discoveries where user_id=$1",
            [a],
          )
        ).rows[0].interaction_count,
      ).toBe(4);
      expect(
        (
          await db.query<{ legacy_count: number; event_count: number }>(
            "select legacy_count,event_count from globeplay_discoveries where owner_id=$1",
            [a],
          )
        ).rows[0],
      ).toEqual({ legacy_count: 2, event_count: 2 });
    });
    it("accepts Angular zero-count reuploads without erasing known native or legacy details", async () => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub','',false)");
      const nativeId = "55555555-5555-4555-8555-555555555555";
      const legacyId = "99999999-9999-4999-8999-999999999999";
      const before = await db.query<{
        owner_id: string;
        quiz_id: string;
        model_version: number;
        record: unknown;
      }>(
        "select * from globeplay_quizzes where quiz_id in ($1,$2) order by quiz_id",
        [nativeId, legacyId],
      );
      await db.query(
        "update quiz_sessions set total_questions=0,created_at=now() where id in ($1,$2)",
        [nativeId, legacyId],
      );
      await db.query(
        "update quiz_sessions set total_questions=0 where id in ($1,$2)",
        [nativeId, legacyId],
      );
      const after = await db.query<{
        owner_id: string;
        quiz_id: string;
        model_version: number;
        record: unknown;
      }>(
        "select * from globeplay_quizzes where quiz_id in ($1,$2) order by quiz_id",
        [nativeId, legacyId],
      );
      expect(after.rows.map((r) => readModernQuiz(r, a))).toEqual(
        before.rows.map((r) => readModernQuiz(r, a)),
      );
      for (const id of [nativeId, legacyId]) {
        await expect(
          db.query("update quiz_sessions set total_questions=2 where id=$1", [
            id,
          ]),
        ).rejects.toThrow(/conflict/);
        await expect(
          db.query("update quiz_sessions set score=42 where id=$1", [id]),
        ).rejects.toThrow(/conflict/);
      }
      await db.query(
        "insert into quiz_sessions(id,user_id,mode,score,total_questions,correct_answers,incorrect_answers,best_streak,time_taken,completed,start_time,end_time,results) values('cccccccc-cccc-4ccc-8ccc-cccccccccccc',$1,'capital-match',0,0,0,1,0,2,true,$2,$2,'[]')",
        [a, time],
      );
      await db.exec(
        "update quiz_sessions set total_questions=1 where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'",
      );
      await db.exec(
        "update quiz_sessions set total_questions=0 where id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'",
      );
      expect(
        (
          await db.query<{ record: { summary: { questionCount: number } } }>(
            "select record from globeplay_quizzes where quiz_id='cccccccc-cccc-4ccc-8ccc-cccccccccccc'",
          )
        ).rows[0].record.summary.questionCount,
      ).toBe(1);
    });
    it("canonicalizes legacy Kosovo and refuses unknown country imports without losing source history", async () => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub','',false)");
      const insert =
        "insert into country_discoveries(user_id,country_code,country_name,discovery_method,first_discovered_at,last_interacted_at,interaction_count) values($1,$2,$3,'search',$4,$4,1)";
      await db.query(insert, [a, "UNK", "Kosovo", time]);
      expect(
        (
          await db.query(
            "select country_id from globeplay_discoveries where country_id='XKX'",
          )
        ).rows,
      ).toEqual([{ country_id: "XKX" }]);
      await expect(
        db.query(insert, [a, "ZZ", "Unknown", time]),
      ).rejects.toThrow(/Unknown legacy country/);
      expect(
        (
          await db.query(
            "select country_code from country_discoveries where country_code='UNK'",
          )
        ).rows,
      ).toHaveLength(1);
      await actor(a);
      await db.query(
        "select globeplay_record_discovery('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','CAN','search',$1::timestamptz)",
        [time],
      );
      await db.exec("reset role");
      expect(
        (
          await db.query(
            "select country_name from country_discoveries where country_code='CAN'",
          )
        ).rows,
      ).toEqual([{ country_name: "Canada" }]);
    });
    it("rolls back delivery acknowledgements when the Angular projection conflicts", async () => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub','',false)");
      await db.query(
        "insert into quiz_sessions(id,user_id,mode,score,total_questions,correct_answers,incorrect_answers,best_streak,time_taken,completed,start_time,end_time,results) values($1,$2,'capital-match',100,1,1,0,1,2,true,$3,$3,$4::jsonb)",
        [quizId, b, time, JSON.stringify(session.data.results)],
      );
      await actor(a);
      await expect(save("projection-conflict")).rejects.toThrow(
        /another account/,
      );
      expect(
        (
          await db.query(
            "select * from globeplay_delivery_receipts where delivery_key='projection-conflict'",
          )
        ).rows,
      ).toHaveLength(0);
    });
    it("rejects malformed snapshots at the database boundary without creating receipts", async () => {
      await actor(a);
      const invalid = structuredClone(session);
      invalid.data.results[0].questionId = "another-question";
      await expect(save("invalid-snapshot", invalid)).rejects.toThrow(
        /snapshot/,
      );
      expect(
        (
          await db.query(
            "select * from globeplay_delivery_receipts where delivery_key='invalid-snapshot'",
          )
        ).rows,
      ).toHaveLength(0);
    });
    it("executes read-only preflights without changing synthetic data and reports aggregate blockers", async () => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub','',false)");
      const before = (
        await db.query("select count(*) as count from globeplay_quizzes")
      ).rows;
      const schema = await db.exec(
        await readFile("supabase/preflight/schema_read_only.sql", "utf8"),
      );
      expect(JSON.stringify(schema)).toContain("READ ONLY PREFLIGHT");
      expect(
        schema
          .flatMap((result) => result.rows)
          .find((row) => "read_only" in row),
      ).toMatchObject({ read_only: "on" });
      const clean = await db.exec(
        await readFile("supabase/preflight/legacy_data_read_only.sql", "utf8"),
      );
      const quizAudit = clean
        .flatMap((result) => result.rows)
        .find((row) => "invalid_quiz_rows" in row);
      expect(quizAudit).toMatchObject({
        orphan_quizzes: 0,
        invalid_quiz_rows: 0,
      });
      const discoveryAudit = clean
        .flatMap((result) => result.rows)
        .find((row) => "unknown_country_rows" in row);
      expect(discoveryAudit).toMatchObject({
        unknown_country_rows: 0,
        orphan_discoveries: 0,
        invalid_discovery_rows: 0,
      });
      expect(JSON.stringify(clean)).not.toContain(a);
      expect(JSON.stringify(clean)).not.toContain("Paris");
      expect(
        (await db.query("select count(*) as count from globeplay_quizzes"))
          .rows,
      ).toEqual(before);
      // Bypass the optional bridge only in the isolated fixture to seed bad history.
      await db.exec(
        "update globeplay_private.angular_bridge_control set enabled=false",
      );
      await db.query(
        "insert into country_discoveries(user_id,country_code,country_name,discovery_method,first_discovered_at,last_interacted_at,interaction_count) values($1,'ZZ','Unknown','search',$2,$2,-1)",
        [a, time],
      );
      const invalid = await db.exec(
        await readFile("supabase/preflight/legacy_data_read_only.sql", "utf8"),
      );
      expect(
        invalid
          .flatMap((result) => result.rows)
          .find((row) => "unknown_country_rows" in row),
      ).toMatchObject({ unknown_country_rows: 1, invalid_discovery_rows: 1 });
      await db.exec(
        "delete from country_discoveries where country_code='ZZ'; update globeplay_private.angular_bridge_control set enabled=true",
      );
    });
    it("gates legacy statements before row locks and modern RPCs before entity locks", async () => {
      await db.exec("reset role");
      const triggers = await db.query<{ tgtype: number }>(
        "select tgtype::int from pg_trigger where tgname in ('globeplay_angular_quiz_write_gate','globeplay_angular_discovery_write_gate')",
      );
      expect(triggers.rows).toHaveLength(2);
      // BEFORE + INSERT + DELETE + UPDATE, without the ROW bit.
      expect(triggers.rows.every((t) => t.tgtype === 30)).toBe(true);
      for (const name of [
        "globeplay_save_quiz",
        "globeplay_record_discovery",
      ]) {
        const result = await db.query<{ body: string }>(
          "select prosrc body from pg_proc where proname=$1",
          [name],
        );
        expect(
          result.rows[0].body.indexOf("lock_progress_writes()"),
        ).toBeLessThan(result.rows[0].body.indexOf("pg_advisory_xact_lock"));
      }
    });
    it("hardens only legacy table permissions, preserves signed-in CRUD and rolls back inherited access", async () => {
      await db.exec(`reset role;
        alter table quiz_sessions enable row level security;
        alter table country_discoveries enable row level security;
        grant all on quiz_sessions,country_discoveries to anon,authenticated;
        create role backup_service;
        grant all on quiz_sessions,country_discoveries to backup_service;`);
      const script = await readFile(
        "supabase/preflight/harden_legacy_permissions.sql",
        "utf8",
      );
      await db.exec(script);
      const result = await db.query<{
        role_name: string;
        privilege: string;
        allowed: boolean;
      }>(
        `select r.role_name,p.privilege,has_table_privilege(r.role_name,'public.quiz_sessions',p.privilege) allowed
        from (values ('anon'),('authenticated'),('backup_service')) r(role_name)
        cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(privilege)`,
      );
      for (const row of result.rows)
        expect(row.allowed).toBe(
          row.role_name === "backup_service" ||
            (row.role_name === "authenticated" &&
              ["SELECT", "INSERT", "UPDATE", "DELETE"].includes(row.privilege)),
        );
      // Inherited privileges must not leave a misleading partial hardening.
      await db.exec(
        "grant backup_service to anon; grant trigger on quiz_sessions to authenticated",
      );
      await expect(db.exec(script)).rejects.toThrow(/inherited grants/);
      await db.exec("rollback; revoke backup_service from anon");
      expect(
        (
          await db.query<{ allowed: boolean }>(
            "select has_table_privilege('authenticated','quiz_sessions','TRIGGER') allowed",
          )
        ).rows[0].allowed,
      ).toBe(true);
      await db.exec(script);
    });
    it("retires the bridge without deleting old data or stopping modern writes", async () => {
      await db.exec(
        "reset role; update globeplay_private.angular_bridge_control set enabled=false",
      );
      await actor(a);
      const next = structuredClone(session);
      next.id = next.data.id = "88888888-8888-4888-8888-888888888888";
      await save("after-retirement", next);
      await db.exec("reset role");
      expect(
        (await db.query("select * from quiz_sessions where id=$1", [next.id]))
          .rows,
      ).toHaveLength(0);
      expect(
        (
          await db.query("select * from globeplay_quizzes where quiz_id=$1", [
            next.id,
          ])
        ).rows,
      ).toHaveLength(1);
      expect(
        (await db.query("select * from country_discoveries")).rows.length,
      ).toBeGreaterThan(0);
    });
  },
);
