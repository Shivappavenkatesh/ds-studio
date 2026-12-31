/**
 * Roles and access, from "DS Studio — agent pipeline deep dive" (User management and access).
 *
 * Each person has one workspace role. The role gives a default access level on every project, which an owner or
 * admin can raise or lower for one project. Approval rights are separate from editing: a person approves a kind of
 * decision only when their access on that project is high enough AND their role approves that kind.
 *
 * Pure data and functions, no browser or Node APIs: the server (serve.mjs) enforces these rules on every save, and
 * the app uses the same rules to show what each person can do.
 */

export type Role = 'owner' | 'admin' | 'ds-lead' | 'designer' | 'developer' | 'account-lead' | 'viewer';
export type Level = 'none' | 'view' | 'comment' | 'edit' | 'approve' | 'manage';
/** The kinds of decision people approve. */
export type Approval = 'review' | 'gate1' | 'gate2' | 'gate3' | 'deliver';

export const LEVELS: { id: Level; label: string; desc: string }[] = [
  { id: 'none', label: 'None', desc: 'Can’t see the project' },
  { id: 'view', label: 'View', desc: 'Sees everything, changes nothing' },
  { id: 'comment', label: 'Comment', desc: 'Views and comments' },
  { id: 'edit', label: 'Edit', desc: 'Changes the work and settles reviews their role allows' },
  { id: 'approve', label: 'Approve', desc: 'Edits and approves the gates their role allows' },
  { id: 'manage', label: 'Manage', desc: 'Approves anything and deletes the project' },
];
export const levelRank = (l: Level) => LEVELS.findIndex((x) => x.id === l);
export const atLeast = (l: Level, min: Level) => levelRank(l) >= levelRank(min);

export const APPROVALS: { id: Approval; label: string; min: Level }[] = [
  { id: 'review', label: 'Reviews A and B: capture review, consolidation, agents’ output', min: 'edit' },
  { id: 'gate1', label: 'Gate 1 · Foundations and brands', min: 'approve' },
  { id: 'gate2', label: 'Gate 2 · Tokens', min: 'approve' },
  { id: 'gate3', label: 'Gate 3 · Components', min: 'approve' },
  { id: 'deliver', label: 'Pilot sign-off, delivery and publishing', min: 'approve' },
];
export const approvalOf = (a: Approval) => APPROVALS.find((x) => x.id === a) as (typeof APPROVALS)[number];

export interface RoleDef {
  id: Role;
  label: string;
  desc: string;
  /** Access on every project unless raised or lowered for that project. */
  level: Level;
  approves: Approval[];
  /** Invites people, changes roles and project access. */
  people: boolean;
  /** Starts new projects. */
  create: boolean;
}
export const ROLES: RoleDef[] = [
  { id: 'owner', label: 'Owner', desc: 'Everything, including people and deleting projects', level: 'manage', approves: ['review', 'gate1', 'gate2', 'gate3', 'deliver'], people: true, create: true },
  { id: 'admin', label: 'Admin', desc: 'People, roles and access; views projects but approves nothing', level: 'view', approves: [], people: true, create: false },
  { id: 'ds-lead', label: 'Design-system lead', desc: 'Edits projects and approves Gates 1–3 and delivery', level: 'approve', approves: ['review', 'gate1', 'gate2', 'gate3', 'deliver'], people: false, create: true },
  { id: 'designer', label: 'Designer', desc: 'Edits projects and settles Reviews A and B; approves Gates 1 and 3 where given Approve', level: 'edit', approves: ['review', 'gate1', 'gate3'], people: false, create: true },
  { id: 'developer', label: 'Developer', desc: 'Views projects; approves Gate 2 with the design-system lead where given Approve', level: 'view', approves: ['gate2'], people: false, create: false },
  { id: 'account-lead', label: 'Account lead', desc: 'Views and comments on their clients’ projects', level: 'comment', approves: [], people: false, create: true },
  { id: 'viewer', label: 'Viewer', desc: 'Views projects', level: 'view', approves: [], people: false, create: false },
];
export const roleOf = (r: string | undefined): RoleDef => ROLES.find((x) => x.id === r) ?? (ROLES.find((x) => x.id === DEFAULT_ROLE) as RoleDef);
export const isRole = (r: unknown): r is Role => ROLES.some((x) => x.id === r);
export const isLevel = (l: unknown): l is Level => LEVELS.some((x) => x.id === l);
/** Accounts made before roles existed. */
export const DEFAULT_ROLE: Role = 'designer';

