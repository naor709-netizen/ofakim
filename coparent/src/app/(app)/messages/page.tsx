'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase-browser';
import { useSession, parentColor, parentTint } from '@/lib/session';
import { EmptyState, PageHeader, ParentBadge } from '@/components/ui';
import { MESSAGE_TOPICS, topicLabel } from '@/lib/vocab';
import { formatDateFull, relativeTime, toDateKey } from '@/lib/dates';
import type { Message, MessageTopic } from '@/lib/types';

export default function MessagesPage() {
  const { profile, parents, coParent } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<MessageTopic | 'all'>('all');
  const [topic, setTopic] = useState<MessageTopic>('general');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const familyId = profile?.family_id ?? null;

  const load = useCallback(async () => {
    if (!familyId) return;
    const { data } = await supabase()
      .from('messages')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: true })
      .limit(500);
    setMessages((data as Message[]) ?? []);
    setLoading(false);
  }, [familyId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!familyId) return;
    const channel = supabase()
      .channel(`messages-${familyId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `family_id=eq.${familyId}`,
        },
        (payload: { new: Message }) => {
          const incoming = payload.new;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .subscribe();

    return () => {
      void supabase().removeChannel(channel);
    };
  }, [familyId]);

  const visible = useMemo(
    () => (filter === 'all' ? messages : messages.filter((m) => m.topic === filter)),
    [messages, filter]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [visible.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!profile?.family_id || body.trim().length === 0) return;
    setSending(true);

    const { data } = await supabase()
      .from('messages')
      .insert({
        family_id: profile.family_id,
        author_id: profile.id,
        topic,
        body: body.trim(),
      })
      .select()
      .maybeSingle();

    if (data) {
      setMessages((prev) =>
        prev.some((m) => m.id === (data as Message).id) ? prev : [...prev, data as Message]
      );
      setBody('');
    }

    setSending(false);
  }

  // Group by calendar day so the thread reads as a record.
  const grouped = useMemo(() => {
    const groups: { date: string; items: Message[] }[] = [];
    visible.forEach((m) => {
      const key = toDateKey(new Date(m.created_at));
      const last = groups[groups.length - 1];
      if (last?.date === key) last.items.push(m);
      else groups.push({ date: key, items: [m] });
    });
    return groups;
  }, [visible]);

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 170px)' }}>
      <PageHeader
        title="הודעות"
        subtitle={coParent ? `שיחה עם ${coParent.full_name}` : 'ממתין לצירוף הצד השני'}
      />

      <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
        <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} label="הכל" />
        {MESSAGE_TOPICS.map((t) => {
          const count = messages.filter((m) => m.topic === t.id).length;
          if (count === 0 && filter !== t.id) return null;
          return (
            <FilterChip
              key={t.id}
              active={filter === t.id}
              onClick={() => setFilter(t.id)}
              label={t.label}
              color={t.color}
              tint={t.tint}
              count={count}
            />
          );
        })}
      </div>

      <div
        className="card flex-1 overflow-y-auto p-4"
        style={{ minHeight: 200 }}
      >
        {loading ? (
          <div className="text-center py-10" style={{ color: 'var(--ink4)' }}>טוען…</div>
        ) : grouped.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <EmptyStateInline />
          </div>
        ) : (
          <>
            {grouped.map((group) => (
              <div key={group.date}>
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1" style={{ height: 1, background: 'var(--line2)' }} />
                  <span style={{ fontSize: 11.5, color: 'var(--ink4)' }}>
                    {formatDateFull(group.date)}
                  </span>
                  <div className="flex-1" style={{ height: 1, background: 'var(--line2)' }} />
                </div>

                <div className="space-y-2.5">
                  {group.items.map((m) => {
                    const author = parents.find((p) => p.id === m.author_id) ?? null;
                    const mine = m.author_id === profile?.id;
                    const topicSpec = MESSAGE_TOPICS.find((t) => t.id === m.topic);

                    return (
                      <div
                        key={m.id}
                        className={`flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}
                      >
                        <ParentBadge parent={author} size={28} />
                        <div style={{ maxWidth: '78%' }}>
                          <div
                            className="rounded-2xl px-3.5 py-2.5"
                            style={{
                              background: mine ? parentTint(author) : 'var(--paper2)',
                              borderTopRightRadius: mine ? 4 : undefined,
                              borderTopLeftRadius: mine ? undefined : 4,
                            }}
                          >
                            <div
                              className="chip mb-1.5"
                              style={{
                                background: topicSpec?.tint ?? 'var(--paper2)',
                                color: topicSpec?.color ?? 'var(--ink3)',
                                fontSize: 10.5,
                                padding: '1px 8px',
                              }}
                            >
                              {topicLabel(m.topic)}
                            </div>
                            <div
                              style={{
                                fontSize: 14,
                                color: 'var(--ink)',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                              }}
                            >
                              {m.body}
                            </div>
                          </div>
                          <div
                            className={`flex gap-2 mt-1 ${mine ? 'justify-end' : ''}`}
                            style={{ fontSize: 11, color: 'var(--ink4)' }}
                          >
                            <span style={{ color: parentColor(author) }}>
                              {author?.full_name.split(' ')[0] ?? '—'}
                            </span>
                            <span>{relativeTime(m.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      <form onSubmit={send} className="card p-3 mt-3">
        <div className="flex gap-1.5 mb-2.5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          {MESSAGE_TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTopic(t.id)}
              className="chip whitespace-nowrap"
              style={{
                background: topic === t.id ? t.tint : 'transparent',
                color: topic === t.id ? t.color : 'var(--ink4)',
                border: `1px solid ${topic === t.id ? t.color : 'var(--line2)'}`,
                cursor: 'pointer',
                fontWeight: topic === t.id ? 600 : 500,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 items-end">
          <textarea
            className="field flex-1"
            rows={1}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                void send(e as unknown as React.FormEvent);
              }
            }}
            placeholder="הודעה בנושא הילדה…"
            style={{ resize: 'none', minHeight: 42, maxHeight: 130 }}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={sending || body.trim().length === 0}
            style={{ height: 42 }}
          >
            שליחה
          </button>
        </div>

        <div style={{ fontSize: 11, color: 'var(--ink4)', marginTop: 7 }}>
          הודעות נשמרות לצמיתות ואינן ניתנות לעריכה או למחיקה בידי אף אחד מהצדדים.
        </div>
      </form>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  color = 'var(--ink)',
  tint = 'var(--paper2)',
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  color?: string;
  tint?: string;
  count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className="chip whitespace-nowrap"
      style={{
        background: active ? tint : 'var(--surface)',
        color: active ? color : 'var(--ink3)',
        border: `1px solid ${active ? color : 'var(--line)'}`,
        cursor: 'pointer',
        fontWeight: active ? 600 : 500,
      }}
    >
      {label}
      {count !== undefined && count > 0 && (
        <span style={{ opacity: 0.6 }}>{count}</span>
      )}
    </button>
  );
}

function EmptyStateInline() {
  return (
    <EmptyState
      icon="✉"
      title="עדיין אין הודעות"
      hint="כל הודעה משויכת לנושא. זה שומר על השיחה עניינית ומאפשר למצוא דברים בהמשך."
    />
  );
}
