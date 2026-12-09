import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Route,
  Send,
  Share2,
  ThumbsUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  Collaborator,
  GroupVoteOption,
  RecoveryPlanWidgetPayload,
  Trip,
  TripComment,
} from '../types/domain';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Skeleton,
} from '../components/ui/primitives';
import { ModeIcon } from '../components/widgets/ModeIcon';

/* Tasteful, role-driven avatar tones so collaborator chips read as a set
 * rather than a rainbow of raw data colours. */
const avatarTone: Record<Collaborator['role'], string> = {
  organizer: 'bg-brand-600 text-white ring-brand-100',
  traveler: 'bg-ink-800 text-white ring-ink-200',
  viewer: 'bg-ink-100 text-ink-600 ring-ink-200',
};

export function CollaborationPage({
  activeTrip,
  recoveryWidget,
  onSetRecoveryWidget,
}: {
  activeTrip?: Trip;
  recoveryWidget?: RecoveryPlanWidgetPayload | null;
  onSetRecoveryWidget?: (w: RecoveryPlanWidgetPayload) => void;
}) {
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [comments, setComments] = useState<TripComment[]>([]);
  const [voteOptions, setVoteOptions] = useState<GroupVoteOption[]>([]);
  const [finalApproval, setFinalApproval] = useState<{
    approvedBy: string;
    approvedAt: string;
    optionId: string;
  } | null>(null);
  const [demoNotice, setDemoNotice] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'organizer' | 'traveler' | 'viewer'>('traveler');
  const [preferences, setPreferences] = useState('High-speed rail · Window seat');

  const [activeVoter, setActiveVoter] = useState('Maya Chen');
  const [authorName, setAuthorName] = useState('Maya Chen');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async (tripId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCollaboration(tripId);
      setCollaborators(res.collaborators);
      setComments(res.comments);
      setVoteOptions(res.voteOptions ?? []);
      setFinalApproval(res.finalApproval ?? null);
      setDemoNotice(res.demoNotice ?? '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collaboration data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTrip) {
      loadData(activeTrip.id);
    }
  }, [activeTrip?.id]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !name.trim() || !email.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.addCollaborator(activeTrip.id, {
        name: name.trim(),
        email: email.trim(),
        role,
        preferences: preferences.trim(),
      });
      setName('');
      setEmail('');
      await loadData(activeTrip.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoteGroupOption = async (optionId: string) => {
    if (!activeTrip) return;
    setError(null);
    try {
      const res = await api.castGroupVote(activeTrip.id, optionId, activeVoter);
      setVoteOptions(res.voteOptions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vote failed');
    }
  };

  const handleOwnerApprove = async (optionId: string) => {
    if (!activeTrip) return;
    setError(null);
    try {
      const res = await api.approveFinalGroupPlan(activeTrip.id, optionId, activeVoter);
      setFinalApproval(res.finalApproval);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Owner approval failed');
    }
  };

  const handleShareItinerary = async () => {
    if (!activeTrip) return;
    const shareText = `Yasta Shared Itinerary (DEMO MODE): ${activeTrip.title} (${activeTrip.origin} -> ${activeTrip.destination}, ${activeTrip.startDate} to ${activeTrip.endDate})`;
    try {
      await navigator.clipboard.writeText(shareText);
      setShareMsg('Copied demo shareable itinerary summary to clipboard.');
    } catch {
      setShareMsg(shareText);
    }
    setTimeout(() => setShareMsg(null), 4000);
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTrip || !message.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.addComment(activeTrip.id, {
        authorName: authorName.trim() || 'Maya Chen',
        message: message.trim(),
      });
      setMessage('');
      await loadData(activeTrip.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoteRecovery = async (planId: string, optionId: string) => {
    const res = await api.voteRecoveryOption(planId, optionId);
    if (recoveryWidget && onSetRecoveryWidget) {
      onSetRecoveryWidget({ ...recoveryWidget, options: res.plan.options });
    }
  };

  if (!activeTrip) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Collaboration"
          title="Group Trip Collaboration"
          description="Align members, capture preferences, and reach a decision together."
          icon={Users}
        />
        <EmptyState
          icon={Users}
          title="No trip selected"
          description="Select a trip to collaborate with your group."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Collaboration"
        title="Group Trip Collaboration"
        description={`Members, preferences, shared itinerary, alternative voting, and owner final approval for ${activeTrip.title}.`}
        icon={Users}
        actions={
          <>
            <Badge tone="amber">DEMO COLLABORATION MODE</Badge>
            <Button size="sm" variant="secondary" onClick={handleShareItinerary}>
              <Share2 className="h-3.5 w-3.5" /> Share Itinerary
            </Button>
          </>
        }
      />

      {demoNotice && <Alert tone="info">{demoNotice}</Alert>}
      {shareMsg && <Alert tone="success">{shareMsg}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {loading && <Skeleton className="h-40 w-full" />}

      {!loading && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Members & Preferences */}
          <Card className="space-y-4">
            <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                <Users className="h-4 w-4" />
              </span>
              Members & Preferences
              <span className="ml-auto text-xs font-medium text-ink-400">
                {collaborators.length}
              </span>
            </h3>

            <div className="space-y-2.5">
              {collaborators.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-ink-200 bg-ink-50/60 p-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ring-2 ${avatarTone[c.role]}`}
                      >
                        {c.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-ink-900">
                          {c.name}
                        </div>
                        <div className="truncate text-[11px] text-ink-500">{c.email}</div>
                      </div>
                    </div>
                    <Badge tone={c.role === 'organizer' ? 'brand' : 'slate'}>
                      {c.role === 'organizer' ? 'Owner' : c.role}
                    </Badge>
                  </div>
                  {c.preferences && (
                    <div className="mt-2.5 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-[11px] leading-snug text-ink-600">
                      <span className="font-semibold text-ink-500">Preferences · </span>
                      {c.preferences}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleInvite}
              className="space-y-2.5 border-t border-ink-200 pt-4"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-500">
                <UserPlus className="h-3.5 w-3.5" /> Invite Member
              </div>
              <Input
                required
                placeholder="Full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                required
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                placeholder="Travel preferences (e.g. Rail preferred)"
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
              />
              <Select
                value={role}
                onChange={(e) => setRole(e.target.value as 'organizer' | 'traveler' | 'viewer')}
              >
                <option value="traveler">Traveler</option>
                <option value="organizer">Owner / Organizer</option>
                <option value="viewer">Viewer</option>
              </Select>
              <Button type="submit" size="sm" className="w-full" disabled={submitting}>
                <UserPlus className="h-3.5 w-3.5" /> Add Member
              </Button>
            </form>
          </Card>

          {/* Shared Itinerary + Voting + Owner Approval */}
          <div className="space-y-6 lg:col-span-2">
            <Card className="space-y-4">
              <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                  <Route className="h-4 w-4" />
                </span>
                Shared Itinerary
              </h3>
              {activeTrip.segments.length === 0 ? (
                <EmptyState
                  icon={Route}
                  title="No itinerary legs yet"
                  description="Add travel legs to share the route with your group."
                />
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {activeTrip.segments.map((seg) => (
                    <div
                      key={seg.id}
                      className="flex items-center gap-2.5 rounded-xl border border-ink-200 bg-ink-50/60 p-3 transition-colors hover:border-brand-200"
                    >
                      <ModeIcon mode={seg.mode} className="h-4 w-4 shrink-0 text-brand-600" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-ink-900">
                          {seg.origin} → {seg.destination}
                        </div>
                        <div className="truncate text-[11px] text-ink-500">
                          {seg.carrierCode} · {seg.status.replace('_', ' ')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-600">
                    <ThumbsUp className="h-4 w-4" />
                  </span>
                  Alternative Transport & Activity Voting
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-ink-500">Acting as</span>
                  <Select
                    className="w-40"
                    value={activeVoter}
                    onChange={(e) => setActiveVoter(e.target.value)}
                    aria-label="Acting member"
                  >
                    {collaborators.length > 0 ? (
                      collaborators.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name} ({c.role === 'organizer' ? 'Owner' : c.role})
                        </option>
                      ))
                    ) : (
                      <option value="Maya Chen">Maya Chen (Owner)</option>
                    )}
                  </Select>
                </div>
              </div>

              {finalApproval && (
                <Alert tone="success" title="Final Group Plan Approved by Owner">
                  Approved by <strong>{finalApproval.approvedBy}</strong> on{' '}
                  {new Date(finalApproval.approvedAt).toLocaleString()}.
                </Alert>
              )}

              {voteOptions.length === 0 && !recoveryWidget ? (
                <EmptyState
                  icon={ThumbsUp}
                  title="No voting options active"
                  description="Voting options will appear here once your group proposes alternatives."
                />
              ) : (
                <div className="space-y-2.5">
                  {voteOptions.map((opt) => {
                    const isApproved = finalApproval?.optionId === opt.id;
                    const hasVoted = opt.voters.includes(activeVoter);
                    return (
                      <div
                        key={opt.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          isApproved
                            ? 'border-emerald-200 bg-emerald-50/70'
                            : hasVoted
                              ? 'border-brand-300 bg-brand-50/50'
                              : 'border-ink-200 bg-ink-50/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge tone={opt.kind === 'transport' ? 'brand' : 'cyan'}>
                                {opt.kind}
                              </Badge>
                              <span className="text-sm font-semibold text-ink-900">
                                {opt.title}
                              </span>
                              {isApproved && <Badge tone="emerald">Owner Approved</Badge>}
                              {hasVoted && !isApproved && <Badge tone="brand">You voted</Badge>}
                            </div>
                            <div className="text-xs text-ink-500">{opt.detail}</div>
                            <div className="text-[11px] text-ink-500">
                              <strong className="font-semibold text-ink-700">{opt.votes}</strong>{' '}
                              vote{opt.votes === 1 ? '' : 's'} ·{' '}
                              {opt.voters.join(', ') || 'No votes yet'}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant={hasVoted ? 'secondary' : 'outline'}
                              onClick={() => handleVoteGroupOption(opt.id)}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" /> Vote ({opt.votes})
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => handleOwnerApprove(opt.id)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Owner Approve
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {recoveryWidget?.options.map((opt) => (
                    <div
                      key={opt.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-ink-50/60 p-4 transition-colors hover:border-brand-200"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink-900">{opt.label}</div>
                        <div className="text-xs text-ink-500">
                          ${opt.totalNewCostUsd} · {opt.reliabilityScore}% reliable ·{' '}
                          {opt.votes} vote{opt.votes === 1 ? '' : 's'}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleVoteRecovery(recoveryWidget.planId, opt.id)}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> Vote ({opt.votes})
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <h3 className="flex items-center gap-2 text-base font-semibold text-ink-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-100 bg-cyan-50 text-cyan-600">
                  <MessageSquare className="h-4 w-4" />
                </span>
                Group Discussion
                {comments.length > 0 && (
                  <span className="ml-auto text-xs font-medium text-ink-400">
                    {comments.length}
                  </span>
                )}
              </h3>

              {comments.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title="No comments yet"
                  description="Start the discussion below to align your group."
                />
              ) : (
                <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
                  {comments.map((cmt) => (
                    <div
                      key={cmt.id}
                      className="flex gap-3 rounded-xl border border-ink-200 bg-ink-50/60 p-3.5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-800 text-[11px] font-bold text-white ring-2 ring-ink-200">
                        {cmt.authorName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-0.5 flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-brand-700">
                            {cmt.authorName}
                          </span>
                          <span className="shrink-0 text-[11px] text-ink-400">
                            {new Date(cmt.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed text-ink-700">{cmt.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleComment}
                className="flex flex-wrap gap-2 border-t border-ink-200 pt-4"
              >
                <Input
                  className="w-36"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                />
                <Input
                  className="min-w-[200px] flex-1"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share a note on routes, timing, or recovery..."
                  required
                />
                <Button type="submit" disabled={submitting}>
                  <Send className="h-4 w-4" /> Post
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
