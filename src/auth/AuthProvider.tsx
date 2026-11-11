import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchOwnProfile, type Profile } from '../lib/api'
import { translateAuthError } from '../lib/authErrors'
import { requireSupabase } from '../lib/supabase'
import { AuthContext, type AuthContextValue, type AuthStatus, type SignUpInput } from './AuthContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileState, setProfileState] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const userId = session?.user.id ?? null

  // Follow the session. Supabase warns against awaiting its own calls inside
  // this callback, so the callback only stores the session; the profile is
  // loaded by the effect below.
  useEffect(() => {
    const client = requireSupabase()
    let active = true
    client.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session)
    })
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])

  // Reloading the same user (refreshProfile) keeps the current screen; only a
  // new user goes back to the loading state.
  const loadProfile = useCallback(async (id: string, silent: boolean) => {
    if (!silent) setProfileState('loading')
    try {
      const next = await fetchOwnProfile(id)
      setProfile(next)
      setProfileState('loaded')
      setErrorMessage(null)
    } catch (error) {
      setProfileState('error')
      setErrorMessage(error instanceof Error ? error.message : 'Không đọc được thông tin tài khoản.')
    }
  }, [])

  useEffect(() => {
    if (userId) {
      void loadProfile(userId, false)
    } else {
      setProfile(null)
      setProfileState('idle')
    }
  }, [userId, loadProfile])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await requireSupabase().auth.signInWithPassword({ email: email.trim(), password })
    return translateAuthError(error)
  }, [])

  const signUp = useCallback(async (input: SignUpInput) => {
    const { data, error } = await requireSupabase().auth.signUp({
      email: input.email.trim(),
      password: input.password,
      // Read by the handle_new_user trigger to fill profiles.full_name / organization.
      options: { data: { full_name: input.fullName.trim(), organization: input.organization.trim() } },
    })
    return { error: translateAuthError(error), needsConfirmation: !error && !data.session }
  }, [])

  const signOut = useCallback(async () => {
    await requireSupabase().auth.signOut()
  }, [])

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId, true)
  }, [userId, loadProfile])

  const status: AuthStatus = useMemo(() => {
    if (session === undefined) return 'loading'
    if (session === null) return 'signed_out'
    if (profileState === 'error') return 'error'
    if (profileState !== 'loaded') return 'loading'
    return profile?.role ? 'ready' : 'pending'
  }, [session, profileState, profile])

  const value: AuthContextValue = useMemo(
    () => ({
      status,
      profile,
      role: profile?.role ?? null,
      errorMessage,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [status, profile, errorMessage, signIn, signUp, signOut, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
