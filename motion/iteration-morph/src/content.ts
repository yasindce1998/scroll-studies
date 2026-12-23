export interface Critique {
  target: string;
  side: 'l' | 'r';
  label: string;
  text: string;
}

export const stops = [
  { name: 'Rough draft', note: 'A wireframe. Everything has the same weight, so nothing leads.' },
  { name: 'Louder price', note: 'The price takes the size. The unit and the promise are still missing.' },
  { name: 'The total', note: 'One line that says what a month really costs.' },
  { name: 'Reassurance', note: 'A billing switch and a cancel promise move closer to the decision.' },
  { name: 'Honest and polished', note: 'Same card, plainer words: $0 due today, in the loudest spot.' },
];

export const copy = {
  plan: ['Plan name', 'Team', 'Team', 'Team', 'Team'],
  price: ['$XX', '$24', '$24', '$24', '$24'],
  unit: ['', '/mo', 'per seat / month', 'per seat / month', 'per seat / month'],
  feats: [
    ['Feature one', 'Feature two'],
    ['Unlimited projects', 'Priority support'],
    ['Unlimited projects', 'Shared libraries'],
    ['Unlimited projects', 'Shared libraries'],
    ['Unlimited projects', 'Shared libraries'],
  ],
  row1: [['', ''], ['', ''], ['Total per month', '$120'], ['5 seats × $24', '$120'], ['5 seats × $24', '$120']],
  row2: [['', ''], ['', ''], ['', ''], ['Billed monthly', ''], ['14-day free trial', '−$120']],
  row3: [['', ''], ['', ''], ['', ''], ['', ''], ['Due today', '$0']],
  btn: ['Submit', 'Continue', 'Continue', 'Start plan', 'Start free for 14 days'],
  fine: ['lorem ipsum dolor', 'Terms apply.', 'Terms apply.', 'Cancel anytime.', 'No card needed. Cancel anytime.'],
};

export const critiques: Critique[][] = [
  [
    { target: '.price-row', side: 'r', label: 'price', text: 'Where is the price? I had to hunt for it. The cost is the whole decision.' },
    { target: '.btn', side: 'l', label: 'button', text: '“Submit” what? Say what happens when I press this.' },
  ],
  [
    { target: '.price-row', side: 'r', label: 'price', text: 'Better. But $24 of what? Per seat? Per month? Add the unit.' },
    { target: '.feats', side: 'l', label: 'features', text: 'Two bullets, neither about money. Keep what changes the decision.' },
  ],
  [
    { target: '.row-1', side: 'r', label: 'total', text: 'Now I can see a real monthly total. No maths in my head.' },
    { target: '.btn', side: 'l', label: 'button', text: 'Still says “Continue”. Name the commitment, not the click.' },
  ],
  [
    { target: '.toggle', side: 'r', label: 'billing switch', text: 'Monthly or yearly belongs before the price, not after it.' },
    { target: '.fine', side: 'l', label: 'fine print', text: '“Cancel anytime” is buried at 10px. Lift it next to the button.' },
  ],
  [
    { target: '.btn', side: 'r', label: 'button', text: '“Start free for 14 days” says what it costs: nothing, today.' },
    { target: '.row-3', side: 'l', label: 'due today', text: 'Due today: $0. That one line is the whole point of the card.' },
  ],
];
