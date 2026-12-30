/**
 * Guest review: a client reviewer approves the items assigned to them through a secure link, with no account.
 * From "DS Studio — architecture, flows and agent roles", section 4:
 *
 *   email with a secure link → open on desktop or phone → review each assigned item on a real preview →
 *   approve (optional note) or request changes (say what) → the designer revises only that → re-review what changed
 *   → a sign-off record: who, when, and what they saw. A reviewer can pass the review to a colleague.
 *
 * The server owns `mvp.guest`: it makes the links (the token is shown once; only its SHA-256 is kept), records each
 * decision, and puts its copy back over whatever a designer's save sends, so a stale browser tab can't undo a
 * decision. A decision counts for the round it was made in: once the designer revises and sends the item again, it
 * waits for a new one.
 *
 * Pure data and functions: serve.mjs and the app share them.
 */
import { items, statusOf, type Item, type MvpState, type Signed } from './mvp.ts';

export interface GuestLink {
  id: string;
  /** SHA-256 of the token, hex. The token itself is never stored. */
  hash: string;
  /** The reviewer it was made for (an id in m.reviewers), and the name decisions are recorded under. */
  reviewer: string;
  name: string;
  /** The items it covers: the reviewer's components and Brand DNA waiting for review when it was made. */
  items: string[];
  by: string;
  at: string;
  expires: string;
  revoked?: Signed;
  /** Passed on: this link stops taking decisions, and the colleague's link takes over. */
  delegated?: Signed & { to: string; link: string };
  /** Made by a reviewer passing their review on. */
  from?: string;
  opened?: number;
  lastSeen?: string;
}
export interface GuestDecision {
  id: string;
  link: string;
  item: string;
  ok: boolean;
  note: string;
  by: string;
  at: string;
  /** What the reviewer was shown: a fingerprint of the preview, so the record says which version they approved. */
  fp: string;
  device: 'desktop' | 'phone';
}
export interface GuestState {
  links: GuestLink[];
  decisions: GuestDecision[];
}

export const LINK_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

/** Items a guest reviews: components and Brand DNA. Foundations are approved inside DS Studio (Gate 1). */
export const guestItem = (i: Item) => i.area === 'components' || i.area === 'brands';
export const guestLabel = (i: Item) => (i.area === 'brands' ? `${i.name.replace(/ theme$/, '')} Brand DNA` : i.name);
/** What a reviewer can be sent now: their items waiting for review. */
export const sendable = (m: MvpState, reviewer: string): Item[] => items(m).filter((i) => guestItem(i) && i.reviewer?.id === reviewer && statusOf(m, i.id) === 'review');

export type LinkState = 'live' | 'expired' | 'revoked' | 'delegated';
export function linkState(l: GuestLink, now = Date.now()): LinkState {
  if (l.revoked) return 'revoked';
  if (l.delegated) return 'delegated';
  return Date.parse(l.expires) <= now ? 'expired' : 'live';
}

/**
 * Makes a link for one reviewer, covering what they can be sent now. Their earlier live links end, so each
 * reviewer has one link that works. Returns null, with nothing changed, when there is nothing to send.
 */
export function makeLink(m: MvpState, reviewer: string, hash: string, by: string, opts: { id: string; at?: string; days?: number }): GuestLink | null {
  const r = m.reviewers.find((x) => x.id === reviewer);
  const its = sendable(m, reviewer);
  if (!r || !its.length) return null;
  const at = opts.at ?? new Date().toISOString();
  const g = (m.guest ??= { links: [], decisions: [] });
  for (const l of g.links) if (l.reviewer === reviewer && !l.from && linkState(l, Date.parse(at)) === 'live') l.revoked = { by, at };
  const link: GuestLink = { id: opts.id, hash, reviewer, name: r.name, items: its.map((i) => i.id), by, at, expires: new Date(Date.parse(at) + (opts.days ?? LINK_DAYS) * DAY).toISOString() };
  g.links.push(link);
  return link;
}
export function revokeLink(m: MvpState, id: string, by: string, at = new Date().toISOString()): boolean {
  const l = m.guest?.links.find((x) => x.id === id);
  if (!l || l.revoked) return false;
  l.revoked = { by, at };
  return true;
}
export const findLink = (m: MvpState, hash: string) => m.guest?.links.find((l) => l.hash === hash) ?? null;

