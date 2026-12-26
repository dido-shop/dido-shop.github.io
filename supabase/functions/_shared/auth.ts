import { CODES, fail, ok } from './envelope.ts'
import { allowRate, readRequestMeta } from './guard.ts'

export type StaffRole = 'admin' | 'confirmer'

export type StaffSession = {
  role: StaffRole
  id: string
  name: string
  username: string
}

type Json = Record<string, unknown>

type SupabaseAdmin = {
  from: (table: string) => any
  rpc: (fn: string, args?: Record<string, unknown>) => any
}

type StaffRow = {
  id: string
  name: string
  username: string
  password_hash: string
  role: string
  active: boolean
}

type SessionRow = {
  token: string
  staff_id: string
  expires_at: string
}

const SESSION_DAYS = 14

export function readBearerToken(req: Request): string {
  const header = req.headers.get('authorization') || req.headers.get('Authorization') || ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() : ''
}

export function publicSession(row: Pick<StaffRow, 'id' | 'name' | 'username' | 'role'>): StaffSession | null {
  if (row.role !== 'admin' && row.role !== 'confirmer') return null
  return {
    role: row.role,
    id: row.id,
    name: row.name,
    username: row.username,
  }
}

export async function loginStaff(body: Json, supabaseAdmin: SupabaseAdmin, req?: Request) {
  const username = String(body.username ?? '')
    .trim()
    .toLowerCase()
  const password = String(body.password ?? '')
  if (!username || !password) {
    return fail(CODES.validation, 'Username and password are required', 400)
  }

  const meta = req ? readRequestMeta(req) : { clientIp: '', forwardedFor: '', userAgent: '' }
  if (meta.clientIp) {
    const ipOk = await allowRate(supabaseAdmin, `login-ip:${meta.clientIp}`, 15 * 60, 20)
    if (!ipOk) return fail(CODES.conflict, 'Too many requests', 429)
  }
  const userOk = await allowRate(supabaseAdmin, `login-user:${username || 'unknown'}`, 15 * 60, 8)
  if (!userOk) return fail(CODES.conflict, 'Too many requests', 429)

  const staff = await authenticateStaff(supabaseAdmin, username, password)
  if (!staff) {
    return fail(CODES.unauthorized, 'Unauthorized', 401)
  }

  const session = publicSession(staff)
  if (!session) {
    return fail(CODES.unauthorized, 'Unauthorized', 401)
  }

  await supabaseAdmin.from('staff_sessions').delete().lt('expires_at', new Date().toISOString())

  const token = createToken()
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { error } = await supabaseAdmin.from('staff_sessions').insert({
    token,
    staff_id: staff.id,
    expires_at: expiresAt,
  })
  if (error) {
    return fail(CODES.server, error.message || 'Could not create session', 500)
  }

  await supabaseAdmin.from('staff').update({ last_login_at: new Date().toISOString() }).eq('id', staff.id)

  return ok({ token, session })
}

export async function lookupSession(token: string, supabaseAdmin: SupabaseAdmin): Promise<StaffSession | null> {
  const value = String(token || '').trim()
  if (!value) return null

  const { data, error } = await supabaseAdmin
    .from('staff_sessions')
    .select('token, staff_id, expires_at, staff:staff_id (id, name, username, role, active)')
    .eq('token', value)
    .maybeSingle()
  if (error) throw new Error(error.message || 'Could not read session')
  const session = data as (SessionRow & { staff?: Omit<StaffRow, 'password_hash'> | Omit<StaffRow, 'password_hash'>[] | null }) | null
  if (!session) return null

  if (new Date(session.expires_at).getTime() <= Date.now()) {
    await supabaseAdmin.from('staff_sessions').delete().eq('token', value)
    return null
  }

  const staffRow = Array.isArray(session.staff) ? session.staff[0] : session.staff
  if (!staffRow || staffRow.active === false) {
    await supabaseAdmin.from('staff_sessions').delete().eq('token', value)
    return null
  }

  return publicSession(staffRow)
}

export async function logoutStaff(token: string, supabaseAdmin: SupabaseAdmin, session?: StaffSession | null) {
  const value = String(token || '').trim()
  if (value) {
    const { error } = await supabaseAdmin.from('staff_sessions').delete().eq('token', value)
    if (error) return fail(CODES.server, error.message || 'Could not log out', 500)
    return ok({ loggedOut: true })
  }
  if (session?.id) {
    const { error } = await supabaseAdmin.from('staff_sessions').delete().eq('staff_id', session.id)
    if (error) return fail(CODES.server, error.message || 'Could not log out', 500)
    return ok({ loggedOut: true })
  }
  return fail(CODES.unauthorized, 'Unauthorized', 401)
}

export async function sessionAction(session: StaffSession | null) {
  if (!session) return fail(CODES.unauthorized, 'Unauthorized', 401)
  return ok({ session })
}

