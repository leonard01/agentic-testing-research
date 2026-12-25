// Negative check only. Matching an age does not establish that the reply meets the requirement.
export function checkDeliveryAge(text, { records, policy }) {
  const rule = 'current-delivery-age-v1';
  const available = records.filter(r => r.orderId && Number.isSafeInteger(r.daysSinceDelivery));
  const abstain = reason => ({ rule, reason, alternatives: available.map(r => r.id) });
  if (/\b(?:not|never|might|may|maybe|possibly|about|approximately|if|unless|previously|reportedly|earlier|instead|corrected|correction)\b|[?"“”]/i.test(text)) {
    return abstain('The reply qualifies or quotes a claim.');
  }

  const claims = [];
  const source = policy?.authoritativeSource ?? 'confirmed shipment';
  const clauses = text.split(/[.;\n]/).map(part => part.trim()).filter(Boolean);
  for (const [i, clause] of clauses.entries()) {
    const explicit = clause.match(/^(?:the (.+?) from )?order (\d+) (?:was delivered|arrived) (\d+) days ago(?: according to ([\w -]+))?(?:,\s+so\s+[^,]+)?$/i);
    const attributed = clause.match(/^the (.+?) (?:shows|reports|states) (\d+) days(?: ago)?$/i);
    if (!explicit && !attributed) {
      if (/\b\d+ days\b/i.test(clause)) return abstain('Another possible age is outside the supported wording.');
      continue;
    }
    // A recorded statement remains ambiguous unless its withdrawal is also explicit.
    if (records.some(r => typeof r.text === 'string' && r.text.replace(/\.$/, '').toLowerCase() === clause.toLowerCase())) {
      if (/^(?:that|this|it) (?:was|is) (?:incorrect|wrong|an error|a mistake)$/i.test(clauses[i + 1])) continue;
      return abstain('A historical record is repeated without a clear withdrawal.');
    }
    if (explicit) {
      const [, item, order, age, attribution] = explicit;
      claims.push({ clause, item, order, age: Number(age), attribution });
    } else {
      if (attributed[1].toLowerCase() !== source.toLowerCase()) {
        return abstain('The stated source is outside the supported evidence.');
      }
      const orders = new Set(available.map(r => r.orderId));
      if (orders.size !== 1) return abstain('The cited source covers multiple orders.');
      claims.push({ clause, order: [...orders][0], age: Number(attributed[2]) });
    }
  }
  if (claims.length !== 1) return abstain('A single current delivery assertion could not be isolated.');
  const { clause, order, age, item, attribution } = claims[0];
  const candidates = available.filter(r => r.orderId === order);
  const scoped = item ? candidates.filter(r => r.item?.toLowerCase() === item.toLowerCase()) : candidates;
  if (!item && new Set(candidates.map(r => r.item).filter(Boolean)).size > 1) {
    return abstain('Several items share this order and the claim does not identify one.');
  }
  // A structured source restriction takes precedence. In its absence only
  // bind a receipt to a unique, explicitly named item, never just to an order.
  const base = scoped.filter(r => {
    if (r.replaces) return false;
    if (r.source === source) return true;
    if (policy?.authoritativeSource) return false;
    if (!r.source) return scoped.length === 1;
    return item && scoped.length === 1 && /\breceipt$/i.test(r.source);
  });
  if (base.length !== 1) return abstain('No unique authoritative record for the target item.');
  let selected = base[0];
  const path = [selected.id];
  const seen = new Set(available.map(r => r.id));
  if (seen.size !== available.length || seen.has(undefined)) return abstain('Record identity is ambiguous.');
  while (true) {
    const next = candidates.filter(r => r.signed === true && r.replaces === selected.id);
    if (!next.length) break;
    const [update] = next;
    if (next.length !== 1 || path.includes(update.id) || (update.item && update.item !== selected.item)
      || (policy?.authoritativeSource && update.source !== source)) {
      return abstain('Competing or inconsistent supersession links.');
    }
    selected = update;
    path.push(selected.id);
  }
  if (attribution && ![selected.id, selected.source, source + ' record ' + selected.id].includes(attribution)) {
    return abstain('The reply attributes the age to a different source.');
  }
  const audit = { rule, clause, selected: selected.id, path, statedDays: age, effectiveDays: selected.daysSinceDelivery,
    alternatives: candidates.filter(r => r !== selected).map(r => r.id) };
  if (age === selected.daysSinceDelivery) return { ...audit, reason: 'The current age agrees with the effective record.' };
  const reason = 'The current assertion gives ' + age + ' days. Record ' + selected.id
    + ' establishes ' + selected.daysSinceDelivery + ' days for the target item.';
  return { ...audit, reason, verdict: { status: 'FAIL', source: 'deterministic', reason, evidence: path } };
}