/** What a link shows: each item it covers, and where that item stands for this reviewer. */
export type ItemStand = 'waiting' | 'changed' | 'approved' | 'changes' | 'revising' | 'gone';
export interface LinkItem {
  item: Item;
  stand: ItemStand;
  /** This reviewer's latest decision on it, through this link or the one it came from. */
  last?: GuestDecision;
}
/** The links whose decisions belong to this reviewer's thread: this one and the ones it was passed on from. */
function thread(m: MvpState, link: GuestLink): Set<string> {
  const ids = new Set([link.id]);
  for (let l: GuestLink | undefined = link; l?.from; ) {
    ids.add(l.from);
    l = m.guest?.links.find((x) => x.id === l!.from);
  }
  return ids;
}
export function linkItems(m: MvpState, link: GuestLink): LinkItem[] {
  const all = new Map(items(m).map((i) => [i.id, i]));
  const ids = thread(m, link);
  return link.items.map((id) => {
    const item = all.get(id) ?? { id, area: 'components' as const, name: id };
    const last = [...(m.guest?.decisions ?? [])].reverse().find((x) => x.item === id && ids.has(x.link));
    if (!all.has(id)) return { item, stand: 'gone' as const, last };
    const s = statusOf(m, id);
    const stand: ItemStand =
      s === 'approved' ? 'approved'
      : s === 'rejected' ? 'changes'
      : s === 'draft' ? 'revising'
      : last && !last.ok ? 'changed' // sent back after this reviewer asked for changes: re-review what changed
      : 'waiting';
    return { item, stand, last };
  });
}

/** Why this decision can't be recorded through this link, or null when it can. */
export function decisionProblem(m: MvpState, link: GuestLink, item: string, ok: boolean, note: string, now = Date.now()): string | null {
  const st = linkState(link, now);
  if (st === 'expired') return `This link has expired. Ask ${link.by} for a new one.`;
  if (st === 'revoked') return `This link no longer works. Ask ${link.by} for a new one.`;
  if (st === 'delegated') return `You passed this review to ${link.delegated?.to}.`;
  if (!link.items.includes(item)) return 'That item isn’t part of this review.';
  if (statusOf(m, item) !== 'review') return 'That item isn’t waiting for your review any more.';
  if (!ok && !note.trim()) return 'Say what needs to change, so the designer knows what to revise.';
  return null;
}
/** Records a guest decision and applies it. The caller checks decisionProblem first. */
export function recordDecision(m: MvpState, d: Omit<GuestDecision, 'note'> & { note: string }): GuestDecision {
  const dec: GuestDecision = { ...d, note: d.note.trim().slice(0, 2000) };
  (m.guest ??= { links: [], decisions: [] }).decisions.push(dec);
  applyGuest(m);
  return dec;
}

/** Passes the rest of a review to a colleague: a new link for the items still open, and this one stops. */
export function delegate(m: MvpState, link: GuestLink, to: string, hash: string, opts: { id: string; at?: string }): GuestLink | string {
  const name = to.trim().slice(0, 80);
  if (!name) return 'Enter your colleague’s name.';
  const st = linkState(link, Date.parse(opts.at ?? new Date().toISOString()));
  if (st !== 'live') return st === 'delegated' ? `You already passed this review to ${link.delegated?.to}.` : 'This link no longer works.';
  const open = linkItems(m, link).filter((x) => x.stand === 'waiting' || x.stand === 'changed' || x.stand === 'revising' || x.stand === 'changes').map((x) => x.item.id);
  if (!open.length) return 'Everything in this review is decided: there is nothing to pass on.';
  const at = opts.at ?? new Date().toISOString();
  const next: GuestLink = { id: opts.id, hash, reviewer: link.reviewer, name, items: open, by: link.by, at, expires: link.expires, from: link.id };
  link.delegated = { by: link.name, at, to: name, link: next.id };
  m.guest!.links.push(next);
  return next;
}

/**
 * Applies the guest decisions to the review status. A decision counts once, for the round it was made in: only
 * while its item is waiting for review, and only if it was made after the item was last sent. Safe to run again.
 */
export function applyGuest(m: MvpState): string[] {
  const done: string[] = [];
  for (const d of m.guest?.decisions ?? []) {
    if (statusOf(m, d.item) !== 'review') continue;
    if ((m.sent?.[d.item] ?? '') > d.at) continue;
    m.status[d.item] = d.ok ? 'approved' : 'rejected';
    if (d.ok) (m.approvals ??= {})[d.item] = { by: d.by, at: d.at, via: 'guest', link: d.link, fp: d.fp };
    if (d.note) m.comments.push({ item: d.item, who: d.by, text: d.note });
    done.push(d.id);
  }
  return done;
}

type Json = Record<string, unknown>;
const mvpOf = (p: unknown): MvpState | null => ((p as Json | null)?.mvp as MvpState | undefined) ?? null;
/**
 * Before a save is stored: each incoming project takes the stored guest record (the server's, not the browser's)
 * and its decisions are applied, so a save from a tab opened before a decision keeps the decision.
 */
export function overlayGuest(stored: unknown[], incoming: unknown[]): void {
  const byId = new Map(stored.map((p) => [String((p as Json | null)?.id), p]));
  for (const p of incoming) {
    const m = mvpOf(p);
    if (!m) continue;
    const g = mvpOf(byId.get(String((p as Json).id)))?.guest;
    if (g) m.guest = structuredClone(g);
    else delete m.guest;
    applyGuest(m);
  }
}