export async function hashPassword(password: string, supabaseAdmin?: SupabaseAdmin): Promise<string> {
  if (supabaseAdmin?.rpc) {
    const { data, error } = await supabaseAdmin.rpc('hash_staff_password', { p_password: password })
    if (!error && data) return String(data)
    if (error) throw new Error(error.message || 'Could not hash password')
  }
  const sqlHash = await hashWithSqlCrypt(password)
  if (sqlHash) return sqlHash
  const bcrypt = await loadBcrypt()
  return bcrypt.hash(password, 10)
}

export async function passwordMatches(password: string, passwordHash: string): Promise<boolean> {
  if (!password || !passwordHash) return false
  const sqlMatch = await matchWithSqlCrypt(password, passwordHash)
  if (sqlMatch != null) return sqlMatch
  const bcrypt = await loadBcrypt()
  return bcrypt.compare(password, passwordHash)
}

async function authenticateStaff(
  supabaseAdmin: SupabaseAdmin,
  username: string,
  password: string,
): Promise<Omit<StaffRow, 'password_hash'> | null> {
  if (supabaseAdmin?.rpc) {
    const { data, error } = await supabaseAdmin.rpc('verify_staff_login', {
      p_username: username,
      p_password: password,
    })
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data
      if (!row) return null
      return {
        id: String(row.id || ''),
        name: String(row.name || ''),
        username: String(row.username || ''),
        role: String(row.role || ''),
        active: row.active !== false,
      }
    }
  }

  const sqlStaff = await authenticateWithSqlCrypt(username, password)
  if (sqlStaff) return sqlStaff
  if (sqlStaff === null) return null

  const staff = await findStaffByUsername(supabaseAdmin, username)
  if (!staff || staff.active === false) return null
  const matches = await passwordMatches(password, staff.password_hash)
  if (!matches) return null
  return {
    id: staff.id,
    name: staff.name,
    username: staff.username,
    role: staff.role,
    active: staff.active,
  }
}

async function authenticateWithSqlCrypt(
  username: string,
  password: string,
): Promise<Omit<StaffRow, 'password_hash'> | null | undefined> {
  const result = await withSql(async (sql) => {
    const rows = await sql`
      select id, name, username, role, active
      from staff
      where lower(username) = ${username}
        and active = true
        and password_hash = crypt(${password}, password_hash)
      limit 1
    `
    const row = rows?.[0]
    if (!row) return null
    return {
      id: String(row.id || ''),
      name: String(row.name || ''),
      username: String(row.username || ''),
      role: String(row.role || ''),
      active: row.active !== false,
    }
  })
  if (!result.ok) return undefined
  return result.value
}

async function findStaffByUsername(supabaseAdmin: SupabaseAdmin, username: string): Promise<StaffRow | null> {
  const { data, error } = await supabaseAdmin
    .from('staff')
    .select('id, name, username, password_hash, role, active')
    .eq('username', username)
    .maybeSingle()
  if (error) throw new Error(error.message || 'Could not read staff')
  if (data) return data as StaffRow

  const { data: rows, error: listError } = await supabaseAdmin
    .from('staff')
    .select('id, name, username, password_hash, role, active')
  if (listError) throw new Error(listError.message || 'Could not read staff')
  return ((rows || []) as StaffRow[]).find((row) => String(row.username || '').toLowerCase() === username) || null
}

function createToken() {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hashWithSqlCrypt(password: string): Promise<string | null> {
  const result = await withSql(async (sql) => {
    const rows = await sql`select crypt(${password}, gen_salt('bf')) as hash`
    const hash = rows?.[0]?.hash
    return hash ? String(hash) : null
  })
  return result.ok ? result.value : null
}

async function matchWithSqlCrypt(password: string, passwordHash: string): Promise<boolean | null> {
  const result = await withSql(async (sql) => {
    const rows = await sql`select (crypt(${password}, ${passwordHash}) = ${passwordHash}) as ok`
    return Boolean(rows?.[0]?.ok)
  })
  return result.ok ? result.value : null
}

async function withSql<T>(run: (sql: SqlClient) => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  const dbUrl = Deno.env.get('SUPABASE_DB_URL') || Deno.env.get('DATABASE_URL') || ''
  if (!dbUrl) return { ok: false }
  let sql: SqlClient | null = null
  try {
    sql = await openSql(dbUrl)
    return { ok: true, value: await run(sql) }
  } catch {
    return { ok: false }
  } finally {
    if (sql) {
      try {
        await sql.end({ timeout: 1 })
      } catch {
        /* connection already closed */
      }
    }
  }
}

type SqlClient = {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<Array<Record<string, unknown>>>
  end: (options?: { timeout?: number }) => Promise<void>
}

async function openSql(dbUrl: string): Promise<SqlClient> {
  const postgres = (await import('npm:postgres@3.4.5')).default
  return postgres(dbUrl, { prepare: false, max: 1, idle_timeout: 5, connect_timeout: 10 }) as unknown as SqlClient
}

async function loadBcrypt() {
  return await import('npm:bcryptjs@2.4.3')
}
