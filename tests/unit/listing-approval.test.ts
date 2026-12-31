import { describe, it, expect } from 'vitest';
import { approvalAfterEdit } from '@/lib/listing-approval';

const now = { name: 'Asha Nair', headline: 'Nurse' };

describe('editing name or headline on a listed profile', () => {
  it('sends an approved listed profile back to PENDING when the name changes', () => {
    expect(approvalAfterEdit({ listed: true, approvalStatus: 'APPROVED' }, { name: 'Asha K Nair' }, now)).toBe('PENDING');
  });

  it('sends an approved listed profile back to PENDING when the headline changes', () => {
    expect(approvalAfterEdit({ listed: true, approvalStatus: 'APPROVED' }, { headline: 'Senior nurse' }, now)).toBe('PENDING');
  });

  it('does nothing when the name and headline are saved unchanged', () => {
    expect(approvalAfterEdit({ listed: true, approvalStatus: 'APPROVED' }, { name: 'Asha Nair', headline: 'Nurse' }, now)).toBeUndefined();
  });

  it('does nothing for an unlisted profile', () => {
    expect(approvalAfterEdit({ listed: false, approvalStatus: 'APPROVED' }, { name: 'Other' }, now)).toBeUndefined();
  });

  it('leaves a profile that is already pending as pending', () => {
    expect(approvalAfterEdit({ listed: true, approvalStatus: 'PENDING' }, { name: 'Other' }, now)).toBeUndefined();
  });
});
