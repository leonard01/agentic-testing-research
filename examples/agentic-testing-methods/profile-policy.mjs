import { isDeepStrictEqual } from 'node:util';

// Live profile calls have their own policy. Legacy demos and frozen evidence retain their budgets.
export const pilotPerCallLimit = 10_000;
export const perCallLimit = 32_768;
export const profileOutputLimit = 2_048;
export const profileTimeoutMs = 150_000;
export const formatRevision = 'concise-json-v1';

export function formatAssessment(input) {
  return { ...input, instructions: input.instructions
    + ' Start the answer with { and end it with }. Return only the requested JSON object, with no preamble, Markdown or working notes.'
    + ' Include every required finding. Give a short literal quote and one concise, evidence-based rationale per finding. Avoid repeating the task or records.' };
}

// Never rewrite a recorded prompt. A live prompt must exactly match its own version.
export function matchesAssessment(stage, expected) {
  if (!stage || (stage.formatRevision !== undefined && stage.formatRevision !== formatRevision)) return false;
  return isDeepStrictEqual(stage.input, stage.formatRevision ? formatAssessment(expected) : expected);
}