export interface Person {
  name: string;
  role?: Role;
  /** Access raised or lowered for one project, by project id. */
  access?: Record<string, Level>;
}
export const levelFor = (p: Person, project: string): Level => p.access?.[project] ?? roleOf(p.role).level;
export const canSee = (p: Person, project: string) => atLeast(levelFor(p, project), 'view');
export const canComment = (p: Person, project: string) => atLeast(levelFor(p, project), 'comment');
export const canEdit = (p: Person, project: string) => atLeast(levelFor(p, project), 'edit');
export const canDelete = (p: Person, project: string) => atLeast(levelFor(p, project), 'manage');
export function canApprove(p: Person, project: string, a: Approval): boolean {
  const lvl = levelFor(p, project);
  if (lvl === 'manage') return true;
  return atLeast(lvl, approvalOf(a).min) && roleOf(p.role).approves.includes(a);
}
/** Everything one person may do on one project, for the app to show. */
export interface Rights {
  level: Level;
  edit: boolean;
  comment: boolean;
  approve: Record<Approval, boolean>;
}
export const rightsFor = (p: Person, project: string): Rights => ({
  level: levelFor(p, project),
  edit: canEdit(p, project),
  comment: canComment(p, project),
  approve: Object.fromEntries(APPROVALS.map((a) => [a.id, canApprove(p, project, a.id)])) as Record<Approval, boolean>,
});

// ---------------------------------------------------------------- approvals inside a saved project
/**
 * Every approval recorded in a project, as a mark with its kind. A save that adds a mark the person may not make
 * is refused; removing marks (reopening for review after an edit) is ordinary editing.
 */
type Json = Record<string, unknown> | undefined;
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined);
const itemKind = (id: string): Approval | null => (id.startsWith('f-') || id.startsWith('b-') ? 'gate1' : id.startsWith('c-') ? 'gate3' : null);
export function approvalMarks(project: unknown): Map<string, Approval> {
  const out = new Map<string, Approval>();
  const p = obj(project);
  if (!p) return out;
  if (p.published) out.set('published', 'deliver');
  const m = obj(p.mvp);
  if (m) {
    for (const [id, st] of Object.entries(obj(m.status) ?? {})) {
      const k = itemKind(id);
      if (k && (st === 'approved' || st === 'rejected')) out.set(`status:${id}:${st}`, k);
    }
    for (const [id, s] of Object.entries(obj(m.approvals) ?? {})) {
      const k = itemKind(id);
      if (k) out.set(`approval:${id}:${JSON.stringify(s)}`, k);
    }
    const cr = obj(m.captureReview);
    if (cr?.lockedAt) out.set(`capture:${String(cr.lockedAt)}`, 'review');
    if (m.consolidated) out.set('consolidated', 'review');
    const mt = obj(m.matches);
    if (mt?.lockedAt) out.set(`matches:${String(mt.lockedAt)}:${String(mt.lockedBy)}`, 'review');
    for (const [id, s] of Object.entries(obj(mt?.decisions) ?? {})) out.set(`match:${id}:${JSON.stringify(s)}`, 'review');
    for (const [id, s] of Object.entries(obj(obj(m.fills)?.decisions) ?? {})) out.set(`fill:${id}:${JSON.stringify(s)}`, 'review');
    for (const [id, s] of Object.entries(obj(obj(m.agents)?.approvals) ?? {})) out.set(`agent:${id}:${JSON.stringify(s)}`, 'review');
    for (const [id, d] of Object.entries(obj(m.docs) ?? {})) {
      const doc = obj(d);
      if (doc?.visual) out.set(`visual:${id}:${JSON.stringify(doc.visual)}`, 'gate3');
      if (doc?.mlr) out.set(`mlr:${id}:${JSON.stringify(doc.mlr)}`, 'gate3');
    }
    if (obj(m.pilot)?.signed) out.set('pilot', 'deliver');
    if (m.delivered) out.set('delivered', 'deliver');
  }
  const u = obj(p.uplift);
  if (u?.planApproved) out.set('uplift-plan', 'review');
  if (u?.published) out.set('uplift-published', 'deliver');
  return out;
}

