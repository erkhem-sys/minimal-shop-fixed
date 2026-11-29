import pool from '../config/db.js'

// Сэргээхэд хамаарлын дараалал зөрчигдөхгүй байхын тулд (жишээ нь orders нь
// users-ийг, order_items нь orders/products-ийг заадаг) хүснэгтүүдийг энэ
// дарааллаар л дамп/сэргээх ёстой.
export const BACKUP_TABLES = ['users', 'products', 'reviews', 'settings', 'orders', 'order_items']

export async function dumpDatabase() {
  const dump = { generatedAt: new Date().toISOString(), tables: {} }

  for (const table of BACKUP_TABLES) {
    const result = await pool.query(`SELECT * FROM ${table} ORDER BY 1`)
    dump.tables[table] = result.rows
  }

  return dump
}
