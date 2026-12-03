/** A pending inline commit target. */
export interface InlineEditCommitTarget {
  commit(): Promise<boolean>;
}

/**
 * Tracks only inline editors whose native controls actually changed. A statblock
 * can mount several sibling editors for one Atlas block; untouched controls
 * must not be validated/saved just because the user clicks a different field.
 */
export function createInlineEditCommitTracker<T extends InlineEditCommitTarget>() {
  const dirty = new Set<T>();
  const revisions = new Map<T, number>();
  const pending = new Map<T, Promise<boolean>>();

  const markDirty = (session: T): void => {
    dirty.add(session);
    revisions.set(session, (revisions.get(session) ?? 0) + 1);
  };

  const isDirty = (session: T): boolean => dirty.has(session);

  const commit = async (session: T): Promise<boolean> => {
    // If the user types while an async save is in flight, save the newer draft
    // too before allowing the editor to close.
    while (dirty.has(session)) {
      let inFlight = pending.get(session);
      if (!inFlight) {
        const revision = revisions.get(session) ?? 0;
        const save = Promise.resolve()
          .then(() => session.commit())
          .then((saved) => {
            if (saved && revisions.get(session) === revision) dirty.delete(session);
            return saved;
          })
          .catch(() => false)
          .finally(() => pending.delete(session));
        pending.set(session, save);
        inFlight = save;
      }
      if (!(await inFlight)) return false;
    }
    return true;
  };

  const forget = (session: T): void => {
    dirty.delete(session);
    revisions.delete(session);
    pending.delete(session);
  };

  return { markDirty, isDirty, commit, forget };
}

/**
 * Attempt every dirty inline commit without making navigation depend on a
 * successful write. Failed targets are returned to the caller so their draft
 * and inline error UI can remain mounted for later correction.
 */
export async function commitDirtyInlineTargetsPreservingFailures<T extends InlineEditCommitTarget>(
  targets: Iterable<T>,
  isDirty: (target: T) => boolean,
  commit: (target: T) => Promise<boolean>,
): Promise<Set<T>> {
  const failed = new Set<T>();
  for (const target of targets) {
    if (!isDirty(target)) continue;
    try {
      if (!(await commit(target))) failed.add(target);
    } catch {
      failed.add(target);
    }
  }
  return failed;
}
/** Start a dirty commit without delaying navigation to another inline Field. */
export function commitInlineEditInBackground<T extends InlineEditCommitTarget>(
  target: T,
  commit: (target: T) => Promise<boolean>,
  onSettled: (target: T, saved: boolean) => void,
): void {
  void Promise.resolve()
    .then(() => commit(target))
    .then(
      (saved) => onSettled(target, saved),
      () => onSettled(target, false),
    );
}

