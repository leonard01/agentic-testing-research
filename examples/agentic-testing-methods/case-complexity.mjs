// Keep numeric group IDs stable. Only test complexity labels use the TC prefix.
export function testComplexityLabel(level) {
  return 'TC' + level;
}

export function complexityGroups(profileCount) {
  return [
    ...Array.from({ length: profileCount }, (_, index) => ({ id: String(index + 1), label: testComplexityLabel(index + 1),
      description: 'PF' + index + ' and higher profiles have no known verification issues. Every lower profile has an issue.' })),
    { id: 'lower-bound', label: testComplexityLabel(profileCount + 1) + ' or higher',
      description: 'Every current profile has a known verification issue.' },
    { id: 'mixed', label: 'Mixed results', description: 'A higher profile has a known issue while a lower profile has none.' },
    { id: 'unconfirmed', label: 'Unconfirmed', description: 'No usable verification evidence is available for this case.' },
  ];
}

export function classifyCaseComplexity({ scope, profiles, hasEvidence = true }) {
  const results = profiles.map((profile) => ({ ...profile,
    status: profile.issues.length ? 'Known issues' : 'No known issues' }));
  const observations = results.flatMap(({ id: profileId, issues }) => issues.map((issue) => ({ profileId, ...issue })));
  const base = { caseId: scope.caseId, scope, profiles: results, observations, level: null, minimumProfile: null };
  if (!hasEvidence && !observations.length) {
    return { ...base, state: 'Unconfirmed', group: 'unconfirmed', gaps: ['No usable verification evidence is available.'] };
  }
  const firstClear = results.findIndex(({ issues }) => issues.length === 0);
  if (firstClear < 0) {
    return { ...base, state: 'Lower bound', group: 'lower-bound', level: results.length + 1, gaps: [] };
  }
  if (results.slice(firstClear + 1).some(({ issues }) => issues.length)) {
    return { ...base, state: 'Mixed results', group: 'mixed', gaps: ['The known issues do not follow the profile order.'] };
  }
  return { ...base, state: 'Observed', group: String(firstClear + 1), level: firstClear + 1,
    minimumProfile: results[firstClear].id, gaps: [] };
}
