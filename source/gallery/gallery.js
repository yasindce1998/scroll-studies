const toolbar = document.querySelector('#toolbar');
const filters = document.querySelector('#filters');
const query = document.querySelector('#query');
const group = document.querySelector('#group');
const label = document.querySelector('#label');
const results = document.querySelector('#results');
const collections = [...document.querySelectorAll('.collection')].map(section => ({
  section,
  cards: [...section.querySelectorAll('.card')].map(element => ({
    element,
    searchText: `${element.dataset.label} ${element.querySelector('h3').textContent} ${element.querySelector('.description').textContent}`.toLowerCase(),
  })),
}));

function update() {
  const words = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  for (const options of label.querySelectorAll('optgroup')) {
    options.disabled = Boolean(group.value && group.value !== options.dataset.group);
  }
  if (label.selectedOptions[0]?.parentElement.disabled) label.value = '';

  let count = 0;
  for (const { section, cards } of collections) {
    let visible = 0;
    for (const { element, searchText } of cards) {
      const matches = (!group.value || group.value === element.dataset.group)
        && (!label.value || label.value === element.dataset.label)
        && words.every(word => searchText.includes(word));
      element.hidden = !matches;
      if (matches) visible++;
    }
    section.hidden = visible === 0;
    count += visible;
  }
  results.textContent = count ? `${count} ${count === 1 ? 'site' : 'sites'}` : 'No sites match. Try clearing the filters.';
}

filters.addEventListener('input', update);
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', event => {
  event.preventDefault();
  query.value = '';
  group.value = '';
  label.value = '';
  update();
});
for (const link of document.querySelectorAll('nav a[href="#stories"], nav a[href="#portfolios"]')) {
  link.addEventListener('click', () => filters.reset());
}
toolbar.hidden = false;
update();
