import {
  sameSpeaker,
  summarizeMilestones,
  type CustomerStatus,
  type MilestoneStep,
  type Speaker,
  type StatusMilestone,
} from '@/data'
import { getMessages, type Messages } from '@/infra/i18n'

export const NO_BOT = '__none__'

export const SUBJECT_INPUT_ID = 'feedback-subject'
export const DETAILS_INPUT_ID = 'feedback-details'
export const REPLY_INPUT_ID = 'feedback-reply'

export interface FollowUpTarget {
  readonly ticketId: string
  readonly number: string
  readonly subject: string
}

export interface FeedbackPreviewItem {
  readonly src: string
  readonly blob?: Blob
  readonly name: string
  readonly downloadable?: boolean
}

export interface FeedbackPreview {
  readonly items: readonly FeedbackPreviewItem[]
  readonly index: number
}

export function customerStatusLabel(
  status: CustomerStatus,
  m: Messages = getMessages(),
): string {
  switch (status) {
    case 'awaitingReply':
      return m.feedback_status_awaitingReply()
    case 'resolved':
      return m.feedback_status_resolved()
    case 'closed':
      return m.feedback_status_closed()
    default:
      return m.feedback_status_open()
  }
}

function actorName(speaker: Speaker, position: 'start' | 'inline', m: Messages): string {
  if (speaker.kind === 'self') {
    return position === 'start' ? m.feedback_thread_you() : m.feedback_thread_youInline()
  }
  if (speaker.kind === 'support') {
    return m.feedback_thread_support()
  }
  return speaker.name ?? m.feedback_thread_formerMember()
}

function milestoneSentence(milestone: StatusMilestone, actor: string, m: Messages): string {
  switch (milestone) {
    case 'resolved':
      return m.feedback_thread_milestone_resolved({ actor })
    case 'closed':
      return m.feedback_thread_milestone_closed({ actor })
    case 'reopened':
      return m.feedback_thread_milestone_reopened({ actor })
  }
}

function milestoneActionPhrase(milestone: StatusMilestone, m: Messages): string {
  switch (milestone) {
    case 'resolved':
      return m.feedback_thread_milestoneAction_resolved()
    case 'closed':
      return m.feedback_thread_milestoneAction_closed()
    case 'reopened':
      return m.feedback_thread_milestoneAction_reopened()
  }
}

export function formatMilestoneSteps(
  steps: readonly [MilestoneStep, ...MilestoneStep[]],
  m: Messages = getMessages(),
): string {
  const { first, last } = summarizeMilestones(steps)
  if (!first) {
    return milestoneSentence(last.milestone, actorName(last.speaker, 'start', m), m)
  }
  const next = sameSpeaker(first.speaker, last.speaker)
    ? milestoneActionPhrase(last.milestone, m)
    : milestoneSentence(last.milestone, actorName(last.speaker, 'inline', m), m)
  return m.feedback_thread_milestoneThen({
    first: milestoneSentence(first.milestone, actorName(first.speaker, 'start', m), m),
    next,
  })
}
