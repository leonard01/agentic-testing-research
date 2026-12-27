export function retryableTransport(stage) {
  if (stage.usable || stage.outcomeUnknown) return false;
  if (stage.stop === 'timeout') return true;
  if ([429, 502, 503, 504].includes(stage.httpStatus)) return true;
  if (stage.transportStop === 'provider-error' && stage.dispatched === 1 && !stage.httpStatus) return true;
  const error = String(stage.error ?? '');
  return /\b(?:429|502|503|504)\b|rate.limit|temporarily unavailable|connection reset|timed?\s*out/i.test(error);
}

export async function runEvidenceStage(dispatch, { save, wait, retryDelayMs, retry = true }) {
  const first = await dispatch();
  await save(first);
  if (!retry || !retryableTransport(first)) return first;
  await wait(retryDelayMs);
  const second = { ...await dispatch(), retryOf: first.id };
  await save(second);
  return second;
}
