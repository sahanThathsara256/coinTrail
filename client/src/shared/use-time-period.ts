import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  isPeriodPreset,
  resolveTimePeriod,
  todayDateOnly,
  type PeriodPreset,
  type ResolvedTimePeriod,
} from './time-period'

export interface TimePeriodState {
  preset: PeriodPreset
  period: ResolvedTimePeriod
  customFrom: string
  customTo: string
  setPreset: (preset: PeriodPreset) => void
  setCustomRange: (from: string, to: string) => void
}

/**
 * Keeps the chosen review period in the URL so it survives navigation and refreshes.
 * Presets are resolved against today; custom ranges keep their dates in the URL.
 */
export function useTimePeriod(): TimePeriodState {
  const [searchParams, setSearchParams] = useSearchParams()
  const presetParam = searchParams.get('period')
  const preset = isPeriodPreset(presetParam) ? presetParam : 'THIS_MONTH'
  const customFrom = searchParams.get('from') ?? ''
  const customTo = searchParams.get('to') ?? ''
  const period = resolveTimePeriod(preset, todayDateOnly(), customFrom, customTo)

  const setPreset = useCallback(
    (next: PeriodPreset) => {
      setSearchParams((current) => {
        const params = new URLSearchParams(current)
        params.set('period', next)

        if (next !== 'CUSTOM') {
          params.delete('from')
          params.delete('to')
        }

        return params
      })
    },
    [setSearchParams],
  )

  const setCustomRange = useCallback(
    (from: string, to: string) => {
      setSearchParams((current) => {
        const params = new URLSearchParams(current)
        params.set('period', 'CUSTOM')
        params.set('from', from)
        params.set('to', to)
        return params
      })
    },
    [setSearchParams],
  )

  return { preset, period, customFrom, customTo, setPreset, setCustomRange }
}
