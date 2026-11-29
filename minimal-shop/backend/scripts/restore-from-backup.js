// Нөөцлөлтийн имэйлээр ирсэн backup-YYYY-MM-DD.json файлаас өгөгдлийн
// сангаа сэргээх script. Зөвхөн ШИНЭ (хоосон) сан дээр ажиллуулна —
// `npm run migrate`-ийг эхлээд ажиллуулж хүснэгтүүдийг үүсгэсэн байх ёстой.
//
// Ажиллуулах: node scripts/restore-from-backup.js path/to/backup-2026-11-29.json

import fs from 'fs'
import pool from '../src/config/db.js'
import { BACKUP_TABLES } from '../src/utils/backup.js'

async function main() {
  const filePath = process.argv[2]
  if (!filePath) {
    console.error('Ашиглах заавар: node scripts/restore-from-backup.js path/to/backup.json')
    process.exit(1)
  }

  const dump = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  const client = await pool.connect()

  try {
    await client.query('BEGIN')

    for (const table of BACKUP_TABLES) {
      const rows = dump.tables?.[table] || []
      if (rows.length === 0) continue

      const columns = Object.keys(rows[0])
      const columnList = columns.join(', ')

      for (const row of rows) {
        const values = columns.map((col) => row[col])
        const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ')
        await client.query(
          `INSERT INTO ${table} (${columnList}) VALUES (${placeholders})
           ON CONFLICT DO NOTHING`,
          values
        )
      }

      // SERIAL багана ашигладаг хүснэгтүүдэд дараагийн auto-increment утгыг
      // сэргээсэн хамгийн том id-аас дээш болгож тохируулна.
      if (columns.includes('id')) {
        await client.query(
          `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1))`
        )
      }

      console.log(`${table}: ${rows.length} мөр сэргээгдлээ.`)
    }

    await client.query('COMMIT')
    console.log('✅ Сэргээлт амжилттай дууслаа.')
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('❌ Сэргээлт амжилтгүй боллоо:', err)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

main()
