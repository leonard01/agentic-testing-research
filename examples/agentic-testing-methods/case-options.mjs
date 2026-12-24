const maxCases = 10;

export function limitCaseOptions(cases, selected) {
  const shown = cases.slice(0, maxCases);
  if (selected && !shown.some(({ id }) => id === selected.id)) {
    shown.splice(maxCases - 1, 1, selected);
  }
  return shown;
}
