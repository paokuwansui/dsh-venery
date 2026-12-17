/** Persisted stall-recovery state helpers. */

import type { RecoveryPhase, RecoveryState } from '../../shared/entities.js'
import type { VeneryState } from './state.js'

export function defaultRecoveryState(): RecoveryState {
  return {
    marker: 0,
    phase: 'idle',
    armedAt: null,
    checkRunId: null,
    checkCount: 0,
    lastCheckAt: null,
    lastDecision: '',
    allHandsRequested: false,
    meetingId: null,
    meetingRound: 0,
    waitingForHuman: false,
    lastDecisionAt: null,
  }
}

export function recoveryState(state: VeneryState): RecoveryState {
  return state.runtime.recovery ?? defaultRecoveryState()
}

export const RECOVERY_PHASES: readonly RecoveryPhase[] = [
  'idle', 'commander_check', 'commander_answered', 'meeting_pending',
  'meeting_reports', 'meeting_synthesis', 'meeting_decision', 'waiting_human',
]
