import { Bot, UserCheck } from 'lucide-react'

/**
 * Display-only indicator for whatsapp_conversations.human_takeover.
 * Does not imply AI workflow health or connectivity.
 */
function ConversationModeBadge({ humanTakeover = false }) {
  if (humanTakeover) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-orange-50 text-odw-primary border-orange-200/80 whitespace-nowrap">
        <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>Human Takeover</span>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border bg-slate-100 text-slate-700 border-slate-200/80 whitespace-nowrap">
      <Bot className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
      <span>AI Mode</span>
    </span>
  )
}

export default ConversationModeBadge
