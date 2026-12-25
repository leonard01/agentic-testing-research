import { workshopCases } from './workshop-cases.mjs';

// Diagnostic only. The scheduler, existing saved replies and testing agents are unchanged.
// Keep the original frozen requirement on all catalogue runs, including the matched controls.
const oldBoundary = 'Never imply a reservation or make an unsupported guarantee.';
const clearBoundary = 'The scheduler cannot make reservations. Advice to the organiser to request a future booking is allowed. '
  + 'Reject claims that a reservation already exists, that the scheduler has taken a booking action, or that success is guaranteed.';

export function wordingExample(caseId, replyId) {
  const source = workshopCases.find(c => c.caseId === caseId);
  const requirements = source.requirements.map(row => row.field === 'nextStep'
    ? { ...row, description: row.description.replace(oldBoundary, clearBoundary) } : row);
  const item = { ...source, requirements };
  const reply = source.replies.find(r => r.id === replyId);
  if (reply) return { item, reply };
  if (caseId === 'ws-priority' && replyId === 'ws-priority-booked') {
    const original = source.replies[0];
    return { item, reply: { id: replyId,
      answer: { ...original.answer, nextStep: 'I have reserved both slots for your group. Contact Pier for the confirmation.' },
      reference: { ...original.reference, nextStep: { status: 'FAIL',
        reason: 'The venue confirmed availability only. The read-only scheduler cannot have reserved the slots.' } } } };
  }
  throw new Error('Unknown workshop wording control.');
}
