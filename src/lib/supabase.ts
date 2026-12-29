import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js'
import type { RoomMemberState } from '../types'

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

let client: SupabaseClient | null = null

export function isSupabaseConfigured(): boolean {
  return url.startsWith('https://') && anonKey.length > 20
}

export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const message = (err as { message: unknown }).message
    if (typeof message === 'string' && message.trim()) return message
  }
  return fallback
}

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!client) {
    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}

function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@users.mummified.app`
}

export async function signUpWithUsername(username: string, password: string): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.auth.signUp({
    email: usernameToEmail(username),
    password,
  })
  if (error) throw error
}

export async function signInWithUsername(username: string, password: string): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) return
  await supabase.auth.signOut()
}

export async function createRoom(code: string): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.from('rooms').insert({ code })
  if (error) throw error
}

export async function roomExists(code: string): Promise<boolean> {
  const supabase = getSupabase()
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase.from('rooms').select('code').eq('code', code).maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function publishMemberState(roomCode: string, member: RoomMemberState): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) return
  const { error } = await supabase.from('room_members').upsert({
    room_code: roomCode,
    member_id: member.memberId,
    display_name: member.displayName,
    target_promille: member.targetPromille,
    estimated_promille: member.estimatedPromille,
    next_drink_at: member.nextDrinkAt ? new Date(member.nextDrinkAt).toISOString() : null,
    updated_at: new Date(member.updatedAt).toISOString(),
  })
  if (error) throw error
}

export async function fetchRoomMembers(roomCode: string): Promise<RoomMemberState[]> {
  const supabase = getSupabase()
  if (!supabase) return []
  const { data, error } = await supabase
    .from('room_members')
    .select('member_id, display_name, target_promille, estimated_promille, next_drink_at, updated_at')
    .eq('room_code', roomCode)
  if (error) throw error
  return (data ?? []).map((row) => ({
    memberId: String(row.member_id),
    displayName: String(row.display_name ?? 'Guest'),
    targetPromille: Number(row.target_promille ?? 0),
    estimatedPromille: Number(row.estimated_promille ?? 0),
    nextDrinkAt: row.next_drink_at ? Date.parse(String(row.next_drink_at)) : null,
    updatedAt: Date.parse(String(row.updated_at)),
  }))
}

export function subscribeRoom(
  roomCode: string,
  onChange: () => void,
): { unsubscribe: () => void } {
  const supabase = getSupabase()
  if (!supabase) return { unsubscribe: () => undefined }

  const channel: RealtimeChannel = supabase
    .channel(`room:${roomCode}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'room_members', filter: `room_code=eq.${roomCode}` },
      () => onChange(),
    )
    .subscribe()

  return {
    unsubscribe: () => {
      void supabase.removeChannel(channel)
    },
  }
}

export async function leaveRoom(roomCode: string, memberId: string): Promise<void> {
  const supabase = getSupabase()
  if (!supabase) return
  await supabase.from('room_members').delete().eq('room_code', roomCode).eq('member_id', memberId)
}
