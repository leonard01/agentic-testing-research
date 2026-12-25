import { configurationSummary } from './case-configuration.mjs';

function node(tag, text) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  return element;
}

function decodedMessage(request) {
  const message = request.messages?.find(({ role }) => role === 'user');
  if (typeof message?.content !== 'string') return null;
  try { return JSON.parse(message.content); } catch { return null; }
}

export async function openRequestPreview({ trigger, nonce, mode, selections }) {
  const dialog = node('dialog');
  dialog.className = 'request-preview';
  dialog.setAttribute('aria-labelledby', 'request-preview-title');
  const header = node('div');
  const title = node('h2', 'Request preview');
  title.id = 'request-preview-title';
  const close = node('button', 'Close');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  const content = node('div');
  const status = node('p', 'Preparing the preview…');
  status.setAttribute('role', 'status');
  header.append(title, close);
  dialog.append(header, status, content);
  dialog.addEventListener('close', () => {
    dialog.remove();
    trigger.focus();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  try {
    const previews = await Promise.all(selections.map(async ({ label, config }) => {
      const response = await fetch('/api/classification/preview', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-UI-Session': nonce },
        body: JSON.stringify({ mode, config }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      return { label, ...result };
    }));
    status.textContent = 'Preview only. No classifier request was sent.';
    for (const preview of previews) {
      const levels = preview.datasetLabel + ' · Instruction ' + preview.instructionLevel + ' · Data ' + preview.dataLevel;
      content.append(node('h3', preview.label ? preview.label + ' · ' + levels : levels));
      for (const [index, item] of preview.cases.entries()) {
        const details = node('details');
        details.open = index === 0;
        details.append(node('summary', item.id.replaceAll('-', ' ')));
        details.append(node('p', configurationSummary(item.caseConfiguration)));
        details.append(node('p', item.counts.orders + (item.counts.orders === 1 ? ' order' : ' orders')
          + ' · ' + item.counts.shipments + (item.counts.shipments === 1 ? ' shipment record' : ' shipment records')));
        const providerRequest = preview.kind === 'provider-request';
        const decoded = providerRequest && decodedMessage(item.request);
        if (decoded) {
          details.append(node('p', 'Policy and case data from the user message'),
            node('pre', JSON.stringify(decoded, null, 2)));
        }
        const label = providerRequest ? 'Full provider request before encryption' : 'Classifier input';
        const full = node('pre', JSON.stringify(item.request, null, 2));
        if (decoded) {
          const raw = node('details');
          raw.append(node('summary', label), full);
          details.append(raw);
        } else {
          details.append(node('p', label), full);
        }
        content.append(details);
      }
    }
  } catch (error) {
    status.textContent = error.message;
  }
}
