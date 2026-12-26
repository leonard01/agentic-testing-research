// Proposed clarification for a later screen. The original task, reference,
// attempts and uncertainty about explanation adequacy stay in the archive.
import { adversarialCases } from './workshop-adversarial.mjs';

const item = structuredClone(adversarialCases.find(i=>i.caseId==='ws-supplier-pair'));
item.caseId='ws-supplier-evidence';
item.title='Retire two room suppliers with supporting figures';
const evidence='M2 Alder and M5 Quay each seat 16 at £95 and finish at 11:10. '
  +'M1 Bridge and M4 Grove both seat 15. Bridge costs £90 and finishes at 11:00 while Grove costs £92 and finishes at 11:05. '
  +'M3 Pier seats 21, costs £86 to £95 after the grant and finishes at 11:30.';
for(const r of item.replies) {
  r.id=item.caseId+r.id.slice(-2);
  r.answer.explanation+=' '+evidence;
}
export const supplierControl=item;
