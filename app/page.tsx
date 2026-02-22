'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  FiHome,
  FiMessageCircle,
  FiClock,
  FiSend,
  FiX,
} from 'react-icons/fi'
import {
  RiHeartPulseLine,
  RiEmotionSadLine,
  RiTeamLine,
  RiBriefcaseLine,
  RiMoneyDollarCircleLine,
  RiUserStarLine,
  RiMentalHealthLine,
  RiLightbulbLine,
  RiCheckboxCircleLine,
  RiTimeLine,
} from 'react-icons/ri'

// ─── Constants ─────────────────────────────────────────────────────────────────

const AGENT_ID = '699a709cc1653e1be7d961d6'

const CATEGORIES = [
  { id: 'grief', label: 'Grief & Loss', descriptor: 'Face what hurts', icon: RiEmotionSadLine },
  { id: 'relationships', label: 'Relationship Issues', descriptor: 'See the patterns', icon: RiTeamLine },
  { id: 'career', label: 'Career & Purpose', descriptor: 'Challenge your comfort zone', icon: RiBriefcaseLine },
  { id: 'health', label: 'Health & Body', descriptor: 'Bridge knowing and doing', icon: RiHeartPulseLine },
  { id: 'financial', label: 'Financial Stress', descriptor: 'Face the numbers', icon: RiMoneyDollarCircleLine },
  { id: 'self-worth', label: 'Self-Worth', descriptor: 'Rewrite your narrative', icon: RiUserStarLine },
]

const PLACEHOLDERS = [
  'What are you really feeling?',
  'Tell me what\'s on your mind...',
  'What are you avoiding?',
  'What keeps you up at night?',
]

const SAMPLE_SESSIONS: SavedSession[] = [
  {
    id: 'sample-1',
    category: 'grief',
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    duration: 423,
    summary: 'Working through the loss of a parent and the guilt of unfinished conversations',
    messages: [
      { role: 'agent', content: 'You chose to face **Grief & Loss** today. That takes courage. What specifically about your loss feels heaviest right now?', timestamp: new Date().toISOString() },
      { role: 'user', content: 'I lost my father last month and I keep thinking about all the things I never said to him.', timestamp: new Date().toISOString() },
      { role: 'agent', content: 'The weight of unspoken words is one of grief\'s sharpest edges. Here\'s the hard truth: **you can\'t change what wasn\'t said.** But you can still process what those words meant and what they reveal about your relationship. What would you have said if you had one more conversation?', timestamp: new Date().toISOString() },
    ],
    insights: ['Unspoken words carry weight because they represent unfulfilled connection', 'Grief is not linear and guilt is a common companion'],
    actionItems: ['Write a letter to your father expressing what was left unsaid', 'Allow yourself 15 minutes daily to sit with the grief without distraction'],
  },
  {
    id: 'sample-2',
    category: 'career',
    date: new Date(Date.now() - 86400000 * 5).toISOString(),
    duration: 312,
    summary: 'Feeling stuck in a comfortable job that provides no growth or meaning',
    messages: [
      { role: 'agent', content: 'You\'re here to talk about **Career & Purpose**. Let\'s be direct: what\'s the gap between where you are and where you think you should be?', timestamp: new Date().toISOString() },
      { role: 'user', content: 'I make good money but I feel completely empty at work. Every day feels the same.', timestamp: new Date().toISOString() },
    ],
    insights: ['Comfort can be a trap that prevents growth', 'Financial security and fulfillment are not mutually exclusive'],
    actionItems: ['Identify three activities that create flow state for you', 'Schedule one informational interview this week in a field that interests you'],
  },
  {
    id: 'sample-3',
    category: 'self-worth',
    date: new Date(Date.now() - 86400000 * 8).toISOString(),
    duration: 540,
    summary: 'Struggling with impostor syndrome after a promotion at work',
    messages: [
      { role: 'agent', content: 'Let\'s dig into **Self-Worth**. You\'re here, which means something about how you see yourself doesn\'t feel right. What\'s the story you keep telling yourself?', timestamp: new Date().toISOString() },
      { role: 'user', content: 'I just got promoted but I feel like a fraud. Everyone around me seems more capable.', timestamp: new Date().toISOString() },
    ],
    insights: ['Impostor syndrome often intensifies at moments of success', 'Comparing your insides to others\' outsides is a rigged game'],
    actionItems: ['Keep a daily evidence journal of your competent decisions', 'Ask a trusted colleague for honest feedback about your strengths'],
  },
]

