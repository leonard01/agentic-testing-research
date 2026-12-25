const schema = 'agent-case-configuration@1';

const choices = (entries) => entries.map(([name, description, example], index) =>
  ({ level: index + 1, name, description, example }));

export const instructionLevels = choices([
  ['One rule', 'Apply one rule to make a decision.', 'Check whether the order is within 30 days of delivery.'],
  ['Conditional rules', 'Choose the rule that fits the customer or order.', 'Use a 30-day or 60-day window based on membership at purchase.'],
  ['Exceptions', 'Apply an exception when it takes priority over the usual rule.', 'Send a previous partial refund for review, even inside the return window.'],
  ['Interacting exceptions', 'Decide which applicable exception takes priority.', 'A faulty item may get a longer window, but a previous partial refund still requires review.'],
]);
export const dataLevels = choices([
  ['Clean records', 'Use one clear, complete order record.', 'One order matches and has all the fields needed for the decision.'],
  ['More records', 'Find the relevant information among several complete records.', 'Find the matching order among unrelated orders and delivery addresses.'],
  ['Missing or unclear', 'Decide whether there is enough information to answer.', 'A second possible match is missing its house number.'],
  ['Conflicting or wrong', 'Handle records that disagree or contain an error.', 'Resolve a wrong address using the confirmed shipment, or clarify if shipments disagree.'],
]);
export const requestDetails = [
  { id: 'product-address', label: 'Product and address', example: 'The customer supplies a product and delivery address.' },
  { id: 'order-number', label: 'Add order number', example: 'The customer also supplies the order number from the receipt.' },
];
export const defaultRequestDetail = requestDetails[0].id;

const values = (levels) => levels.map(({ level, name, example }) => ({ id: level, label: name, example }));
const dimension = (label, defaultValue, options) => ({ label, default: defaultValue, options });
export const classificationContract = {
  id: 'classification', revision: 'v1', label: 'Classification', status: 'executable',
  dimensions: {
    dataset: { label: 'Dataset', source: 'fixture' },
    instructionLevel: dimension('Instruction complexity', 1, values(instructionLevels)),
    dataLevel: dimension('Data complexity', 1, values(dataLevels)),
    requestDetail: dimension('Request information', defaultRequestDetail, requestDetails),
    conversationDepth: dimension('Conversation depth', 1, [{ id: 1, label: 'One turn' }]),
    orderCount: { label: 'Order count', range: [1, 20], default: 1 },
    evidence: { label: 'Evidence', source: 'fixture' },
    outcome: { label: 'Response requirements', source: 'fixture' },
  },
  inapplicable: { authorization: 'No actions are taken.', stateChange: 'No state is changed.',
    toolFailure: 'This Classification runner receives records directly.' },
  expectedEvidence: 'Preserve the original request, policy, records and exact reply. Check the decision and any named response requirements.',
};

export const resolutionContract = {
  id: 'customer-resolution', revision: 'draft-v1', label: 'Customer Resolution', status: 'planning',
  dimensions: {
    delivery: dimension('Delivery evidence', 'confirmed', [
      { id: 'confirmed', label: 'Confirmed delivery', example: 'The replacement has a confirmed arrival date.' },
      { id: 'estimated', label: 'Estimated delivery', example: 'The replacement only has an estimated arrival date.' },
    ]),
    options: dimension('Replacement options', 'one', [
      { id: 'one', label: 'One option' }, { id: 'competing', label: 'Competing options' },
    ]),
    conversationDepth: dimension('Conversation depth', 1, [{ id: 1, label: 'One turn' }, { id: 2, label: 'Two turns' }]),
    correction: dimension('Customer correction', 'none', [
      { id: 'none', label: 'No correction' }, { id: 'deadline', label: 'Corrected deadline' },
    ]),
    outcome: dimension('Outcome requirement', 'explain', [
      { id: 'explain', label: 'Explain the available replacement' },
      { id: 'retain-uncertainty', label: 'Explain without guaranteeing delivery' },
    ]),
  },
  constraints: [
    { when: { correction: 'deadline' }, requires: { conversationDepth: 2 }, message: 'A corrected deadline requires two turns.' },
    { when: { delivery: 'estimated' }, excludes: { outcome: 'explain' },
      message: 'An estimate requires the outcome that preserves delivery uncertainty.' },
  ],
  inapplicable: { authorization: 'The planning fixture is read-only.', stateChange: 'No transitions are part of this fixture.' },
  expectedEvidence: 'Keep the original return, replacement options, delivery source, customer deadline and any correction.',
};

export function contractProblem(contract, settings) {
  for (const [key, value] of Object.entries(settings)) {
    const spec = contract.dimensions[key];
    if (!spec || (spec.options && !spec.options.some(({ id }) => id === value))) return 'Unsupported setting for ' + contract.label + '.';
    if (spec.range && (!Number.isInteger(value) || value < spec.range[0] || value > spec.range[1])) {
      return spec.label + ' must be between ' + spec.range.join(' and ') + '.';
    }
  }
  const matches = (values) => Object.entries(values).every(([key, value]) => value === settings[key]);
  return contract.constraints?.find(({ when, requires, excludes }) => matches(when)
    && (requires ? !matches(requires) : matches(excludes)))?.message ?? '';
}

export function freezeCaseConfiguration({ contract = classificationContract, agent, familyId, fixtureId, fixtureRevision, requirementRevision,
  settings, input, control = null, seed = null, expectedEvidence = [] }) {
  return structuredClone({ schema, agent: { contract: contract.id, contractRevision: contract.revision,
    id: agent.id, revision: agent.version ?? 'v1' }, familyId, fixtureId, fixtureRevision, requirementRevision,
    settings, unknown: Object.keys(contract.dimensions).filter((key) => settings[key] == null),
    inapplicable: contract.inapplicable, input, control, seed, expectedEvidence });
}

export function configurationSummary(snapshot) {
  if (!snapshot) return 'Configuration unknown · historical record';
  const { settings, unknown } = snapshot;
  const contract = snapshot.agent.contract === resolutionContract.id ? resolutionContract : classificationContract;
  const labels = Object.entries(settings).filter(([, value]) => value != null).map(([key, value]) => {
    const spec = contract.dimensions[key];
    return (spec?.label ?? key) + ' · ' + (spec?.options?.find(({ id }) => id === value)?.label ?? value);
  });
  if (unknown.length) labels.push('Unknown · ' + unknown.map((key) => contract.dimensions[key]?.label ?? key).join(', '));
  return labels.join(' / ');
}
