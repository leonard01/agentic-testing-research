const labels = { instructionLevel: 'Instruction complexity', dataLevel: 'Data complexity' };
const levelList = (menu, key) => key === 'instructionLevel' ? menu.instructionLevels : menu.dataLevels;

export function datasetPairings(menu, config) {
  return menu?.datasets.find(({ id }) => id === config?.dataset)?.pairings ?? [];
}

export function formatClassificationSetting(menu, key, value) {
  if (key === 'dataset') return menu.datasets.find(({ id }) => id === value)?.label ?? value;
  if (value === 'live-classifier-v1') return menu.live.agentLabel;
  if (value === 'matched-single-v1') return 'One predefined case';
  if (key === 'agent' || key === 'testing') {
    return menu[key === 'agent' ? 'agents' : key].find(({ id }) => id === value).label;
  }
  return value + ' · ' + levelList(menu, key)[value - 1].name;
}

export function classificationControls(menu, prefix, title, { fixedLiveDataset = false } = {}) {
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
  const previews = {};
  for (const [key, label] of Object.entries(labels)) {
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

  function refresh() {
    for (const [key, { group, input }] of Object.entries(previews)) {
      const item = levelList(menu, key)[Number(input.value) - 1];
      const label = item.level + ' · ' + item.name;
      input.setAttribute('aria-valuetext', label);
      group.querySelector('output').textContent = label;
      group.querySelector('p').textContent = item.description;
    }
  }

  return {
    element, refresh,
    values: () => Object.fromEntries(Object.entries(fields)
      .map(([key, input]) => [key, input.type === 'range' ? Number(input.value) : input.value])),
    set(config, live) {
      for (const key of ['agent', 'testing']) {
        const list = live ? [{ id: config[key], label: formatClassificationSetting(menu, key, config[key]) }]
          : menu[key === 'agent' ? 'agents' : key];
        fields[key].replaceChildren(...list.map(({ label, id }) => new Option(label, id)));
      }
      fields.dataset.replaceChildren(...menu.datasets.map(({ label, id }) => new Option(label, id)));
      fields.dataset.disabled = live && fixedLiveDataset;
      for (const [key, input] of Object.entries(fields)) input.value = config[key];
      refresh();
    },
  };
}
