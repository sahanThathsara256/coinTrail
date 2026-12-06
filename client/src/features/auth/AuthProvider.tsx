import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, type ReactNode } from 'react'
import type { SignInInput, SignUpInput, User } from '../../api/generated'
import { ApiError } from '../../shared/api'
import {
  getSession,
  signIn as signInRequest,
  signOut as signOutRequest,
  signUp as signUpRequest,
} from './auth.api'
import { AuthContext, type AuthContextValue } from './auth-context'

const sessionQueryKey = ['auth', 'session'] as const

async function loadSession(signal?: AbortSignal): Promise<User | null> {
  try {
    const response = await getSession(signal)
    return response.data.user
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }

    throw error
  }
}

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient()

  const sessionQuery = useQuery({
    queryKey: sessionQueryKey,
    queryFn: ({ signal }) => loadSession(signal),
    retry: false,
    staleTime: 30_000,
  })

  const signIn = useCallback(
    async (input: SignInInput): Promise<User> => {
      const response = await signInRequest(input)
      await queryClient.cancelQueries({ queryKey: sessionQueryKey })
      queryClient.setQueryData(sessionQueryKey, response.data.user)
      return response.data.user
    },
    [queryClient],
  )

  const signUp = useCallback(async (input: SignUpInput): Promise<string> => {
    const response = await signUpRequest(input)
    return response.data.message
  }, [])

  const signOut = useCallback(async (): Promise<void> => {
    // Clear the local session first so the UI leaves the signed-in state immediately.
    queryClient.setQueryData(sessionQueryKey, null)

    try {
      await signOutRequest()
    } catch {
      // Local sign-out still wins if the network request fails.
    } finally {
      await queryClient.cancelQueries({ queryKey: sessionQueryKey })
      queryClient.setQueryData(sessionQueryKey, null)
    }
  }, [queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: sessionQuery.data ?? null,
      isLoading: sessionQuery.isPending,
      signIn,
      signUp,
      signOut,
    }),
    [sessionQuery.data, sessionQuery.isPending, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
