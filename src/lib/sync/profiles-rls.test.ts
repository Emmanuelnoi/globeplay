// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";

it("removes public profile access and enforces owner reads and writes", async () => {
  const db = new PGlite();
  const a = "11111111-1111-4111-8111-111111111111";
  const b = "22222222-2222-4222-8222-222222222222";
  const c = "33333333-3333-4333-8333-333333333333";
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      grant usage on schema auth, public to anon, authenticated, service_role;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create table public.profiles(id uuid primary key, email text, display_name text);
      insert into public.profiles values
        ('${a}', 'a@example.invalid', 'A'), ('${b}', 'b@example.invalid', 'B');
      alter table public.profiles enable row level security;
      create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
      create policy "Users can insert own profile" on public.profiles for insert with check (true);
      create policy "Users can update own profile" on public.profiles for update using (true);
      grant all on public.profiles to public, anon, authenticated, service_role;
      grant select(email), update(id) on public.profiles to public, anon, authenticated;
    `);
    const migration = await readFile(
      "supabase/migrations/202610220001_private_profiles.sql",
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration); // Safe to rerun; no data is removed.
    expect((await db.query("select * from public.profiles")).rows).toHaveLength(
      2,
    );

    await db.exec("set role anon");
    await expect(db.query("select * from public.profiles")).rejects.toThrow(
      /permission denied/,
    );
    await expect(db.query("select email from public.profiles")).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      db.query("insert into public.profiles(id) values ($1)", [c]),
    ).rejects.toThrow(/permission denied/);

    await db.exec("reset role; set role authenticated");
    expect((await db.query("select * from public.profiles")).rows).toEqual([]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      a,
    ]);
    expect((await db.query("select id from public.profiles")).rows).toEqual([
      { id: a },
    ]);
    expect(
      (await db.query("select * from public.profiles where id=$1", [b])).rows,
    ).toEqual([]);
    expect(
      (
        await db.query(
          "update public.profiles set display_name='Other' where id=$1 returning id",
          [b],
        )
      ).rows,
    ).toEqual([]);
    await expect(
      db.query("update public.profiles set id=$1 where id=$2", [c, a]),
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.query("insert into public.profiles(id) values ($1)", [c]),
    ).rejects.toThrow(/row-level security/);
    expect(
      (
        await db.query(
          "update public.profiles set display_name='Owner' where id=$1 returning display_name",
          [a],
        )
      ).rows,
    ).toEqual([{ display_name: "Owner" }]);
    await expect(
      db.query("delete from public.profiles where id=$1", [a]),
    ).rejects.toThrow(/permission denied/);
    await expect(db.exec("truncate public.profiles")).rejects.toThrow(
      /permission denied/,
    );
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      b,
    ]);
    expect((await db.query("select id from public.profiles")).rows).toEqual([
      { id: b },
    ]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      c,
    ]);
    await db.query(
      "insert into public.profiles(id,display_name) values ($1,'New owner')",
      [c],
    );
    expect((await db.query("select id from public.profiles")).rows).toEqual([
      { id: c },
    ]);
    await db.exec("reset role; set role service_role");
    expect(
      (await db.query("select id from public.profiles")).rows,
    ).toHaveLength(3);
  } finally {
    await db.close();
  }
}, 30000);
