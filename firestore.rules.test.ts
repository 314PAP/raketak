// Security Rules Contract Test Suite (Dirty Dozen)
// Verified against /firestore.rules and /firebase-blueprint.json
export const DIRTY_DOZEN_CASES = [
  { id: 1, label: 'Unauthenticated create', expect: 'PERMISSION_DENIED', auth: null },
  { id: 2, label: 'Unverified email create', expect: 'PERMISSION_DENIED', auth: { uid: 'u1', email_verified: false } },
  { id: 3, label: 'Impersonated entryId != auth.uid', expect: 'PERMISSION_DENIED', pathId: 'otherUser' },
  { id: 4, label: 'Spoofed ownerId field', expect: 'PERMISSION_DENIED', payload: { ownerId: 'otherUser' } },
  { id: 5, label: 'Shadow ghost field isAdmin', expect: 'PERMISSION_DENIED', payload: { isAdmin: true } },
  { id: 6, label: 'Oversized nickname > 16 chars', expect: 'PERMISSION_DENIED', payload: { name: '12345678901234567' } },
  { id: 7, label: 'Unsafe HTML characters in name', expect: 'PERMISSION_DENIED', payload: { name: '<script>' } },
  { id: 8, label: 'Zero or non-integer score', expect: 'PERMISSION_DENIED', payload: { score: 0 } },
  { id: 9, label: 'Client-forged updatedAt timestamp', expect: 'PERMISSION_DENIED', payload: { updatedAt: '2026-01-01' } },
  { id: 10, label: 'Score regression on update', expect: 'PERMISSION_DENIED', updateDelta: -10 },
  { id: 11, label: 'Mutating immutable ownerId', expect: 'PERMISSION_DENIED', updateField: 'ownerId' },
  { id: 12, label: 'Unbounded list query > 20', expect: 'PERMISSION_DENIED', queryLimit: 100 },
];