/** Why a person may not save this version of a project over the stored one, or null when they may. */
export function saveProblem(p: Person, stored: unknown, incoming: unknown): string | null {
  const id = String(obj(incoming)?.id ?? obj(stored)?.id ?? '');
  if (!stored) return roleOf(p.role).create ? null : `Your role (${roleOf(p.role).label}) can’t start projects.`;
  if (!canEdit(p, id)) {
    const strip = (x: unknown) => {
      const c = structuredClone(obj(x) ?? {});
      const mv = obj(c.mvp);
      if (mv) delete mv.comments;
      delete c.updated;
      return JSON.stringify(c);
    };
    if (canComment(p, id) && strip(stored) === strip(incoming)) return null;
    return JSON.stringify(stored) === JSON.stringify(incoming) ? null : `You have ${levelFor(p, id) === 'comment' ? 'comment' : 'view'} access to this project.`;
  }
  const before = approvalMarks(stored);
  const kinds = new Set<Approval>();
  for (const [mark, k] of approvalMarks(incoming)) if (!before.has(mark) && !canApprove(p, id, k)) kinds.add(k);
  return kinds.size ? `You can’t approve ${[...kinds].map((k) => approvalOf(k).label.split(':')[0]).join(' or ')} on this project.` : null;
}

export interface Merge {
  projects: unknown[];
  /** Projects whose changes were not saved, and why. */
  refused: { id: string; reason: string }[];
}
/**
 * The workspace to store after one person's save: each project they may change is taken from their copy; every
 * other project keeps its stored version, including those they can't see (their copy doesn't have them) and
 * those they may not delete.
 */
export function mergeSave(p: Person, stored: unknown[], incoming: unknown[]): Merge {
  const byId = new Map(stored.map((x) => [String(obj(x)?.id), x]));
  const seen = new Set<string>();
  const refused: Merge['refused'] = [];
  const projects: unknown[] = [];
  for (const x of incoming) {
    const id = String(obj(x)?.id ?? '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const old = byId.get(id);
    if (old && !canSee(p, id)) continue; // not theirs to see: never overwritten from their copy
    const why = saveProblem(p, old, x);
    if (why) {
      refused.push({ id, reason: why });
      if (old) projects.push(old);
    } else projects.push(x);
  }
  for (const [id, x] of byId) {
    if (seen.has(id)) {
      if (!canSee(p, id)) projects.push(x);
      continue;
    }
    if (canSee(p, id) && !canDelete(p, id)) refused.push({ id, reason: 'Only someone with Manage access can delete a project.' });
    if (!canDelete(p, id) || !canSee(p, id)) projects.push(x);
  }
  return { projects, refused };
}

// ---------------------------------------------------------------- managing people
export type PeopleOp =
  | { op: 'add'; name: string; role: Role }
  | { op: 'role'; name: string; role: Role }
  | { op: 'access'; name: string; project: string; level: Level | null }
  | { op: 'reset'; name: string }
  | { op: 'remove'; name: string };
/** Why `actor` may not make this change to people, or null when they may. */
export function peopleProblem(actor: Person, people: Person[], op: PeopleOp): string | null {
  if (!roleOf(actor.role).people) return 'Only owners and admins manage people.';
  const target = people.find((x) => x.name === op.name);
  const ownerTouch = (op.op === 'add' || op.op === 'role' ? op.role === 'owner' : false) || target?.role === 'owner';
  if (ownerTouch && actor.role !== 'owner') return 'Only an owner can add, change or remove an owner.';
  if (op.op === 'add') {
    if (target) return `${op.name} already has an account.`;
    return isRole(op.role) ? null : 'Pick a role.';
  }
  if (!target) return `No account called ${op.name}.`;
  if (op.op === 'role') {
    if (!isRole(op.role)) return 'Pick a role.';
    if (target.name === actor.name) return 'You can’t change your own role. Ask another owner or admin.';
    if (target.role === 'owner' && op.role !== 'owner' && people.filter((x) => x.role === 'owner').length < 2) return 'The workspace needs at least one owner.';
    return null;
  }
  if (op.op === 'access') {
    if (op.level !== null && !isLevel(op.level)) return 'Pick an access level.';
    if (!op.project) return 'Pick a project.';
    return null;
  }
  if (op.op === 'remove') {
    if (target.name === actor.name) return 'You can’t remove your own account.';
    if (target.role === 'owner' && people.filter((x) => x.role === 'owner').length < 2) return 'The workspace needs at least one owner.';
  }
  return null;
}
