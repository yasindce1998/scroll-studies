const toolbar = document.querySelector('#toolbar');
const filters = document.querySelector('#filters');
const query = document.querySelector('#query');
const group = document.querySelector('#group');
const label = document.querySelector('#label');
const feature = document.querySelector('#feature');
const clearFilters = filters.querySelector('button[type="reset"]');
const results = document.querySelector('#results');
const collections = [...document.querySelectorAll('.collection')].map(section => ({
  section,
  cards: [...section.querySelectorAll('.card')].map(element => {
    const tags = (element.dataset.tags || '').split('|').filter(Boolean);
    return {
      element,
      tags,
      searchText: `${element.dataset.label} ${tags.join(' ')} ${element.querySelector('h3').textContent} ${element.querySelector('.description').textContent}`.toLowerCase(),
    };
  }),
}));

function enablePromptCopy(card) {
  const button = card.querySelector('.copy-prompt');
  const promptLink = card.querySelector('.prompt-text');
  const status = card.querySelector('.copy-status');
  const defaultLabel = button.textContent;
  let resetTimer = null;

  button.addEventListener('click', async () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    if (resetTimer) {
      clearTimeout(resetTimer);
      resetTimer = null;
    }
    button.setAttribute('aria-disabled', 'true');
    status.textContent = 'Copying prompt…';
    try {
      const text = fetch(promptLink.href).then(async response => {
        if (!response.ok) throw new Error(`Prompt request failed: ${response.status}`);
        return response.text();
      });
      if (navigator.clipboard.write && window.ClipboardItem) {
        // Start the clipboard write during the click, before waiting for the network (required by Safari).
        const blob = text.then(markdown => new Blob([markdown], { type: 'text/plain' }));
        // The write can be refused before the browser consumes the data promise.
        blob.catch(() => {});
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
      } else {
        await navigator.clipboard.writeText(await text);
      }
      promptLink.hidden = true;
      button.textContent = 'Copied';
      button.dataset.copied = 'true';
      status.textContent = 'Prompt copied to clipboard.';
      resetTimer = setTimeout(() => {
        button.textContent = defaultLabel;
        delete button.dataset.copied;
        resetTimer = null;
      }, 2000);
    } catch {
      button.textContent = defaultLabel;
      delete button.dataset.copied;
      promptLink.hidden = false;
      status.textContent = 'Couldn’t copy. Try again or open the prompt to copy it manually.';
    } finally {
      button.removeAttribute('aria-disabled');
    }
  });

  promptLink.hidden = true;
  button.hidden = false;
}

function readFiltersFromURL() {
  const params = new URLSearchParams(location.search);
  const q = params.get('q');
  const g = params.get('group');
  const l = params.get('label');
  const f = params.get('feature');
  if (q !== null) query.value = q;
  if (g !== null && [...group.options].some(option => option.value === g)) group.value = g;
  if (l !== null && [...label.options].some(option => option.value === l)) label.value = l;
  if (f !== null && [...feature.options].some(option => option.value === f)) feature.value = f;
}

function writeFiltersToURL() {
  const params = new URLSearchParams();
  if (query.value.trim()) params.set('q', query.value.trim());
  if (group.value) params.set('group', group.value);
  if (label.value) params.set('label', label.value);
  if (feature.value) params.set('feature', feature.value);
  const search = params.toString();
  const next = `${location.pathname}${search ? `?${search}` : ''}${location.hash}`;
  if (next !== `${location.pathname}${location.search}${location.hash}`) {
    history.replaceState(null, '', next);
  }
}

function update(syncURL = true) {
  const words = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  for (const options of label.querySelectorAll('optgroup')) {
    options.disabled = Boolean(group.value && group.value !== options.dataset.group);
  }
  if (label.selectedOptions[0]?.parentElement.disabled) label.value = '';

  let count = 0;
  for (const { section, cards } of collections) {
    let visible = 0;
    for (const { element, tags, searchText } of cards) {
      const matches = (!group.value || group.value === element.dataset.group)
        && (!label.value || label.value === `${element.dataset.group}:${element.dataset.label}`)
        && (!feature.value || tags.includes(feature.value))
        && words.every(word => searchText.includes(word));
      element.hidden = !matches;
      if (matches) visible++;
    }
    section.hidden = visible === 0;
    count += visible;
  }
  clearFilters.disabled = !(query.value.trim() || group.value || label.value || feature.value);
  results.textContent = count ? `${count} ${count === 1 ? 'site' : 'sites'}` : 'No sites match. Try clearing the filters.';
  if (syncURL) writeFiltersToURL();
}

filters.addEventListener('input', () => update(true));
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', event => {
  event.preventDefault();
  query.value = '';
  group.value = '';
  label.value = '';
  feature.value = '';
  update(true);
});
for (const link of document.querySelectorAll('nav a[href="#stories"], nav a[href="#portfolios"], nav a[href="#motion"]')) {
  link.addEventListener('click', () => filters.reset());
}
if (navigator.clipboard) {
  for (const card of document.querySelectorAll('.card')) enablePromptCopy(card);
}
readFiltersFromURL();
toolbar.hidden = false;
update(false);
