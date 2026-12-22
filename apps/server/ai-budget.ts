import { pool } from './db.js'
import { HttpError } from './auth.js'

// Reserve before every outbound request, including retries, across all instances.
type BudgetQuery = (sql: string, values: number[]) => Promise<{rowCount: number | null}>
export async function reserveAiRequest(limit: number, query: BudgetQuery = (sql, values) => pool.query(sql, values)) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10000000) throw Error('Invalid AI request limit')
  const result = await query(`INSERT INTO ai_daily_usage(utc_day,requests)
    VALUES((now() AT TIME ZONE 'UTC')::date,1)
    ON CONFLICT(utc_day) DO UPDATE SET requests=ai_daily_usage.requests+1
    WHERE ai_daily_usage.requests<$1 RETURNING requests`, [limit])
  if (!result.rowCount) throw new HttpError(503, 'AI daily request limit reached. Please retry later.')
}
