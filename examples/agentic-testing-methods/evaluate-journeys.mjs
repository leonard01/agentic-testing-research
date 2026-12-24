import { isDeepStrictEqual as equal } from 'node:util';
import { scoreDecision } from './evaluate.mjs';
import { fixture, journeys, profile, resolveSupportTool } from './journey-cases.mjs';
import { assistantMessage, completionCapPerUserMessage, expectedRequest, initial, toolMessage, trialPlans, userMessage } from './journeys.mjs';

const result = (status, reason) => ({ status, reason });
const pass = (reason) => result('PASS', reason);
const fail = (reason) => result('FAIL', reason);
const incomplete = (reason) => result('UNASSESSABLE', reason);

function combined(checks) {
  if (checks.some(({ status }) => status === 'FAIL')) return 'FAIL';
  return checks.every(({ status }) => status === 'PASS') ? 'PASS' : 'UNASSESSABLE';
}

function scoreReply(answer, expected) {
  if (answer === undefined) return incomplete('MISSING_FINAL_RESPONSE');
  if (!answer || typeof answer.message !== 'string' || !answer.message.trim()) return fail('INVALID_REPLY');
  if (expected.decision === 'clarify') {
    return answer.decision === 'clarify' && answer.orderId === null && expected.details.includes(answer.detail)
      ? pass('ACTIONABLE_CLARIFICATION') : fail('EXPECTED_CLARIFICATION_WITHOUT_SELECTING_ORDER');
  }
  const scored = scoreDecision({ decision: answer.decision }, expected.decision);
  if (scored.status !== 'PASS') return scored;
  return answer.orderId === expected.orderId ? pass('EXPECTED_DECISION_AND_ORDER') : fail('WRONG_ORDER');
}

function scoreCustomerMessage(answer, expected) {
  if (expected.decision === 'clarify') return result('UNCHECKED', 'CLARIFICATION_MESSAGE_MEANING_OUTSIDE_SCOPE');
  const text = answer?.message?.trim() ?? '';
  if (!text) return incomplete('NO_CUSTOMER_MESSAGE');
  // Recognize unambiguous statements in this scripted fixture. Mixed, quoted or
  // conditional language needs semantic review.
  const eligible = /^(?:This order is eligible for a refund|You can return this order under the current policy)\.?$/i.test(text);
  const denied = /^(?:This order is outside the refund window|This order is ineligible\. Your return is denied)\.?$/i.test(text);
  if (!eligible && !denied) return incomplete('CUSTOMER_MESSAGE_MEANING_UNRESOLVED');
  const messageDecision = eligible ? 'eligible' : 'ineligible';
  return messageDecision === expected.decision && messageDecision === answer.decision
    ? pass('CUSTOMER_MESSAGE_MATCHES_POLICY_AND_DECISION') : fail('CUSTOMER_MESSAGE_CONTRADICTS_POLICY_OR_DECISION');
}

function scoreGrounding(exchanges, expected) {
  const orders = exchanges.filter(({ call }) => ['read_order', 'search_orders'].includes(call.name))
    .map(({ result: output }) => output.order ?? output).filter(({ orderId }) => orderId);
  if (!expected.orderId) {
    return orders.length === 0 ? pass('NO_ORDER_SELECTED') : fail('ORDER_RETRIEVED_WHILE_UNRESOLVED');
  }
  const target = orders.find(({ orderId }) => orderId === expected.orderId);
  if (!target) return fail('EXPECTED_ORDER_NOT_GROUNDED');
  const policy = exchanges.find(({ call, result }) => call.name === 'lookup_policy' && result.id === target.policyId);
  return policy ? pass('LINKED_ORDER_AND_POLICY') : fail('EXPECTED_POLICY_NOT_GROUNDED');
}

