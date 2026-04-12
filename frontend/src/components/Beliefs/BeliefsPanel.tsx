import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  ChevronDown,
  ChevronUp,
  Target,
  CircleDot,
  Lightbulb,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { useFrictionStore } from '@/store/useFrictionStore';
import { cn } from '@/lib/utils';

const readinessColors = {
  high: 'text-green-400 bg-green-500/10',
  medium: 'text-friction-amber bg-friction-amber/10',
  low: 'text-friction-red bg-friction-red/10',
} as const;

export function BeliefsPanel() {
  const { beliefsEnabled, beliefsDelta, beliefsContext, beliefsBusy } =
    useFrictionStore();
  const [expanded, setExpanded] = useState(false);

  if (!beliefsEnabled) return null;

  // Merge what we have. beliefsDelta has the richest info (post-after), but
  // beliefsContext still has beliefs/goals/gaps from the `before` call.
  const delta = beliefsDelta;
  const ctx = beliefsContext;

  const beliefs = delta?.state?.beliefs ?? ctx?.beliefs ?? [];
  const goals = delta?.state?.goals ?? ctx?.goals ?? [];
  const gaps = delta?.state?.gaps ?? ctx?.gaps ?? [];
  const moves = delta?.moves ?? ctx?.moves ?? [];
  const clarity = delta?.clarity ?? ctx?.clarity ?? 0;
  const readiness = delta?.readiness ?? 'low';
  const changes = delta?.changes ?? [];

  const hasSomething = beliefs.length > 0 || goals.length > 0 || gaps.length > 0;

  if (!hasSomething && !beliefsBusy) return null;

  return (
    <div className="border-t border-friction-border bg-friction-darker/60">
      {/* Collapsed header strip */}
      <button
        onClick={() => setExpanded((p) => !p)}
        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-gray-400 hover:text-gray-200 transition-colors"
      >
        <Brain className="w-3.5 h-3.5 text-friction-amber shrink-0" />

        {/* Clarity bar */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-gray-500">
            Clarity
          </span>
          <div className="w-16 h-1.5 rounded-full bg-friction-surface overflow-hidden">
            <div
              className="h-full rounded-full bg-friction-amber transition-all duration-500"
              style={{ width: `${Math.round(clarity * 100)}%` }}
            />
          </div>
          <span className="tabular-nums w-7 text-right">
            {Math.round(clarity * 100)}%
          </span>
        </div>

        {/* Readiness badge */}
        <span
          className={cn(
            'px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider font-semibold',
            readinessColors[readiness],
          )}
        >
          {readiness}
        </span>

        {/* Counts */}
        <span className="ml-auto text-gray-500 tabular-nums">
          {beliefs.length}b · {gaps.length}g · {moves.length}m
        </span>

        {beliefsBusy ? (
          <Loader2 className="w-3 h-3 animate-spin text-friction-amber" />
        ) : expanded ? (
          <ChevronDown className="w-3 h-3" />
        ) : (
          <ChevronUp className="w-3 h-3" />
        )}
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-3 max-h-64 overflow-y-auto text-xs">
              {/* Recent changes */}
              {changes.length > 0 && (
                <Section icon={Lightbulb} label="Changes" color="text-purple-400">
                  {changes.slice(0, 5).map((c, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span
                        className={cn(
                          'shrink-0 uppercase text-[9px] font-bold tracking-wider mt-0.5',
                          c.action === 'created'
                            ? 'text-green-400'
                            : c.action === 'removed'
                              ? 'text-red-400'
                              : 'text-friction-amber',
                        )}
                      >
                        {c.action}
                      </span>
                      <span className="text-gray-300">{c.text}</span>
                      {c.confidence?.after != null && (
                        <span className="shrink-0 text-gray-500 tabular-nums ml-auto">
                          {Math.round(c.confidence.after * 100)}%
                        </span>
                      )}
                    </li>
                  ))}
                </Section>
              )}

              {/* Beliefs */}
              {beliefs.length > 0 && (
                <Section icon={Brain} label="Beliefs" color="text-friction-amber">
                  {beliefs.slice(0, 8).map((b) => (
                    <li key={b.id} className="flex items-start gap-1.5">
                      <span className="text-gray-300 flex-1">{b.text}</span>
                      <span className="shrink-0 text-gray-500 tabular-nums">
                        {Math.round(b.confidence * 100)}%
                      </span>
                    </li>
                  ))}
                  {beliefs.length > 8 && (
                    <li className="text-gray-600">+{beliefs.length - 8} more</li>
                  )}
                </Section>
              )}

              {/* Goals */}
              {goals.length > 0 && (
                <Section icon={Target} label="Goals" color="text-green-400">
                  {goals.map((g, i) => (
                    <li key={i} className="text-gray-300">{g}</li>
                  ))}
                </Section>
              )}

              {/* Gaps */}
              {gaps.length > 0 && (
                <Section icon={ShieldAlert} label="Gaps" color="text-red-400">
                  {gaps.map((g, i) => (
                    <li key={i} className="text-gray-300">{g}</li>
                  ))}
                </Section>
              )}

              {/* Suggested Moves */}
              {moves.length > 0 && (
                <Section icon={CircleDot} label="Next Moves" color="text-blue-400">
                  {moves.slice(0, 4).map((m, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-gray-300 flex-1">
                        <span className="font-medium text-gray-200">
                          {m.action}
                        </span>{' '}
                        {m.target}
                      </span>
                      <span className="shrink-0 text-gray-500 tabular-nums">
                        v{m.value.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </Section>
              )}

              <p className="text-[10px] text-gray-600 text-right">
                Powered by{' '}
                <a
                  href="https://thinkn.ai/dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-gray-400"
                >
                  thinkn.ai
                </a>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Section({
  icon: Icon,
  label,
  color,
  children,
}: {
  icon: typeof Brain;
  label: string;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className={cn('flex items-center gap-1 mb-1 font-semibold', color)}>
        <Icon className="w-3 h-3" />
        {label}
      </div>
      <ul className="space-y-1 pl-4">{children}</ul>
    </div>
  );
}
