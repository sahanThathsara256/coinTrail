import { createContext } from 'react'
import type { DeleteAccountInput, SignInInput, SignUpInput, User } from '../../api/generated'

export interface AuthContextValue {
  user: User | null
  isLoading: boolean
  signIn: (input: SignInInput) => Promise<User>
  signInWithGoogle: (credential: string) => Promise<User>
  signUp: (input: SignUpInput) => Promise<string>
  signOut: () => Promise<void>
  deleteAccount: (input: DeleteAccountInput) => Promise<void>
  applyUser: (user: User) => void
  clearSession: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
