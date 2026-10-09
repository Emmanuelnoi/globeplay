// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
it("read-only deployment review inventories indirect cascades/storage without modifying accounts", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
      insert into auth.users values ('11111111-1111-4111-8111-111111111111');
      create table public.profiles(id uuid primary key references auth.users(id) on delete cascade);
      create table public.quiz_sessions(id uuid primary key, user_id uuid references public.profiles(id) on delete cascade);
      create table public.custom_reference(id uuid primary key, user_id uuid references auth.users(id) on delete restrict);
      create schema storage; create table storage.objects(id int, owner_id text);
      insert into storage.objects values(1,'fixture-owner'),(2,null);`);
    await db.exec(
      await readFile(
        "supabase/migrations/202610020001_modern_progress.sql",
        "utf8",
      ),
    );
    const script = await readFile(
      "supabase/preflight/account_deletion_read_only.sql",
      "utf8",
    );
    const before = (await db.exec(script)).flatMap(
      (r) => r.rows as Record<string, unknown>[],
    );
    expect(before.find((r) => "auth_users_present" in r)).toMatchObject({
      auth_users_present: true,
      progress_gate_helper_present: true,
      deletion_gate_function_present: false,
    });
    expect(before.find((r) => r.table_name === "quiz_sessions")).toMatchObject({
      depth: 2,
      cascades_from_auth: true,
    });
    expect(
      before.find((r) => r.table_name === "custom_reference"),
    ).toMatchObject({ delete_action: "RESTRICT", cascades_from_auth: false });
    const objects = before.find((r) => "storage_objects" in r)!;
    expect(Number(objects.storage_objects)).toBe(2);
    expect(Number(objects.owned_storage_objects)).toBe(1);
    await db.exec(
      await readFile(
        "supabase/migrations/202610030001_account_deletion_gate.sql",
        "utf8",
      ),
    );
    const after = (await db.exec(script)).flatMap(
      (r) => r.rows as Record<string, unknown>[],
    );
    expect(after.find((r) => "auth_users_present" in r)).toMatchObject({
      deletion_gate_function_present: true,
    });
    expect(
      after.find((r) => r.trigger_name === "globeplay_account_deletion_gate"),
    ).toMatchObject({
      timing: "BEFORE",
      trigger_level: "STATEMENT",
      enabled_state: "O",
      security_definer: true,
    });
    expect(
      after.find((r) => "anon_can_execute_deletion_gate" in r),
    ).toMatchObject({
      anon_can_execute_deletion_gate: false,
      authenticated_can_execute_deletion_gate: false,
    });
    expect(
      Number(
        (await db.query<{ count: string }>("select count(*) from auth.users"))
          .rows[0].count,
      ),
    ).toBe(1);
    expect(
      Number(
        (
          await db.query<{ count: string }>(
            "select count(*) from storage.objects",
          )
        ).rows[0].count,
      ),
    ).toBe(2);
  } finally {
    await db.close();
  }
}, 30000);
it("installs a statement-before-row Auth deletion gate without deleting users and preserves other owners", async () => {
  const db = new PGlite();
  const a = "11111111-1111-4111-8111-111111111111",
    b = "22222222-2222-4222-8222-222222222222";
  try {
    await db.exec(
      `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; insert into auth.users values ('${a}'),('${b}');`,
    );
    await db.exec(
      await readFile(
        "supabase/migrations/202610020001_modern_progress.sql",
        "utf8",
      ),
    );
    await db.exec(
      await readFile(
        "supabase/migrations/202610030001_account_deletion_gate.sql",
        "utf8",
      ),
    );
    expect((await db.query("select * from auth.users")).rows).toHaveLength(2);
    const trigger = await db.query<{ type: number }>(
      "select tgtype::int type from pg_trigger where tgname='globeplay_account_deletion_gate'",
    );
    expect(trigger.rows[0].type).toBe(10); // BEFORE DELETE, statement (no ROW bit).
    await db.exec(
      `create table public.gate_calls(id int); create or replace function globeplay_private.lock_progress_writes() returns void language plpgsql set search_path=pg_catalog as $$ begin insert into public.gate_calls values(1); end $$; create function public.assert_gate() returns trigger language plpgsql as $$ begin if not exists(select 1 from public.gate_calls) then raise exception 'Gate too late'; end if; return old; end $$; create trigger assert_gate before delete on auth.users for each row execute function public.assert_gate();`,
    );
    await db.query(
      "insert into public.globeplay_quizzes(owner_id,quiz_id,record) values($1,$1,$3::jsonb),($2,$2,$4::jsonb)",
      [
        a,
        b,
        JSON.stringify({ id: a, source: "legacy" }),
        JSON.stringify({ id: b, source: "legacy" }),
      ],
    );
    await db.query("delete from auth.users where id=$1", [a]);
    expect((await db.query("select id from auth.users")).rows).toEqual([
      { id: b },
    ]);
    expect(
      (await db.query("select owner_id from globeplay_quizzes")).rows,
    ).toEqual([{ owner_id: b }]);
    await db.exec("set role authenticated");
    await expect(
      db.exec("select globeplay_private.lock_account_deletion()"),
    ).rejects.toThrow();
  } finally {
    await db.close();
  }
}, 30000);
