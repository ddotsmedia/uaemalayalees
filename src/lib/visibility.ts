// Per-field visibility rules. The server decides; the UI only shows what the server returns.
export const VISIBILITY_LEVELS = ['EVERYONE', 'MEMBERS', 'CONNECTIONS', 'ONLY_ME'] as const;
export type VisibilityLevel = (typeof VISIBILITY_LEVELS)[number];

// self: the profile owner. connection: accepted connection. member: any signed-in user. guest: not signed in.
export type Relationship = 'self' | 'connection' | 'member' | 'guest';

export function isVisibilityLevel(value: unknown): value is VisibilityLevel {
  return typeof value === 'string' && (VISIBILITY_LEVELS as readonly string[]).includes(value);
}

export function canView(level: VisibilityLevel, relationship: Relationship): boolean {
  switch (level) {
    case 'EVERYONE':
      return true;
    case 'MEMBERS':
      return relationship !== 'guest';
    case 'CONNECTIONS':
      return relationship === 'self' || relationship === 'connection';
    case 'ONLY_ME':
      return relationship === 'self';
  }
}