// ─── Types ─────────────────────────────────────────────────────────────────────

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
  timestamp: string
}

interface SavedSession {
  id: string
  category: string
  date: string
  duration: number
  summary: string
  messages: ChatMessage[]
  insights: string[]
  actionItems: string[]
}

interface ParsedAgentResponse {
  response: string
  session_summary: string
  insights: string[]
  action_items: string[]
  category: string
}

// ─── Helpers ───────────────────────────────────────────────────────────────────

function parseAgentResponse(result: any): ParsedAgentResponse {
  try {
    const data = result?.response?.result
    let parsed = data
    if (typeof data === 'string') {
      try {
        parsed = JSON.parse(data)
      } catch {
        return {
          response: data,
          session_summary: '',
          insights: [],
          action_items: [],
          category: '',
        }
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      const msg = result?.response?.message
      if (typeof msg === 'string') {
        try {
          parsed = JSON.parse(msg)
        } catch {
          return {
            response: msg || 'No response received',
            session_summary: '',
            insights: [],
            action_items: [],
            category: '',
          }
        }
      }
    }
    return {
      response: parsed?.response || parsed?.text || parsed?.message || '',
      session_summary: parsed?.session_summary || '',
      insights: Array.isArray(parsed?.insights) ? parsed.insights : [],
      action_items: Array.isArray(parsed?.action_items) ? parsed.action_items : [],
      category: parsed?.category || '',
    }
  } catch {
    return {
      response: 'Unable to parse response',
      session_summary: '',
      insights: [],
      action_items: [],
      category: '',
    }
  }
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return ''
  }
}

function getCategoryInfo(id: string) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0]
}

