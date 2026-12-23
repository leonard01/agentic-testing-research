function jsonBlock(value) {
  const block = document.createElement('pre');
  block.textContent = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return block;
}

export function appendResultDetails(container, { output, input, missing = 'No output was captured.' }) {
  const heading = document.createElement('h3');
  heading.textContent = 'Output';
  container.append(heading, jsonBlock(output ?? missing));

  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Input sent';
  details.append(summary, jsonBlock(input));
  container.append(details);
}
