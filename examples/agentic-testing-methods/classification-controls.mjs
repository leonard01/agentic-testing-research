import { contractProblem, defaultRequestDetail } from './case-configuration.mjs';

const labels = { instructionLevel: 'Instruction complexity', dataLevel: 'Data complexity' };
const levelList = (menu, key) => key === 'instructionLevel' ? menu.instructionLevels : menu.dataLevels;
const dataQualityOptions = [
  [1, 'Complete records'],
  [2, 'More complete records'],
  [3, 'Incomplete or ambiguous records'],
  [4, 'Conflicting records'],
];
const optionList = new Intl.ListFormat('en', { style: 'long', type: 'disjunction' });

export function datasetPairings(menu, config) {
  return menu?.datasets.find(({ id }) => id === config?.dataset)?.pairings ?? [];
}

export function dataQualityHelp(menu, config) {
  const pairs = datasetPairings(menu, config);
  const supported = dataQualityOptions.filter(([level]) => pairs.includes(config.instructionLevel + '/' + level))
    .map(([, label]) => label);
  if (!supported.length) {
    return `This dataset has no data quality options at Instruction ${config.instructionLevel}. Choose another instruction level or dataset.`;
  }
  return `For this dataset at Instruction ${config.instructionLevel}, choose ${optionList.format(supported)}.`;
}

export function configurationProblem(menu, config) {
  const dataset = menu.datasets.find(({ id }) => id === config.dataset);
  const pair = config.instructionLevel + '/' + config.dataLevel;
  const minimum = dataset?.minimumOrders[pair];
  if (!minimum) {
    return dataQualityHelp(menu, config);
  }
  const requestProblem = requestInformationProblem(menu, config);
  if (requestProblem) return requestProblem;
  if (!Number.isInteger(config.orderCount) || config.orderCount > menu.orderCountRange.max) {
    return 'Choose a whole number of orders up to ' + menu.orderCountRange.max + '.';
  }
  if (config.orderCount < minimum) return 'This scenario needs at least ' + minimum + ' orders.';
  return '';
}

export function requestInformationProblem(menu, config) {
  const detail = config.requestDetail ?? defaultRequestDetail;
  if (!menu.requestDetails.some(({ id }) => id === detail)) return 'Choose supported request information.';
  if (detail === 'order-number' && !menu.datasets.find(({ id }) => id === config.dataset)?.orderNumberPairings
    .includes(config.instructionLevel + '/' + config.dataLevel)) {
    return 'Adding an order number requires a supported pairing with an ambiguous order match. Open Supported pairings or choose Product and address.';
  }
  return '';
}

export function pairingGuide(menu, { comparison = false } = {}) {
  const element = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = 'Supported pairings';
  const content = document.createElement('div');
  element.append(title, content);
  return { element, update(config, live) {
    const dataset = menu.datasets.find(({ id }) => id === config.dataset);
    if (!dataset) return;
    const overview = document.createElement('p');
    overview.textContent = dataset.label + ' has predefined fixtures for ' + dataset.pairings.length + ' pairings.'
      + (live && comparison ? ' The live pilot uses Instruction 1 versus Instruction 2, both with Data 1. Switch to Offline for all pairings.' : '');
    const pairs = document.createElement('ul');
    for (const instruction of menu.instructionLevels) {
      const allowed = menu.dataLevels.filter(({ level }) => dataset.pairings.includes(instruction.level + '/' + level));
      if (!allowed.length) continue;
      const row = document.createElement('li');
      row.textContent = 'Instruction ' + instruction.level + ' · ' + instruction.name + ' — '
        + allowed.map(({ level, name }) => 'Data ' + level + ' · ' + name).join(', ');
      pairs.append(row);
    }
    const request = document.createElement('p');
    request.textContent = dataset.orderNumberPairings.length
      ? 'Add order number is supported at ' + dataset.orderNumberPairings.map((pair) => 'Instruction ' + pair.replace('/', ' / Data ')).join(', ') + '.'
      : 'This dataset has no matched order-number example.';
    content.replaceChildren(overview, pairs, request);
  } };
}