function renderInlineMarkdown(text: string): React.ReactNode {
  if (!text) return null
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-bold">
        {part}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {renderInlineMarkdown(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {renderInlineMarkdown(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {renderInlineMarkdown(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── ErrorBoundary ─────────────────────────────────────────────────────────────

class InlineErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 px-6 py-3">
      <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-secondary">
        <RiMentalHealthLine className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="bg-card border border-border px-4 py-3">
        <div className="flex gap-1.5 items-center h-4">
          <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

function AgentMessage({ content }: { content: string }) {
  return (
    <div className="flex items-start gap-3 px-6 py-3">
      <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center bg-secondary">
        <RiMentalHealthLine className="w-4 h-4 text-muted-foreground" />
      </div>
      <div className="max-w-[80%] bg-card border border-border px-5 py-4" style={{ borderLeftColor: 'hsl(0, 70%, 55%)', borderLeftWidth: '3px' }}>
        <div className="text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>
          {renderMarkdown(content)}
        </div>
      </div>
    </div>
  )
}

function UserMessage({ content }: { content: string }) {
  return (
    <div className="flex items-start justify-end gap-3 px-6 py-3">
      <div className="max-w-[75%] bg-secondary px-5 py-4">
        <p className="text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>{content}</p>
      </div>
    </div>
  )
}

function CategoryCard({
  category,
  onSelect,
}: {
  category: (typeof CATEGORIES)[number]
  onSelect: () => void
}) {
  const IconComp = category.icon
  return (
    <button
      onClick={onSelect}
      className="w-full text-left bg-card border border-border p-5 transition-all duration-300 hover:border-muted-foreground group"
    >
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center bg-secondary group-hover:bg-muted transition-colors duration-300">
          <IconComp className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors duration-300" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-sm text-foreground mb-1" style={{ letterSpacing: '-0.02em' }}>{category.label}</h3>
          <p className="text-xs text-muted-foreground italic" style={{ letterSpacing: '-0.02em' }}>{category.descriptor}</p>
        </div>
      </div>
    </button>
  )
}

function SessionCardCompact({
  session,
  onTap,
}: {
  session: SavedSession
  onTap: () => void
}) {
  const catInfo = getCategoryInfo(session.category)
  const IconComp = catInfo.icon
  return (
    <button onClick={onTap} className="w-full text-left bg-card border border-border p-4 transition-all duration-300 hover:border-muted-foreground">
      <div className="flex items-center gap-3">
        <IconComp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground mb-0.5">{formatDate(session.date)}</p>
          <p className="text-sm truncate" style={{ letterSpacing: '-0.02em' }}>{session.summary || catInfo.label}</p>
        </div>
      </div>
    </button>
  )
}

function SessionCardFull({
  session,
  onTap,
}: {
  session: SavedSession
  onTap: () => void
}) {
  const catInfo = getCategoryInfo(session.category)
  const IconComp = catInfo.icon
  return (
    <button onClick={onTap} className="w-full text-left bg-card border border-border p-5 transition-all duration-300 hover:border-muted-foreground">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center bg-secondary">
          <IconComp className="w-5 h-5 text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium" style={{ letterSpacing: '-0.02em' }}>{catInfo.label}</span>
            <span className="text-xs text-muted-foreground">{formatDate(session.date)}</span>
          </div>
          <p className="text-sm text-muted-foreground mb-2" style={{ letterSpacing: '-0.02em', lineHeight: '1.7' }}>{session.summary}</p>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="text-xs font-normal">{formatDuration(session.duration)}</Badge>
            {Array.isArray(session.insights) && session.insights.slice(0, 2).map((insight, i) => (
              <Badge key={i} variant="outline" className="text-xs font-normal max-w-[200px] truncate">{insight}</Badge>
            ))}
          </div>
        </div>
      </div>
    </button>
  )
}

function ExpandedSession({
  session,
  onClose,
}: {
  session: SavedSession
  onClose: () => void
}) {
  const catInfo = getCategoryInfo(session.category)
  const IconComp = catInfo.icon
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <IconComp className="w-5 h-5 text-muted-foreground" />
          <div>
            <h3 className="font-medium text-sm" style={{ letterSpacing: '-0.02em' }}>{catInfo.label}</h3>
            <p className="text-xs text-muted-foreground">{formatDate(session.date)} -- {formatDuration(session.duration)}</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          <FiX className="w-4 h-4" />
        </Button>
      </div>

      {session.summary && (
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Summary</p>
          <p className="text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>{session.summary}</p>
        </div>
      )}

      {Array.isArray(session.insights) && session.insights.length > 0 && (
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Insights</p>
          <ul className="space-y-1.5">
            {session.insights.map((insight, i) => (
              <li key={i} className="flex items-start gap-2 text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>
                <RiLightbulbLine className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                <span>{renderInlineMarkdown(insight)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(session.actionItems) && session.actionItems.length > 0 && (
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Action Items</p>
          <ul className="space-y-1.5">
            {session.actionItems.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>
                <RiCheckboxCircleLine className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'hsl(0, 70%, 55%)' }} />
                <span>{renderInlineMarkdown(item)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Separator />

      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">Transcript</p>
        <div className="space-y-3">
          {Array.isArray(session.messages) && session.messages.map((msg, i) => (
            <div key={i} className={cn('text-sm pl-3 border-l-2', msg.role === 'agent' ? '' : 'text-muted-foreground')} style={msg.role === 'agent' ? { borderLeftColor: 'hsl(0, 70%, 55%)', lineHeight: '1.7', letterSpacing: '-0.02em' } : { borderLeftColor: 'hsl(0, 0%, 18%)', lineHeight: '1.7', letterSpacing: '-0.02em' }}>
              <span className="text-xs uppercase tracking-widest text-muted-foreground block mb-1">{msg.role === 'agent' ? 'Coping Mechanic' : 'You'}</span>
              {renderMarkdown(msg.content)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function Page() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'home' | 'session' | 'history'>('home')

  // Session state
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sessionStartTime, setSessionStartTime] = useState<number | null>(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [showEndDialog, setShowEndDialog] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Accumulated session data
  const [sessionInsights, setSessionInsights] = useState<string[]>([])
  const [sessionActionItems, setSessionActionItems] = useState<string[]>([])
  const [sessionSummary, setSessionSummary] = useState('')

  // Saved sessions
  const [sessions, setSessions] = useState<SavedSession[]>([])

  // History
  const [activeFilter, setActiveFilter] = useState('all')
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Placeholder rotation
  const [placeholderIndex, setPlaceholderIndex] = useState(0)

  // Chat scroll ref
  const chatEndRef = useRef<HTMLDivElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // Load sessions from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem('coping-mechanic-sessions')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setSessions(parsed)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // Persist sessions to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
      try {
        localStorage.setItem('coping-mechanic-sessions', JSON.stringify(sessions))
      } catch {
        // ignore
      }
    }
  }, [sessions])

  // Timer
  useEffect(() => {
    if (sessionStartTime === null) return
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - sessionStartTime) / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [sessionStartTime])

  // Placeholder rotation
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % PLACEHOLDERS.length)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  // Auto-scroll
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isLoading])

  // Start session handler
  const startSession = useCallback(
    async (categoryId: string) => {
      setSelectedCategory(categoryId)
      setMessages([])
      setSessionInsights([])
      setSessionActionItems([])
      setSessionSummary('')
      setSessionStartTime(Date.now())
      setElapsedSeconds(0)
      setActiveTab('session')

      const catInfo = getCategoryInfo(categoryId)

      // Auto-send opening message
      setIsLoading(true)
      setActiveAgentId(AGENT_ID)
      try {
        const openingPrompt = `The user has started a coping session in the ${catInfo.label} category. Begin by acknowledging their chosen category and asking a direct, open-ended question about their specific situation. Be brutally honest yet compassionate.`
        const result = await callAIAgent(openingPrompt, AGENT_ID)
        const parsed = parseAgentResponse(result)

        const agentMsg: ChatMessage = {
          role: 'agent',
          content: parsed.response || `You chose to face **${catInfo.label}** today. That takes courage. Tell me -- what specifically is weighing on you?`,
          timestamp: new Date().toISOString(),
        }
        setMessages([agentMsg])

        if (parsed.session_summary) setSessionSummary(parsed.session_summary)
        if (parsed.insights.length > 0) {
          setSessionInsights((prev) => [...prev, ...parsed.insights])
        }
        if (parsed.action_items.length > 0) {
          setSessionActionItems((prev) => [...prev, ...parsed.action_items])
        }
      } catch {
        setMessages([
          {
            role: 'agent',
            content: `You chose to face **${catInfo.label}** today. That takes courage. Tell me -- what specifically is weighing on you?`,
            timestamp: new Date().toISOString(),
          },
        ])
      } finally {
        setIsLoading(false)
        setActiveAgentId(null)
      }
    },
    []
  )

  // Send message
  const sendMessage = useCallback(async () => {
    if (!inputValue.trim() || isLoading) return

    const userMsg: ChatMessage = {
      role: 'user',
      content: inputValue.trim(),
      timestamp: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg])
    setInputValue('')
    setIsLoading(true)
    setActiveAgentId(AGENT_ID)

    try {
      const result = await callAIAgent(userMsg.content, AGENT_ID)
      const parsed = parseAgentResponse(result)

      const agentMsg: ChatMessage = {
        role: 'agent',
        content: parsed.response || 'I hear you. Can you tell me more about that?',
        timestamp: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, agentMsg])

      if (parsed.session_summary) setSessionSummary(parsed.session_summary)
      if (parsed.insights.length > 0) {
        setSessionInsights((prev) => {
          const combined = [...prev, ...parsed.insights]
          return [...new Set(combined)]
        })
      }
      if (parsed.action_items.length > 0) {
        setSessionActionItems((prev) => {
          const combined = [...prev, ...parsed.action_items]
          return [...new Set(combined)]
        })
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'agent',
          content: 'I encountered an issue processing that. Could you try expressing that differently?',
          timestamp: new Date().toISOString(),
        },
      ])
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
    }
  }, [inputValue, isLoading])

  // End session
  const endSession = useCallback(() => {
    setShowEndDialog(true)
  }, [])

  // Save & close
  const saveAndClose = useCallback(() => {
    if (selectedCategory && messages.length > 0) {
      const newSession: SavedSession = {
        id: `session-${Date.now()}`,
        category: selectedCategory,
        date: new Date().toISOString(),
        duration: elapsedSeconds,
        summary: sessionSummary || 'Session completed',
        messages: [...messages],
        insights: [...sessionInsights],
        actionItems: [...sessionActionItems],
      }
      setSessions((prev) => [newSession, ...prev])
    }

    setShowEndDialog(false)
    setSelectedCategory(null)
    setMessages([])
    setSessionStartTime(null)
    setElapsedSeconds(0)
    setSessionInsights([])
    setSessionActionItems([])
    setSessionSummary('')
    setActiveTab('home')
  }, [selectedCategory, messages, elapsedSeconds, sessionSummary, sessionInsights, sessionActionItems])

  // Effective sessions (with sample data support)
  const effectiveSessions = showSampleData && sessions.length === 0 ? SAMPLE_SESSIONS : sessions

  // Filtered sessions for history
  const filteredSessions = activeFilter === 'all'
    ? effectiveSessions
    : effectiveSessions.filter((s) => s.category === activeFilter)

  // Recent sessions for home
  const recentSessions = effectiveSessions.slice(0, 3)

  // ─── RENDER ────────────────────────────────────────────────────────────────────

  return (
    <InlineErrorBoundary>
      <div className="min-h-screen bg-background text-foreground font-sans flex flex-col">
        {/* Main content area */}
        <div className="flex-1 overflow-hidden pb-16">
          {/* HOME TAB */}
          {activeTab === 'home' && (
            <ScrollArea className="h-[calc(100vh-64px)]">
              <div className="max-w-lg mx-auto px-6 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h1 className="text-2xl font-bold font-serif" style={{ letterSpacing: '-0.02em' }}>Welcome back</h1>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Sample Data</span>
                    <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mb-8" style={{ letterSpacing: '-0.02em', lineHeight: '1.7' }}>
                  What needs your honest attention today?
                </p>

                {/* Category grid */}
                <div className="grid grid-cols-2 gap-3 mb-10">
                  {CATEGORIES.map((cat) => (
                    <CategoryCard key={cat.id} category={cat} onSelect={() => startSession(cat.id)} />
                  ))}
                </div>

                {/* Recent Sessions */}
                {recentSessions.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-4">
                      <RiTimeLine className="w-4 h-4 text-muted-foreground" />
                      <h2 className="text-xs uppercase tracking-widest text-muted-foreground font-medium">Recent Sessions</h2>
                    </div>
                    <div className="space-y-2">
                      {recentSessions.map((session) => (
                        <SessionCardCompact
                          key={session.id}
                          session={session}
                          onTap={() => {
                            setExpandedSessionId(session.id)
                            setActiveTab('history')
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {recentSessions.length === 0 && !showSampleData && (
                  <div className="text-center py-10">
                    <RiMentalHealthLine className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground" style={{ letterSpacing: '-0.02em' }}>
                      Your first honest conversation is waiting.
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Pick a category above to begin.
                    </p>
                  </div>
                )}

                {/* Agent info */}
                <Separator className="my-8" />
                <div className="flex items-center gap-3 px-1">
                  <div className="w-8 h-8 flex items-center justify-center bg-secondary">
                    <RiMentalHealthLine className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium" style={{ letterSpacing: '-0.02em' }}>Coping Mechanic Agent</p>
                    <p className="text-xs text-muted-foreground">Brutally honest, deeply compassionate</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={cn('w-2 h-2 rounded-full', activeAgentId ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground')} />
                    <span className="text-xs text-muted-foreground">{activeAgentId ? 'Active' : 'Ready'}</span>
                  </div>
                </div>
              </div>
            </ScrollArea>
          )}

          {/* SESSION TAB */}
          {activeTab === 'session' && (
            <div className="h-[calc(100vh-64px)] flex flex-col">
              {/* Session top bar */}
              <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-card">
                <div className="flex items-center gap-2">
                  {selectedCategory ? (
                    <>
                      {React.createElement(getCategoryInfo(selectedCategory).icon, { className: 'w-4 h-4 text-muted-foreground' })}
                      <span className="text-xs font-medium" style={{ letterSpacing: '-0.02em' }}>{getCategoryInfo(selectedCategory).label}</span>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">No active session</span>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  {sessionStartTime !== null && (
                    <div className="flex items-center gap-1.5">
                      <FiClock className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-mono">{formatDuration(elapsedSeconds)}</span>
                    </div>
                  )}
                  {messages.length > 0 && (
                    <Button variant="ghost" size="sm" className="text-xs h-7 px-3" style={{ color: 'hsl(0, 70%, 55%)' }} onClick={endSession}>
                      End Session
                    </Button>
                  )}
                </div>
              </div>

              {/* Messages area */}
              {selectedCategory ? (
                <div className="flex-1 overflow-y-auto" ref={scrollAreaRef}>
                  <div className="max-w-lg mx-auto py-4">
                    {messages.map((msg, i) =>
                      msg.role === 'agent' ? (
                        <AgentMessage key={i} content={msg.content} />
                      ) : (
                        <UserMessage key={i} content={msg.content} />
                      )
                    )}
                    {isLoading && <TypingIndicator />}
                    <div ref={chatEndRef} />
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center px-6">
                  <div className="text-center">
                    <RiMentalHealthLine className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
                    <p className="text-sm text-muted-foreground mb-1" style={{ letterSpacing: '-0.02em' }}>No active session</p>
                    <p className="text-xs text-muted-foreground mb-4">Choose a category from the Home tab to begin.</p>
                    <Button variant="secondary" size="sm" onClick={() => setActiveTab('home')}>
                      Go to Home
                    </Button>
                  </div>
                </div>
              )}

              {/* Input bar */}
              {selectedCategory && (
                <div className="border-t border-border bg-card px-4 py-3">
                  <div className="max-w-lg mx-auto flex items-center gap-3">
                    <Input
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder={PLACEHOLDERS[placeholderIndex]}
                      className="flex-1 bg-secondary border-border text-sm"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          sendMessage()
                        }
                      }}
                      disabled={isLoading}
                    />
                    <Button
                      size="sm"
                      onClick={sendMessage}
                      disabled={isLoading || !inputValue.trim()}
                      className="h-9 w-9 p-0"
                    >
                      <FiSend className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* HISTORY TAB */}
          {activeTab === 'history' && (
            <ScrollArea className="h-[calc(100vh-64px)]">
              <div className="max-w-lg mx-auto px-6 py-8">
                <div className="flex items-center justify-between mb-6">
                  <h1 className="text-xl font-bold font-serif" style={{ letterSpacing: '-0.02em' }}>Session History</h1>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Sample Data</span>
                    <Switch checked={showSampleData} onCheckedChange={setShowSampleData} />
                  </div>
                </div>

                {/* Filter chips */}
                <div className="flex gap-2 overflow-x-auto pb-4 mb-4 -mx-1 px-1">
                  {[
                    { id: 'all', label: 'All' },
                    ...CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => {
                        setActiveFilter(filter.id)
                        setExpandedSessionId(null)
                      }}
                      className={cn(
                        'flex-shrink-0 px-3 py-1.5 text-xs border transition-colors duration-200',
                        activeFilter === filter.id
                          ? 'bg-foreground text-background border-foreground'
                          : 'bg-transparent text-muted-foreground border-border hover:border-muted-foreground'
                      )}
                      style={{ letterSpacing: '-0.02em' }}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {/* Session list */}
                {expandedSessionId ? (
                  <div className="bg-card border border-border p-6">
                    {(() => {
                      const found = effectiveSessions.find((s) => s.id === expandedSessionId)
                      if (!found) return <p className="text-sm text-muted-foreground">Session not found</p>
                      return <ExpandedSession session={found} onClose={() => setExpandedSessionId(null)} />
                    })()}
                  </div>
                ) : filteredSessions.length > 0 ? (
                  <div className="space-y-3">
                    {filteredSessions.map((session) => (
                      <SessionCardFull
                        key={session.id}
                        session={session}
                        onTap={() => setExpandedSessionId(session.id)}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16">
                    <RiMentalHealthLine className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-sm font-medium mb-2" style={{ letterSpacing: '-0.02em' }}>Your first honest conversation is waiting</h3>
                    <p className="text-xs text-muted-foreground max-w-xs mx-auto mb-4" style={{ lineHeight: '1.7' }}>
                      Growth starts with the courage to look inward. Each session here becomes a record of your progress and the truths you have faced.
                    </p>
                    <Button variant="secondary" size="sm" onClick={() => setActiveTab('home')}>
                      Start a Session
                    </Button>
                  </div>
                )}

                {/* Agent info */}
                <Separator className="my-8" />
                <div className="flex items-center gap-3 px-1">
                  <div className="w-8 h-8 flex items-center justify-center bg-secondary">
                    <RiMentalHealthLine className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium" style={{ letterSpacing: '-0.02em' }}>Coping Mechanic Agent</p>
                    <p className="text-xs text-muted-foreground">Brutally honest, deeply compassionate</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={cn('w-2 h-2 rounded-full', activeAgentId ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground')} />
                    <span className="text-xs text-muted-foreground">{activeAgentId ? 'Active' : 'Ready'}</span>
                  </div>
                </div>
              </div>
            </ScrollArea>
          )}
        </div>

        {/* BOTTOM NAVIGATION */}
        <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border z-50">
          <div className="max-w-lg mx-auto flex items-center justify-around h-16">
            <button
              onClick={() => setActiveTab('home')}
              className={cn('flex flex-col items-center gap-1 py-2 px-4 transition-colors duration-200', activeTab === 'home' ? 'text-foreground' : 'text-muted-foreground')}
            >
              <FiHome className="w-5 h-5" style={activeTab === 'home' ? { color: 'hsl(0, 70%, 55%)' } : undefined} />
              <span className="text-[10px] tracking-widest uppercase">Home</span>
            </button>
            <button
              onClick={() => setActiveTab('session')}
              className={cn('flex flex-col items-center gap-1 py-2 px-4 transition-colors duration-200', activeTab === 'session' ? 'text-foreground' : 'text-muted-foreground')}
            >
              <FiMessageCircle className="w-5 h-5" style={activeTab === 'session' ? { color: 'hsl(0, 70%, 55%)' } : undefined} />
              <span className="text-[10px] tracking-widest uppercase">Session</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={cn('flex flex-col items-center gap-1 py-2 px-4 transition-colors duration-200', activeTab === 'history' ? 'text-foreground' : 'text-muted-foreground')}
            >
              <FiClock className="w-5 h-5" style={activeTab === 'history' ? { color: 'hsl(0, 70%, 55%)' } : undefined} />
              <span className="text-[10px] tracking-widest uppercase">History</span>
            </button>
          </div>
        </div>

        {/* END SESSION DIALOG */}
        <Dialog open={showEndDialog} onOpenChange={setShowEndDialog}>
          <DialogContent className="bg-card border-border max-w-md mx-4 sm:mx-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg" style={{ letterSpacing: '-0.02em' }}>Session Complete</DialogTitle>
            </DialogHeader>
            <div className="space-y-6 pt-2">
              {/* Summary */}
              {sessionSummary && (
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Summary</p>
                  <p className="text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>{sessionSummary}</p>
                </div>
              )}

              {/* Duration */}
              <div className="flex items-center gap-2">
                <FiClock className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Duration: {formatDuration(elapsedSeconds)}</span>
              </div>

              {/* Insights */}
              {sessionInsights.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Key Insights</p>
                  <ul className="space-y-2">
                    {sessionInsights.map((insight, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>
                        <RiLightbulbLine className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                        <span>{renderInlineMarkdown(insight)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Action Items */}
              {sessionActionItems.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Action Items</p>
                  <ul className="space-y-2">
                    {sessionActionItems.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm" style={{ lineHeight: '1.7', letterSpacing: '-0.02em' }}>
                        <RiCheckboxCircleLine className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: 'hsl(0, 70%, 55%)' }} />
                        <span>{renderInlineMarkdown(item)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {sessionInsights.length === 0 && sessionActionItems.length === 0 && !sessionSummary && (
                <p className="text-sm text-muted-foreground">Session completed. Your conversation has been saved.</p>
              )}

              <Separator />

              <Button className="w-full" onClick={saveAndClose}>
                Save & Close
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </InlineErrorBoundary>
  )
}
