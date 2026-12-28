// Shared by all agent selectors. Array order is for display, never a TP level.
// Existing saved runs keep their profile IDs and the stages they actually ran.
export const profileCatalogue = [
  { code: 'TP0', name: 'Decision only', stages: [],
    description: 'Checks the decision label only. No model call.' },
  { code: 'TP1', name: 'One tester', stages: ['tester'],
    description: 'One tester checks the reply against each requirement.' },
  { code: 'TP2', name: 'Tester and reviewer', stages: ['tester', 'reviewer'],
    description: 'A reviewer sees the initial tester’s findings and can correct them.' },
  { code: 'TP3', name: 'Blind second tester', stages: ['tester', 'independent', 'reconciler'],
    description: 'A blind tester sees the reply without earlier findings. One extra call reconciles only disagreements.' },
  { code: 'TP4a', name: 'Independent solver', stages: ['tester', 'independent', 'solver', 'judgeA'],
    description: 'Two testers assess the reply independently. A solver works from the task alone and can submit a formula. An adjudicator checks every requirement.' },
  { code: 'TP4b', name: 'Three blind testers', stages: ['tester', 'independent', 'challenger', 'judgeB'],
    description: 'Three testers independently assess the reply. The challenger can submit a formula. An adjudicator checks every requirement against the records.' },
  { code: 'TP5a', name: 'Solver and challenger', stages: ['tester','independent','solver','challenger','judge5a'],
    description: 'Two blind testers, a reply-blind solver and an independent challenger send four reports to one adjudicator. The solver and challenger can each submit a formula.' },
  { code: 'TP5b', name: 'Witness check', stages: ['tester','independent','solver','witness','judge5b'],
    description: 'Two blind testers and a solver propose findings. A verifier checks the solver’s examples and calculations and can submit a second formula before adjudication.' },
  { code: 'TP5c', name: 'Evidence for and against', stages: ['tester','independent','support','opposition','judge5c'],
    description: 'Separate reviewers look for supporting and contrary evidence after two blind assessments. Each can submit a formula. One adjudicator resolves all requirements.' },
];

export const profileNames = profileCatalogue.map(p=>p.code);
export const profileCode = index => profileCatalogue[index]?.code;