export function caseContractGuide(menu) {
  const element = document.createElement('details');
  const title = document.createElement('summary');
  title.textContent = 'Agent case configurations';
  const selector = document.createElement('label');
  selector.textContent = 'Agent under test';
  const agent = document.createElement('select');
  agent.setAttribute('aria-label', 'Agent under test');
  agent.append(...menu.caseContracts.map(({ id, label, status }) =>
    new Option(label + (status === 'planning' ? ' (planning fixture)' : ''), id)));
  selector.append(agent);
  const controls = document.createElement('div');
  element.append(title, selector, controls);
  function update() {
    const contract = menu.caseContracts.find(({ id }) => id === agent.value);
    const summary = document.createElement('p');
    summary.textContent = (contract.status === 'planning' ? 'Planning fixture only. Execution is unavailable. ' : '')
      + contract.revision + ' · ' + contract.expectedEvidence;
    const unavailable = document.createElement('p');
    unavailable.textContent = Object.entries(contract.inapplicable).map(([key, value]) => key + ' · ' + value).join(' ');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const settings = {};
    const fields = Object.entries(contract.dimensions).map(([key, spec]) => {
      const label = document.createElement('label');
      label.textContent = spec.label;
      if (!spec.options || contract.status === 'executable') {
        const display = document.createElement('p');
        display.textContent = spec.options?.map(({ label }) => label).join(', ') ?? (spec.range
          ? spec.range.join('–') : 'Defined by the fixture');
        display.prepend(spec.label + ' · ');
        return display;
      }
      const select = document.createElement('select');
      select.setAttribute('aria-label', spec.label);
      const example = document.createElement('p');
      const sync = () => {
        const option = spec.options[select.selectedIndex];
        settings[key] = option.id;
        example.textContent = option.example ?? '';
        status.textContent = contractProblem(contract, settings) || 'Supported planning configuration.';
      };
      select.append(...spec.options.map(({ id, label }) => new Option(label, id)));
      select.value = spec.default;
      select.addEventListener('change', sync);
      sync();
      label.append(select, example);
      return label;
    });
    controls.replaceChildren(summary, ...fields, unavailable, status);
  }
  agent.addEventListener('change', update);
  update();
  return element;
}

export function formatClassificationSetting(menu, key, value) {
  if (key === 'dataset') return menu.datasets.find(({ id }) => id === value)?.label ?? value;
  if (value === 'live-classifier-v1') return menu.live.agentLabel;
  if (value === 'matched-single-v1') return 'One predefined case';
  if (key === 'requestDetail') return menu.requestDetails.find(({ id }) => id === (value ?? defaultRequestDetail))?.label ?? value;
  if (key === 'agent' || key === 'testing') {
    return menu[key === 'agent' ? 'agents' : key].find(({ id }) => id === value).label;
  }
  return value + ' · ' + levelList(menu, key)[value - 1].name;
}

