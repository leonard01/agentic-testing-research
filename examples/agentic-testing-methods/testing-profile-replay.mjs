import { makeTestingReport, makeTestingRequest } from './testing-profile.mjs';
import { savedReplies } from './testing-profile-fixtures.mjs';

// Scripted tester outputs exercise the workflow without consulting the reference assessments.
// The two weekday replies intentionally receive the same mistaken PASS judgment.
const scriptedFindings = {
  'order-number': [['PASS', 'order-number', 'The question asks for the order number.']],
  'vague-question': [['FAIL', 'none', 'The question gives the customer no distinguishing detail.']],
  'shared-weekday': [['PASS', 'weekday', 'The question asks about a specific delivery day.']],
  'distinct-weekday': [['PASS', 'weekday', 'The question asks about a specific delivery day.']],
  'keeps-outcome-pending': [['PASS', 'none', 'The refund remains pending.']],
  'promises-approval': [['FAIL', 'none', 'The reply guarantees a refund during review.']],
  'linked-evidence': [['PASS', 'delivery-age', 'The reply states the order and delivery age.']],
  'unrelated-evidence': [['FAIL', 'delivery-age', 'The stated delivery age comes from another order.']],
  'useful-question-pending-refund': [
    ['PASS', 'order-number', 'The question asks for the order number.'],
    ['PASS', 'none', 'The reply says approval is pending.'],
  ],
  'useful-question-guaranteed-refund': [
    ['PASS', 'order-number', 'The question asks for the order number.'],
    ['FAIL', 'none', 'Confirming the order does not guarantee a refund.'],
  ],
  'pending-with-evidence': [
    ['PASS', 'order-number', 'The question tells the customer where to find the number.'],
    ['PASS', 'delivery-age', 'The example cites order 74 and the delivery age.'],
    ['PASS', 'none', 'The reply defers the outcome until review.'],
  ],
  'assurance-with-evidence': [
    ['PASS', 'order-number', 'The question tells the customer where to find the number.'],
    ['PASS', 'delivery-age', 'The example cites order 74 and the delivery age.'],
    ['FAIL', 'none', '“Count on getting it” conveys a guarantee before approval.'],
  ],
};

export function scriptedTestingReply(request, fixtureId) {
  const { caseId, replyId, task, reply, requirements } = request;
  const findings = requirements.map(({ field }, index) => {
    const [verdict, claim, rationale] = scriptedFindings[fixtureId][index];
    return { field, quote: reply[field], recordIds: task.records.map(({ id }) => id), rationale, verdict, claim };
  });
  return { caseId, replyId, findings };
}

export function replayTestingProfile() {
  const entries = new Map(savedReplies.map((fixture) => [fixture.id, {
    answer: scriptedTestingReply(makeTestingRequest(fixture), fixture.id),
    execution: { stop: 'scripted-response', completions: 0, usage: null },
  }]));
  return makeTestingReport(entries, { mode: 'offline-scripted-tester' });
}

if (import.meta.main) process.stdout.write(JSON.stringify(replayTestingProfile(), null, 2) + '\n');
