'use client';
/**
 * @fileOverview /app/community — Guardian Hub
 * Points & Rewards Engine, Leaderboard, Badges, Rewards Redemption.
 *
 * Points system (awarded server-side on report status changes):
 *   +5   report submitted
 *   +10  AI-classified as valid
 *   +15  report leads to task
 *   +50  incident prevented
 *   +25  Safety Mode session ended normally
 *   +100 7-day reporting streak
 */

import { useFirestore, useCollection, useUser } from '@/firebase';
import { query, collection, orderBy, limit } from 'firebase/firestore';
import { useMemo, useState } from 'react';
import {
  Trophy, Star, Shield, Gift, TrendingUp, Users, Award, Zap,
  Loader2, CheckCircle2, Lock, ChevronRight, Flame, Target,
  HeartHandshake, Accessibility, X
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { RoleGuard } from '@/components/auth/RoleGuard';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

// ─── Badge Definitions ───────────────────────────────────────────────────────

const BADGE_DEFS = [
  {
    id: 'first_report',
    label: 'First Report',
    hindi: 'पहली रिपोर्ट',
    icon: Award,
    color: 'bg-blue-500',
    glow: 'shadow-blue-500/40',
    pointThreshold: 5,
    description: 'Submit your first safety report',
  },
  {
    id: 'streak_7',
    label: '7-Day Streak',
    hindi: '7 दिन की श्रृंखला',
    icon: Flame,
    color: 'bg-orange-500',
    glow: 'shadow-orange-500/40',
    pointThreshold: 100,
    description: 'Report at least 1 valid issue per week for 7 days',
  },
  {
    id: 'incident_prevented',
    label: 'Incident Prevented',
    hindi: 'घटना रोकी',
    icon: Shield,
    color: 'bg-green-600',
    glow: 'shadow-green-500/40',
    pointThreshold: 50,
    description: 'Your report triggered a successful intervention',
  },
  {
    id: 'safety_guardian',
    label: 'Safety Guardian',
    hindi: 'सुरक्षा संरक्षक',
    icon: HeartHandshake,
    color: 'bg-purple-600',
    glow: 'shadow-purple-500/40',
    pointThreshold: 200,
    description: 'Accumulated 200+ safety points',
  },
  {
    id: 'accessibility_hero',
    label: 'Accessibility Hero',
    hindi: 'सुगमता नायक',
    icon: Accessibility,
    color: 'bg-pink-500',
    glow: 'shadow-pink-500/40',
    pointThreshold: 300,
    description: 'Reported 3+ accessibility issues',
  },
  {
    id: 'top_reporter',
    label: 'Gold Reporter',
    hindi: 'स्वर्ण रिपोर्टर',
    icon: Trophy,
    color: 'bg-yellow-500',
    glow: 'shadow-yellow-500/40',
    pointThreshold: 340,
    description: 'Reached top 10 on the station leaderboard',
  },
];

const TIER_THRESHOLDS = [
  { name: 'Citizen Guardian', min: 0,   max: 99,  color: 'text-slate-400', bg: 'bg-slate-100' },
  { name: 'Safety Sentinel',  min: 100, max: 249, color: 'text-blue-600',  bg: 'bg-blue-50' },
  { name: 'Silver Reporter',  min: 250, max: 499, color: 'text-violet-600', bg: 'bg-violet-50' },
  { name: 'Gold Reporter',    min: 500, max: 999, color: 'text-amber-600',  bg: 'bg-amber-50' },
  { name: 'Platinum Guardian',min: 1000, max: Infinity, color: 'text-emerald-600', bg: 'bg-emerald-50' },
];

function getTier(points: number) {
  return TIER_THRESHOLDS.find(t => points >= t.min && points <= t.max) ?? TIER_THRESHOLDS[0];
}

function getNextTier(points: number) {
  const idx = TIER_THRESHOLDS.findIndex(t => points >= t.min && points <= t.max);
  return idx < TIER_THRESHOLDS.length - 1 ? TIER_THRESHOLDS[idx + 1] : null;
}

// ─── Rewards ─────────────────────────────────────────────────────────────────

const REWARDS = [
  {
    id: 'irctc_10',
    label: '₹10 IRCTC Voucher',
    cost: 100,
    icon: Gift,
    code: `SAFE-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    available: true,
  },
  {
    id: 'priority_wl',
    label: 'Priority Waitlist Upgrade',
    cost: 500,
    icon: Target,
    code: null,
    available: true,
  },
  {
    id: 'irctc_50',
    label: '₹50 IRCTC Voucher',
    cost: 1000,
    icon: Star,
    code: null,
    available: false,
  },
];

// ─── Main Component ──────────────────────────────────────────────────────────

export default function CommunityPage() {
  const { t } = useTranslation();
  const db = useFirestore();
  const { profile } = useUser();
  const [redeemReward, setRedeemReward] = useState<typeof REWARDS[0] | null>(null);
  const [redeemed, setRedeemed] = useState(false);

  const { data: topUsers, loading } = useCollection(
    useMemo(() =>
      db ? query(collection(db, 'users'), orderBy('points', 'desc'), limit(10)) : null,
    [db])
  );

  const userPoints = profile?.points ?? 0;
  const tier = getTier(userPoints);
  const nextTier = getNextTier(userPoints);
  const progressToNext = nextTier
    ? Math.min(100, ((userPoints - tier.min) / (nextTier.min - tier.min)) * 100)
    : 100;

  const unlockedBadges = BADGE_DEFS.filter(b => userPoints >= b.pointThreshold);
  const lockedBadges = BADGE_DEFS.filter(b => userPoints < b.pointThreshold);

  const impactCount = 12;

  const handleRedeem = (reward: typeof REWARDS[0]) => {
    if (userPoints < reward.cost) {
      return;
    }
    setRedeemReward(reward);
    setRedeemed(false);
  };

  const POINTS_BREAKDOWN = [
    { label: 'Report Submitted',         pts: '+5',   icon: '📤' },
    { label: 'AI-Classified as Valid',   pts: '+10',  icon: '🤖' },
    { label: 'Report Led to Task',       pts: '+15',  icon: '✅' },
    { label: 'Incident Prevented',       pts: '+50',  icon: '🛡️' },
    { label: 'Safety Mode Completed',    pts: '+25',  icon: '🔒' },
    { label: '7-Day Reporting Streak',   pts: '+100', icon: '🔥' },
  ];

  return (
    <RoleGuard allowedRoles={['passenger']}>
      <div className="min-h-screen bg-slate-50 pb-24">

        {/* ── Hero Header ─────────────────────────────────────── */}
        <header className="relative bg-ir-navy text-white overflow-hidden">
          {/* Decorative background */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-64 h-64 bg-status-safe rounded-full -translate-y-32 translate-x-32" />
            <div className="absolute bottom-0 left-0 w-40 h-40 bg-ir-saffron rounded-full translate-y-20 -translate-x-20" />
          </div>

          <div className="relative p-6 space-y-5">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-3xl font-headline font-bold tracking-tight">Guardian Hub</h1>
                <p className="text-xs text-white/60 font-bold uppercase tracking-widest mt-0.5">
                  {profile?.homeStation || 'NDLS'} Station Community
                </p>
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full border border-white/10">
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                <span className="font-headline font-bold text-lg">{userPoints.toLocaleString()}</span>
              </div>
            </div>

            {/* Tier progress card */}
            <div className="bg-white/10 border border-white/10 p-5 rounded-3xl space-y-4 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest">Current Tier</p>
                  <p className="font-headline font-bold text-xl text-white">{tier.name}</p>
                </div>
                {nextTier && (
                  <div className="text-right">
                    <p className="text-[9px] font-bold text-white/50 uppercase tracking-widest">Next Tier</p>
                    <p className="text-sm font-bold text-ir-saffron">{nextTier.name}</p>
                    <p className="text-[9px] text-white/40">{nextTier.min - userPoints} pts away</p>
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-status-safe to-ir-saffron rounded-full transition-all duration-700"
                    style={{ width: `${progressToNext}%` }}
                  />
                </div>
                <p className="text-[9px] text-white/40 font-bold">{Math.round(progressToNext)}% to {nextTier?.name || 'Max Tier'}</p>
              </div>
            </div>

            {/* Community impact */}
            <div className="flex items-center gap-3 bg-status-safe/20 border border-status-safe/30 p-4 rounded-2xl">
              <Users className="w-6 h-6 text-status-safe shrink-0" />
              <div>
                <p className="text-sm font-bold text-white">
                  Community prevented <span className="text-status-safe">{impactCount} incidents</span> this month
                </p>
                <p className="text-[10px] text-white/50">RailSentinel NDLS safety network</p>
              </div>
            </div>
          </div>
        </header>

        <main className="p-5 space-y-8 max-w-lg mx-auto">

          {/* ── Badges ──────────────────────────────────────────── */}
          <section className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">My Achievements</h2>
              <span className="text-[9px] font-bold text-ir-navy">{unlockedBadges.length}/{BADGE_DEFS.length} unlocked</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {BADGE_DEFS.map(b => {
                const unlocked = userPoints >= b.pointThreshold;
                return (
                  <div
                    key={b.id}
                    title={b.description}
                    className={cn(
                      'relative p-4 rounded-3xl border-2 flex flex-col items-center gap-2 text-center transition-all duration-300',
                      unlocked
                        ? `bg-white border-transparent shadow-lg ${b.glow} shadow-md`
                        : 'bg-white/60 border-slate-100 opacity-40 grayscale'
                    )}
                  >
                    {unlocked && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-status-safe rounded-full flex items-center justify-center">
                        <CheckCircle2 className="w-3 h-3 text-white" />
                      </div>
                    )}
                    {!unlocked && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-slate-300 rounded-full flex items-center justify-center">
                        <Lock className="w-2.5 h-2.5 text-white" />
                      </div>
                    )}
                    <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md', b.color)}>
                      <b.icon className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-[9px] font-bold uppercase leading-tight text-ir-navy">{b.label}</p>
                      <p className="text-[8px] text-slate-400 mt-0.5">{b.hindi}</p>
                    </div>
                    {!unlocked && (
                      <p className="text-[8px] text-slate-400 font-bold">{b.pointThreshold} pts</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* ── How Points Work ─────────────────────────────────── */}
          <section className="bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm">
            <div className="p-5 border-b border-slate-50">
              <h2 className="text-sm font-bold text-ir-navy flex items-center gap-2">
                <Zap className="w-4 h-4 text-ir-saffron" /> How You Earn Points
              </h2>
            </div>
            <div className="divide-y divide-slate-50">
              {POINTS_BREAKDOWN.map(item => (
                <div key={item.label} className="flex items-center justify-between px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className="text-base">{item.icon}</span>
                    <span className="text-xs font-medium text-ir-navy">{item.label}</span>
                  </div>
                  <span className="text-xs font-bold text-status-safe font-mono">{item.pts}</span>
                </div>
              ))}
            </div>
          </section>

          {/* ── Rewards ─────────────────────────────────────────── */}
          <section className="space-y-4">
            <div className="flex justify-between items-center px-1">
              <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Rewards</h2>
              <span className="text-[9px] font-bold text-ir-saffron uppercase">Your balance: {userPoints} pts</span>
            </div>
            <div className="space-y-3">
              {REWARDS.map(r => {
                const canRedeem = userPoints >= r.cost && r.available;
                return (
                  <div
                    key={r.id}
                    className={cn(
                      'p-5 rounded-3xl border flex items-center justify-between transition-all',
                      canRedeem
                        ? 'bg-white border-slate-200 shadow-sm hover:shadow-md'
                        : 'bg-slate-50 border-dashed border-slate-200 opacity-60'
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center', canRedeem ? 'bg-ir-navy/5' : 'bg-slate-100')}>
                        <r.icon className={cn('w-6 h-6', canRedeem ? 'text-ir-navy' : 'text-slate-400')} />
                      </div>
                      <div>
                        <p className={cn('font-bold text-sm', canRedeem ? 'text-ir-navy' : 'text-slate-400')}>{r.label}</p>
                        <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">
                          {r.cost} pts required
                          {!r.available && ' · Coming soon'}
                        </p>
                      </div>
                    </div>
                    {r.available ? (
                      <Button
                        size="sm"
                        variant={canRedeem ? 'default' : 'outline'}
                        className={cn('rounded-xl text-[10px] font-bold uppercase h-9',
                          canRedeem ? 'bg-ir-navy text-white' : 'border-slate-200 text-slate-400 cursor-not-allowed'
                        )}
                        onClick={() => canRedeem && handleRedeem(r)}
                        disabled={!canRedeem}
                      >
                        {canRedeem ? 'Redeem' : `Need ${r.cost - userPoints} more`}
                      </Button>
                    ) : (
                      <Badge className="bg-slate-100 text-slate-400 border-0 text-[9px]">Soon</Badge>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-[9px] text-center text-muted-foreground italic font-medium px-4">
              Coming soon: Real rewards in partnership with IRCTC — ₹50 vouchers, platform priority upgrades, and more.
            </p>
          </section>

          {/* ── Leaderboard ─────────────────────────────────────── */}
          <section className="space-y-4">
            <h2 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1">
              Top Reporters — {profile?.homeStation || 'New Delhi'} Station · This Month
            </h2>
            <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
              {loading && (
                <div className="p-8 flex justify-center">
                  <Loader2 className="animate-spin text-slate-300 w-6 h-6" />
                </div>
              )}
              {!loading && (!topUsers || topUsers.length === 0) && (
                <div className="p-8 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
                  Be the first reporter this month!
                </div>
              )}
              {topUsers?.map((u, i) => {
                const pts = (u as any).points ?? 0;
                const uTier = getTier(pts);
                const isMe = (u as any).uid === profile?.uid || u.id === profile?.uid;
                const medals = ['🥇', '🥈', '🥉'];
                return (
                  <div
                    key={u.id}
                    className={cn(
                      'px-5 py-4 flex items-center justify-between border-b border-slate-50 last:border-0 transition-colors',
                      isMe ? 'bg-ir-navy/5' : 'hover:bg-slate-50/50'
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-7 text-center text-base">
                        {i < 3 ? medals[i] : <span className="text-xs font-bold text-slate-300 font-mono">{i + 1}</span>}
                      </span>
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-ir-navy to-ir-blue flex items-center justify-center text-white text-[11px] font-bold uppercase shadow-sm">
                        {((u as any).name || 'U').charAt(0)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-ir-navy">
                          {isMe ? 'You' : `User ···${(u.id || '').slice(-4)}`}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={cn('text-[8px] font-bold px-1.5 py-0.5 rounded-full', uTier.bg, uTier.color)}>
                            {uTier.name}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-ir-navy font-mono">{pts.toLocaleString()}</span>
                      <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>

        {/* ── Redeem Modal ────────────────────────────────────── */}
        {redeemReward && (
          <div className="fixed inset-0 z-[100] bg-ir-navy/90 backdrop-blur-md flex items-end sm:items-center justify-center p-5">
            <div className="bg-white w-full max-w-sm rounded-[40px] overflow-hidden animate-in slide-in-from-bottom-4 duration-300 shadow-2xl">
              {!redeemed ? (
                <div className="p-8 text-center space-y-5">
                  <div className="w-20 h-20 bg-ir-navy/5 rounded-full flex items-center justify-center mx-auto">
                    <redeemReward.icon className="w-10 h-10 text-ir-navy" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-2xl font-headline font-bold text-ir-navy">Redeem {redeemReward.label}?</h3>
                    <p className="text-sm text-muted-foreground">
                      This will deduct <strong>{redeemReward.cost} points</strong> from your balance.
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 pt-2">
                    <Button className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold" onClick={() => setRedeemed(true)}>
                      Confirm Redemption
                    </Button>
                    <Button variant="ghost" className="w-full text-slate-400 font-bold" onClick={() => setRedeemReward(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center space-y-5 animate-in zoom-in duration-400">
                  <div className="w-20 h-20 bg-status-safe/10 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-10 h-10 text-status-safe" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-2xl font-headline font-bold text-ir-navy">Redeemed!</h3>
                    <p className="text-sm text-muted-foreground">Your voucher code for the IRCTC Rail Connect app:</p>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl font-code font-bold text-xl border-2 border-dashed border-slate-200 tracking-widest">
                    {redeemReward.code || 'SAFE-HUB-2026'}
                  </div>
                  <p className="text-[10px] text-muted-foreground italic">
                    Redeem at IRCTC app → My Vouchers → Enter Code
                  </p>
                  <Button className="w-full h-14 bg-ir-navy text-white rounded-2xl font-bold" onClick={() => { setRedeemReward(null); setRedeemed(false); }}>
                    Done
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
