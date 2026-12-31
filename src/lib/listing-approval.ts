// A listed profile goes back to PENDING when the name or headline changes. Unlisted profiles keep their status.
export type ApprovalState = { listed: boolean; approvalStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED' };

export function approvalAfterEdit(
  current: ApprovalState,
  changes: { name?: string | null; headline?: string | null },
  now: { name: string; headline: string | null },
): 'PENDING' | undefined {
  const nameChanged = changes.name !== undefined && changes.name !== now.name;
  const headlineChanged = changes.headline !== undefined && changes.headline !== now.headline;
  if (!current.listed) return undefined;
  if (!(nameChanged || headlineChanged)) return undefined;
  return current.approvalStatus === 'PENDING' ? undefined : 'PENDING';
}
