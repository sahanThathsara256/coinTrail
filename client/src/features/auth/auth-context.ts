import { createContext } from 'react'
import type { SignInInput, SignUpInput, User } from '../../api/generated'

export interface AuthContextValue {
  user: User | null
  isLoading: boolean
  signIn: (input: SignInInput) => Promise<User>
  signUp: (input: SignUpInput) => Promise<string>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
