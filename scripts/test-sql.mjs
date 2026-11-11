// Runs every migration and supabase/tests.sql in PGlite (Postgres in Node),
// on top of a small Supabase stand-in. Prints the pass/fail table and exits
// non-zero when a test fails. The acceptance run is still the one on the
// Supabase dev project (SPEC section 17, point 19).
//
//   npm run test:sql            run everything
//   npm run test:sql -- --all   also print passing rows

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const root = fileURLToPath(new URL('..', import.meta.url))
const showAll = process.argv.includes('--all')

async function runFile(db, path) {
  const sql = await readFile(path, 'utf8')
  try {
    return await db.exec(sql)
  } catch (error) {
    console.error(`\nLỗi khi chạy ${path}:\n${error.message}`)
    if (error.position) {
      const pos = Number(error.position)
      console.error(`... ${sql.slice(Math.max(0, pos - 200), pos)} <<< HERE >>> ${sql.slice(pos, pos + 80)} ...`)
    }
    process.exit(2)
  }
}

const db = new PGlite({ extensions: { pgcrypto } })
await runFile(db, join(root, 'scripts', 'pglite-supabase-stub.sql'))

const migrationsDir = join(root, 'supabase', 'migrations')
const migrations = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort()
for (const file of migrations) {
  await runFile(db, join(migrationsDir, file))
}
console.log(`Đã chạy ${migrations.length} migration.`)

// Run the migrations a second time: they must be safe to re-run except for
// the table definitions, so only re-run the files without "create table".
for (const file of migrations) {
  const sql = await readFile(join(migrationsDir, file), 'utf8')
  if (!/create table/i.test(sql)) await runFile(db, join(migrationsDir, file))
}

const results = await runFile(db, join(root, 'supabase', 'tests.sql'))
// The first row is the total; the rest are individual tests.
const rows = (results.at(-1)?.rows ?? []).filter((row) => row.rule !== 'TỔNG')
const failed = rows.filter((row) => row.result !== 'PASS')

for (const row of rows) {
  if (showAll || row.result !== 'PASS') {
    console.log(`${row.result.padEnd(4)} #${String(row.no).padStart(3)} [${row.rule}] ${row.test}${row.detail ? `\n          ${row.detail}` : ''}`)
  }
}
console.log(`\n${rows.length - failed.length}/${rows.length} test SQL qua.`)

// tests.sql promises to leave nothing behind. On this fresh database every
// table must therefore be empty again.
const leftovers = await db.query(`
  select (select count(*) from auth.users) + (select count(*) from public.profiles)
       + (select count(*) from public.shipments) + (select count(*) from public.ledger_blocks)
       + (select count(*) from public.integrity_checks) + (select count(*) from storage.objects) as n
`)
const leftoverCount = Number(leftovers.rows[0].n)
console.log(leftoverCount === 0 ? 'Không còn dữ liệu nào sau khi chạy test.' : `Còn sót ${leftoverCount} dòng dữ liệu sau khi chạy test!`)

process.exit(failed.length === 0 && rows.length > 0 && leftoverCount === 0 ? 0 : 1)
