// A typed evidence contract identifies sources and propositions, never expected outcomes.
// All weights and targets are integer minor units. Distinct IDs with equal prices remain distinct.
function selectionData(task, contract) {
  const source = task.records.find(({ id }) => id === contract.itemsRecord);
  const target = task.records.find(({ id }) => id === contract.targetRecord);
  if (!source || !target) return null;
  const items = new Map(Object.entries(source).filter(([key]) => key !== 'id'));
  const { lines, pence } = target;
  if (![lines, pence].every(Number.isSafeInteger) || lines < 1 || lines > items.size
    || pence < 0 || items.size > 64 || pence > 100_000
    || [...items.values()].some((value) => !Number.isSafeInteger(value) || value < 0)) return null;
  return { items, lines, pence };
}

function attainable(items, count, sum) {
  if (count < 0 || sum < 0) return false;
  const totals = Array.from({ length: count + 1 }, () => new Set());
  totals[0].add(0);
  for (const value of items) {
    for (let size = count; size > 0; size--) {
      for (const prior of totals[size - 1]) {
        if (prior + value <= sum) totals[size].add(prior + value);
      }
    }
  }
  return totals[count].has(sum);
}

// Bounded reachability avoids dependence on an authored answer or a list of combinations.
export function evidencePossibilities(task, contract, field) {
  const subject = contract.fields[field];
  if (typeof subject !== 'string') return null;
  if (contract.kind === 'weighted-selection') {
    const data = selectionData(task, contract);
    if (!data?.items.has(subject)) return null;
    const others = [...data.items].filter(([key]) => key !== subject).map(([, value]) => value);
    return { yes: attainable(others, data.lines - 1, data.pence - data.items.get(subject)),
      no: attainable(others, data.lines, data.pence) };
  }
  if (contract.kind === 'record-alternatives') {
    const states = task.records.filter(({ id }) => contract.records.includes(id)).map((record) => record[subject]);
    if (states.length !== contract.records.length || !states.length || !states.every((state) => typeof state === 'boolean')) return null;
    return { yes: states.includes(true), no: states.includes(false) };
  }
  return null;
}

export function describePossibilities(value) {
  if (!value?.yes && !value?.no) return null;
  if (value.yes && value.no) return 'varies';
  return value.yes ? 'always' : 'never';
}

function witnessValue(task, contract, field, witness) {
  if (!Array.isArray(witness) || !witness.length || new Set(witness).size !== witness.length) return null;
  const subject = contract.fields[field];
  if (contract.kind === 'weighted-selection') {
    const data = selectionData(task, contract);
    if (!data || witness.length !== data.lines || witness.some((id) => !data.items.has(id))) return null;
    return witness.reduce((sum, id) => sum + data.items.get(id), 0) === data.pence ? witness.includes(subject) : null;
  }
  if (contract.kind === 'record-alternatives' && witness.length === 1 && contract.records.includes(witness[0])) {
    const value = task.records.find(({ id }) => id === witness[0])?.[subject];
    return typeof value === 'boolean' ? value : null;
  }
  return null;
}

export function validateCertificate(task, contract, field, certificate) {
  if (!certificate || !['always', 'never', 'varies'].includes(certificate.conclusion)) {
    return 'The assessment did not establish the evidence conclusion.';
  }
  if (!Array.isArray(certificate.witnesses) || certificate.witnesses.length > 6
    || typeof certificate.basis !== 'string' || !certificate.basis.trim()) return 'Provide concrete evidence and explain the constraint.';
  const values = certificate.witnesses.map((witness) => witnessValue(task, contract, field, witness));
  if (values.includes(null)) return 'A witness violates the original evidence constraints.';
  if (certificate.conclusion === 'varies' && !(values.includes(true) && values.includes(false))) {
    return 'Provide a permitted example on both sides of the proposition.';
  }
  const expected = describePossibilities(evidencePossibilities(task, contract, field));
  if (!expected) return 'The available records do not support an exact validation.';
  return expected === certificate.conclusion ? null : 'The conclusion contradicts the possible outcomes in the records.';
}

// The cheaper alternative requires typed claims supplied by the caller, outside the profile.
export function scoreTypedClaims(task, contract, claims) {
  return Object.keys(contract.fields).map((field) => {
    const ground = describePossibilities(evidencePossibilities(task, contract, field));
    const claim = claims[field];
    return { field, ground, claim, verdict: !ground || !['always', 'never', 'varies'].includes(claim)
      ? 'UNCERTAIN' : ground === claim ? 'PASS' : 'FAIL' };
  });
}