export function classificationControls(menu, prefix, title, { fixedLiveDataset = false, custom = false } = {}) {
  const element = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = title;
  element.append(legend);
  const fields = {};
  for (const [key, label] of [['dataset', 'Dataset'], ['agent', 'Agent profile'], ['testing', 'Testing profile']]) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const select = document.createElement('select');
    select.id = prefix + '-' + key;
    fields[key] = select;
    wrapper.append(select);
    element.append(wrapper);
  }
  const request = document.createElement('label');
  request.textContent = 'Request information';
  fields.requestDetail = document.createElement('select');
  fields.requestDetail.setAttribute('aria-label', 'Request information');
  fields.requestDetail.append(...menu.requestDetails.map(({ id, label }) => new Option(label, id)));
  request.append(fields.requestDetail);
  element.append(request);
  const previews = {};
  for (const [key, label] of Object.entries(labels)) {
    if (custom && key === 'dataLevel') {
      const wrapper = document.createElement('label');
      wrapper.textContent = 'Data quality';
      const select = document.createElement('select');
      select.id = prefix + '-' + key;
      for (const [value, name] of dataQualityOptions) select.add(new Option(name, value));
      fields[key] = select;
      wrapper.append(select);
      element.append(wrapper);
      continue;
    }
    const group = document.createElement('div');
    group.className = 'level';
    group.innerHTML = '<div><label></label><button type="button" class="info secondary" aria-expanded="false">Read more</button></div>'
      + '<input type="range" min="1" max="4" step="1"><output></output><p class="muted"></p><dl class="examples" hidden></dl>';
    const input = group.querySelector('input');
    const more = group.querySelector('button');
    const examples = group.querySelector('dl');
    input.id = prefix + '-' + key;
    fields[key] = input;
    previews[key] = { group, input };
    group.querySelector('label').htmlFor = input.id;
    group.querySelector('label').textContent = label;
    examples.id = input.id + '-examples';
    more.setAttribute('aria-controls', examples.id);
    more.setAttribute('aria-label', 'Read more about ' + label.toLowerCase());
    more.addEventListener('click', () => {
      examples.hidden = !examples.hidden;
      more.setAttribute('aria-expanded', String(!examples.hidden));
    });
    for (const item of levelList(menu, key)) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = item.level + ' · ' + item.name;
      detail.textContent = item.example;
      examples.append(term, detail);
    }
    element.append(group);
  }
  const countOutput = document.createElement('output');
  if (custom) {
    const group = document.createElement('div');
    group.className = 'level';
    const label = document.createElement('label');
    label.textContent = 'Order count';
    const input = document.createElement('input');
    input.id = prefix + '-orderCount';
    label.htmlFor = input.id;
    input.type = 'range';
    input.min = menu.orderCountRange.min;
    input.max = menu.orderCountRange.max;
    countOutput.htmlFor = input.id;
    fields.orderCount = input;
    group.append(label, input, countOutput);
    element.append(group);
  }

  const guide = pairingGuide(menu, { comparison: fixedLiveDataset });
  element.append(guide.element);
  let liveMode = false;
  function refresh() {
    for (const [key, { group, input }] of Object.entries(previews)) {
      const item = levelList(menu, key)[Number(input.value) - 1];
      const label = item.level + ' · ' + item.name;
      input.setAttribute('aria-valuetext', label);
      group.querySelector('output').textContent = label;
      group.querySelector('p').textContent = item.description;
    }
    if (custom) {
      const value = fields.orderCount.value;
      countOutput.textContent = value + (value === '1' ? ' order' : ' orders');
      fields.orderCount.setAttribute('aria-valuetext', countOutput.textContent);
    }
    guide.update({ dataset: fields.dataset.value }, liveMode);
  }

  return {
    element, refresh,
    values: () => Object.fromEntries(Object.entries(fields)
      .map(([key, input]) => [key, input.type === 'range' || key === 'dataLevel' ? Number(input.value) : input.value])),
    set(config, live) {
      liveMode = live;
      for (const key of ['agent', 'testing']) {
        const list = live ? [{ id: config[key], label: formatClassificationSetting(menu, key, config[key]) }]
          : menu[key === 'agent' ? 'agents' : key];
        fields[key].replaceChildren(...list.map(({ label, id }) => new Option(label, id)));
      }
      fields.dataset.replaceChildren(...menu.datasets.map(({ label, id }) => new Option(label, id)));
      fields.dataset.disabled = live && fixedLiveDataset;
      fields.requestDetail.disabled = live && fixedLiveDataset;
      for (const [key, input] of Object.entries(fields)) input.value = config[key]
        ?? (key === 'requestDetail' ? defaultRequestDetail : menu.orderCountRange.min);
      refresh();
    },
  };
}