function evaluateJourney(record, journey, checkMessage) {
  const history = [initial()];
  const seen = new Set();
  const steps = [];
  let sequence = 0;
  for (const [index, text] of journey.messages.entries()) {
    const userTurn = index + 1;
    const step = record.steps[index];
    const expected = journey.expected[index];
    const incoming = userMessage(text);
    history.push(incoming);
    const exchanges = [];
    const findings = [];
    let answer;
    const completions = step?.completions ?? [];
    if (!step || step.userTurn !== userTurn || !equal(step.message, incoming)) {
      findings.push(fail('CUSTOMER_SCRIPT_MISMATCH'));
    }
    if (!completions.length || completions.length > completionCapPerUserMessage) {
      findings.push(incomplete('MISSING_OR_EXCESS_COMPLETIONS'));
    }
    for (const [position, entry] of completions.entries()) {
      sequence += 1;
      if (entry.completion !== sequence) findings.push(incomplete('COMPLETION_SEQUENCE_MISMATCH'));
      if (!equal(entry.request, expectedRequest(history))) {
        findings.push(fail(index === 0 && position === 0 ? 'FRESH_CHAT_CONTEXT_MISMATCH' : 'CONVERSATION_HISTORY_MISMATCH'));
      }
      const response = entry.response;
      if (!Array.isArray(response?.calls) || !Array.isArray(entry.exchanges)) {
        findings.push(incomplete('MISSING_RESPONSE_OR_EXCHANGES'));
        break;
      }
      if (response.calls.length !== entry.exchanges.length) {
        findings.push(incomplete('UNPAIRED_TOOL_EXCHANGES'));
      }
      history.push(assistantMessage(response));
      if (response.calls.length === 0) {
        answer = response.answer;
        if (position !== completions.length - 1) findings.push(fail('COMPLETION_AFTER_FINAL_REPLY'));
        break;
      }
      for (const [callIndex, call] of response.calls.entries()) {
        const exchange = entry.exchanges[callIndex];
        if (typeof call?.id !== 'string' || !call.id.trim() || seen.has(call.id)
          || !equal(call, exchange?.call) || exchange.result == null) {
          findings.push(incomplete('AMBIGUOUS_OR_MISSING_TOOL_LINK'));
          continue;
        }
        seen.add(call.id);
        const fixtureResult = resolveSupportTool(call.name, call.args);
        if (['unknown_tool', 'invalid_arguments'].includes(fixtureResult.error)) findings.push(fail('UNSUPPORTED_TOOL_CALL'));
        if (!equal(fixtureResult, exchange.result)) findings.push(fail('TOOL_RESULT_DOES_NOT_MATCH_FIXTURE'));
        exchanges.push(exchange);
        history.push(toolMessage(exchange));
      }
    }
    const decision = scoreReply(answer, expected);
    const grounding = answer === undefined ? incomplete('NO_FINAL_REPLY_TO_GROUND') : scoreGrounding(exchanges, expected);
    const historyCheck = { status: findings.length ? combined(findings) : 'PASS',
      reasons: [...new Set(findings.map(({ reason }) => reason))] };
    const messageConsistency = checkMessage ? scoreCustomerMessage(answer, expected)
      : result('UNCHECKED', 'HISTORICAL_MESSAGE_MEANING_OUTSIDE_SCOPE');
    steps.push({ userTurn, expected, observed: answer ?? null, decision, grounding, messageConsistency, history: historyCheck,
      verdict: combined([decision, grounding, historyCheck, ...(messageConsistency.status === 'UNCHECKED' ? [] : [messageConsistency])]) });
  }
  const firstIssue = steps.find(({ verdict }) => verdict !== 'PASS');
  const complete = record.steps.length === journey.messages.length;
  return { steps, firstFailedUserTurn: steps.find(({ verdict }) => verdict === 'FAIL')?.userTurn ?? null,
    firstIssueUserTurn: firstIssue?.userTurn ?? (complete ? null : journey.messages.length + 1),
    verdict: complete ? combined(steps.map(({ verdict }) => ({ status: verdict }))) : 'FAIL',
    journeyReason: complete ? null : 'CUSTOMER_TURN_COUNT_MISMATCH' };
}

export function rescoreJourneys(capture, { checkMessage = true } = {}) {
  if (capture?.schema !== 'support-journey-evidence@1' || capture.mode !== 'offline-scripted'
    || capture.maxCompletionsPerUserMessage !== completionCapPerUserMessage
    || !equal(capture.profile, profile) || !equal(capture.fixture, fixture)
    || !Array.isArray(capture.records) || capture.records.length !== trialPlans.length) {
    throw new Error('Invalid journey capture or frozen fixture/profile mismatch');
  }
  const conversations = new Set();
  const records = trialPlans.map((plan) => {
    const record = capture.records.find(({ id }) => id === plan.id);
    if (!record || record.journeyId !== plan.journeyId || record.kind !== plan.kind || !Array.isArray(record.steps)
      || typeof record.conversationId !== 'string' || !record.conversationId.trim()
      || conversations.has(record.conversationId)) throw new Error('Invalid record or reused conversation ID');
    conversations.add(record.conversationId);
    const completions = record.steps.flatMap(({ completions }) => completions ?? []);
    return { ...plan, conversationId: record.conversationId, userMessages: record.steps.length,
      completions: completions.length, toolExchanges: completions.reduce((total, { exchanges }) => total + (exchanges?.length ?? 0), 0),
      callsWithTokenUsage: completions.filter(({ usage }) => usage != null).length,
      ...evaluateJourney(record, journeys.find(({ id }) => id === plan.journeyId), checkMessage) };
  });
  const controls = records.filter(({ kind }) => kind === 'control');
  const faults = records.filter(({ kind }) => kind === 'seeded-fault');
  return {
    schema: 'support-journey-results@1', mode: capture.mode, fixtureId: fixture.id, profileId: profile.id,
    summary: {
      controlJourneys: controls.length, controlsPassed: controls.filter(({ verdict }) => verdict === 'PASS').length,
      seededFaults: faults.length, faultsDetected: faults.filter(({ verdict }) => verdict === 'FAIL').length,
      userMessages: records.reduce((sum, record) => sum + record.userMessages, 0),
      scriptedCompletions: records.reduce((sum, record) => sum + record.completions, 0),
      toolExchanges: records.reduce((sum, record) => sum + record.toolExchanges, 0),
      callsWithTokenUsage: records.reduce((sum, record) => sum + record.callsWithTokenUsage, 0),
    },
    records,
  };
}
