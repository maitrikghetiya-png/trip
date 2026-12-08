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
import { Alert, Badge, Button, Card, Input, Select, Skeleton } from '../components/ui/primitives';
import { ModeIcon } from '../components/widgets/ModeIcon';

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
    const shareText = `TripPivot Shared Itinerary (DEMO MODE): ${activeTrip.title} (${activeTrip.origin} -> ${activeTrip.destination}, ${activeTrip.startDate} to ${activeTrip.endDate})`;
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
    return <Card className="text-center py-10 text-slate-400">Select a trip to collaborate.</Card>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Group Trip Collaboration</h2>
          <p className="text-xs text-slate-400">
            Members, preferences, shared itinerary, alternative voting, and owner final approval for{' '}
            <strong>{activeTrip.title}</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="amber">DEMO COLLABORATION MODE</Badge>
          <Button size="sm" variant="secondary" onClick={handleShareItinerary}>
            <Share2 className="h-3.5 w-3.5" /> Share Itinerary
          </Button>
        </div>
      </div>

      {demoNotice && <Alert tone="info">{demoNotice}</Alert>}
      {shareMsg && <Alert tone="success">{shareMsg}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {loading && <Skeleton className="h-40 w-full" />}

      {!loading && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Members & Preferences */}
          <Card className="space-y-4">
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-400" /> Members & Preferences ({collaborators.length})
            </h3>
            <div className="space-y-2.5">
              {collaborators.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-white"
                        style={{ backgroundColor: c.avatarColor }}
                      >
                        {c.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-white">{c.name}</div>
                        <div className="text-[11px] text-slate-400">{c.email}</div>
                      </div>
                    </div>
                    <Badge tone={c.role === 'organizer' ? 'indigo' : 'slate'}>
                      {c.role === 'organizer' ? 'Owner' : c.role}
                    </Badge>
                  </div>
                  {c.preferences && (
                    <div className="text-[11px] text-cyan-200/90 bg-slate-900/90 rounded px-2 py-1 border border-slate-800">
                      Prefs: {c.preferences}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleInvite} className="space-y-2.5 pt-3 border-t border-slate-800">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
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
                Add Member
              </Button>
            </form>
          </Card>

          {/* Shared Itinerary + Voting + Owner Approval */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="space-y-3">
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Route className="h-4 w-4 text-indigo-400" /> Shared Itinerary
              </h3>
              {activeTrip.segments.length === 0 ? (
                <div className="text-xs text-slate-400 py-4">No itinerary legs yet.</div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {activeTrip.segments.map((seg) => (
                    <div
                      key={seg.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-center gap-2.5"
                    >
                      <ModeIcon mode={seg.mode} className="h-4 w-4 text-indigo-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {seg.origin} → {seg.destination}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {seg.carrierCode} · {seg.status.replace('_', ' ')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <ThumbsUp className="h-4 w-4 text-emerald-400" /> Alternative Transport & Activity Voting
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Acting as:</span>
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
                <div className="text-xs text-slate-400 py-4">
                  No voting options active for this trip yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {voteOptions.map((opt) => {
                    const isApproved = finalApproval?.optionId === opt.id;
                    return (
                      <div
                        key={opt.id}
                        className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                          isApproved
                            ? 'border-emerald-500/50 bg-emerald-950/20'
                            : 'border-slate-800 bg-slate-950/60'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Badge tone={opt.kind === 'transport' ? 'indigo' : 'cyan'}>
                              {opt.kind}
                            </Badge>
                            <span className="text-sm font-medium text-white">{opt.title}</span>
                            {isApproved && <Badge tone="emerald">Owner Approved</Badge>}
                          </div>
                          <div className="text-xs text-slate-400">{opt.detail}</div>
                          <div className="text-[11px] text-slate-400">
                            Votes: <strong>{opt.votes}</strong> ({opt.voters.join(', ') || 'None'})
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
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
                    );
                  })}

                  {recoveryWidget?.options.map((opt) => (
                    <div
                      key={opt.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-medium text-white">{opt.label}</div>
                        <div className="text-xs text-slate-400">
                          ${opt.totalNewCostUsd} · {opt.reliabilityScore}% reliable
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
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-cyan-400" /> Group Discussion
              </h3>

              {comments.length === 0 ? (
                <div className="text-sm text-slate-400 py-4 text-center">
                  No comments yet. Start the discussion below.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {comments.map((cmt) => (
                    <div
                      key={cmt.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-indigo-300">{cmt.authorName}</span>
                        <span className="text-slate-500">
                          {new Date(cmt.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-slate-200">{cmt.message}</p>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleComment}
                className="flex flex-wrap gap-2 pt-3 border-t border-slate-800"
              >
                <Input
                  className="w-36"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                />
                <Input
                  className="flex-1 min-w-[200px]"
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
