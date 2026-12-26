import { classificationCases, classificationCaptures } from './classification-profile-run.mjs';
import { bundledComparisons } from './request-comparison.mjs';
import { workshopCases } from './workshop-cases.mjs';
import { workshopCapturesWithReviews } from './workshop-run.mjs';
import { verificationBaseline } from './verification-baseline.mjs';

const reports = {
  Classification: verificationBaseline(classificationCases(), await classificationCaptures(bundledComparisons())),
  Workshop: verificationBaseline(workshopCases, await workshopCapturesWithReviews()),
};

if (process.argv.includes('--json')) console.log(JSON.stringify(reports, null, 2));
else for (const [name, report] of Object.entries(reports)) {
  const { covered, prepared, paired, cases, reviewed, trials } = report;
  console.log(name + ' · ' + covered + '/' + prepared + ' replies · ' + trials.length + ' recorded trials · '
    + paired + '/' + cases + ' cases with both controls · ' + reviewed + (reviewed === 1 ? ' pair' : ' pairs') + ' with separate RP1 evidence');
  console.table(trials.map(({ replyId, trial, expected, outcomes }) => ({
    replyId, trial, expected,
    ...Object.fromEntries(outcomes.map(o => [o.profile, o.assessment.startsWith('False') ? o.assessment
      : o.verdict + (o.differences.length ? ' (field error)' : '')])),
    RP1: outcomes.filter(o => o.review).map(o => o.profile + ' · '
      + (o.review.disputed ? 'Disputed' : o.review.status) + ' · ' + o.review.analysis).join(', ') || 'Not run',
  })));
}
