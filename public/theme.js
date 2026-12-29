// Colours. The five state colours are the ones the engine uses too. Nothing else in the
// room that glows may use them, so a glowing colour always means a state.
export const STATUS = { working: '#C5F862', waiting: '#FFE047', idle: '#98A4B9', done: '#46D9AC', failed: '#FF5975' };

// the same marks as the engine: diamond, two bars, ring, check, cross
const mark = { working: '<path d="M8 1.5 14.5 8 8 14.5 1.5 8Z"/>', waiting: '<path d="M3.5 2h3.2v12H3.5zM9.3 2h3.2v12H9.3z"/>',
  idle: '<path fill-rule="evenodd" d="M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2m0 2.4a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2"/>',
  done: '<path d="m2 8.6 2-2 2.7 2.7L12.300 3.700l2 2L6.700 13.300Z"/>', failed: '<path d="m2 4 2-2 4 4 4-4 2 2-4 4 4 4-2 2-4-4-4 4-2-2 4-4Z"/>' };
export const glyph = status => `<svg viewBox="0 0 16 16" fill="${STATUS[status]}">${mark[status]}</svg>`;

// Which tool a session runs in. Two shapes and two tones, cream and ink, as nothing that means a state, a cat or a
// team may lend its colour: Claude is round and light, Codex square and dark. No value the office knows, no mark.
export const APPS = { claude: 'Claude', codex: 'Codex' };
export const appTag = app => (Object.hasOwn(APPS, app ?? '') ? `<i class="app ${app}">${APPS[app]}</i>` : '');

// the house: plaster, oak, walnut and petrol paint
export const PAINT = { wall: '#E9DFCA', dado: '#8CA097', petrol: '#244744', petrolDeep: '#1B3836', oak: '#B98A62', oakDeep: '#94683F', walnut: '#684333', walnutDeep: '#523426',
  runner: '#456359', runnerEdge: '#304B43', ink: '#203332', paper: '#FFF5DE',
  tile: '#D9CFB8', tileDark: '#A9B5A6', snacks: '#A9553E', drinks: '#2E6F78' };      // the pantry: its floor and its two machines
// one colour for each team: its rug, and a stronger one of the same family for its neckwear and the lead's chair
export const TEAMS = [
  { rug: '#73869A', edge: '#607285', cloth: '#2F5E86' },   // denim
  { rug: '#A77C69', edge: '#916753', cloth: '#8E4630' },   // clay
  { rug: '#89947C', edge: '#747F68', cloth: '#2F6B4C' },   // sage
  { rug: '#A89880', edge: '#92826A', cloth: '#6A4C6E' },   // mushroom
];
export const LINE = '#E8DDC7';

// The look of a project: one of twelve pairs of a rug and a neckwear colour, and one of three ways the rug is trimmed. The number
// comes from the project's name (lib/look.mjs), so the same project looks the same every day. None of the colours is a state's.
const MORE = [
  { rug: '#6F9391', edge: '#5B7F7D', cloth: '#1F6E70' },   // lagoon
  { rug: '#B08F87', edge: '#9A7971', cloth: '#A8576A' },   // rosewood
  { rug: '#8A84A0', edge: '#756F8B', cloth: '#51498C' },   // iris
  { rug: '#A6A078', edge: '#908A63', cloth: '#7A7327' },   // olive
  { rug: '#7C7F84', edge: '#686B70', cloth: '#3C434C' },   // slate
  { rug: '#B39A6E', edge: '#9C8459', cloth: '#9A6A1C' },   // ochre
  { rug: '#83A08F', edge: '#6E8B7A', cloth: '#3F8F78' },   // mint
  { rug: '#95717C', edge: '#7F5D68', cloth: '#74304A' },   // plum
];
const PAIRS = [...TEAMS, ...MORE], NEUTRAL = { rug: '#9B958A', edge: '#868075', cloth: '#6B7285', trim: 0 };
export const TRIMS = 3;      // plain, a line all round, a band at each end
export const lookOf = n => (Number.isInteger(n) && n >= 0 && n < PAIRS.length * TRIMS ? { ...PAIRS[n % PAIRS.length], trim: Math.floor(n / PAIRS.length) } : NEUTRAL);

// the lead is always the ginger one; the others get the first coat their team is not using yet
export const GINGER = { fur: '#F7A340', dark: '#D9761C', pale: '#FFE6C4', paw: '#FFE6C4', eye: '#1C1512', stripes: true };
export const COATS = [
  { fur: '#8D97A8', dark: '#69738A', pale: '#E9EDF3', paw: '#E9EDF3', eye: '#1B1C22', stripes: true },    // grey tabby
  { fur: '#35343F', dark: '#25242D', pale: '#F4F1EC', paw: '#F4F1EC', eye: '#F0D27A', stripes: false },   // tuxedo
  { fur: '#F6F0E6', dark: '#D9CDBB', pale: '#FFFFFF', paw: '#FFFFFF', eye: '#26303F', stripes: false },   // white
  { fur: '#9A6B47', dark: '#6E472C', pale: '#EBD3B4', paw: '#EBD3B4', eye: '#1C1512', stripes: true },    // brown tabby
  { fur: '#EAD9BF', dark: '#6A4B3C', pale: '#F8EEDD', paw: '#6A4B3C', eye: '#2B4F7A', stripes: false, points: true },  // siamese
  { fur: '#5D7088', dark: '#475A72', pale: '#7F93AB', paw: '#5D7088', eye: '#F2C25B', stripes: false },   // blue
  { fur: '#FBF3E6', dark: '#D98236', pale: '#FFFFFF', paw: '#FFFFFF', eye: '#1C1512', stripes: false, patches: '#3A3540' },  // calico
  { fur: '#C9B8A6', dark: '#A38E79', pale: '#F3E9DC', paw: '#F3E9DC', eye: '#1C1512', stripes: true },    // sand
];

// What falls out of the two machines in the pantry. All of it is made up. The small drawing is for the page; the thing itself is
// in shapes.js, under the same name.
export const TREATS = [
  { id: 'fish', from: 'snacks', name: 'a dried fish', tone: '#7E9BB5', art: '<path d="M27 20l9-7v14z" fill="#5F7D98"/><ellipse cx="17" cy="20" rx="13" ry="7.500" fill="#7E9BB5"/><path d="M15 15.500q3 4.500 0 9M20 15q3 5 0 10" fill="none" stroke="#5F7D98" stroke-width="1.600"/><circle cx="9.500" cy="18.500" r="1.500" fill="#203332"/>' },
  { id: 'tin', from: 'snacks', name: 'a tin of tuna mousse', tone: '#C9A15A', art: '<path d="M6 16v10q0 5 14 5t14-5V16z" fill="#C9A15A"/><ellipse cx="20" cy="15" rx="14" ry="5" fill="#FFF5DE"/><path d="M25 15l5-2.500v5z" fill="#A9553E"/><ellipse cx="20" cy="15" rx="6" ry="2.300" fill="#A9553E"/><path d="M6 22q0 5 14 5t14-5" fill="none" stroke="#94683F" stroke-width="1.500"/>' },
  { id: 'mouse', from: 'snacks', name: 'a sugar mouse', tone: '#C98FA3', art: '<path d="M30 25q7 1 5-6" fill="none" stroke="#A5667C" stroke-width="2" stroke-linecap="round"/><path d="M4 26q3-12 15-12 12 0 12 12z" fill="#C98FA3"/><circle cx="13" cy="13.500" r="4.200" fill="#C98FA3"/><circle cx="13" cy="13.500" r="2.200" fill="#F1D3DC"/><circle cx="9.500" cy="21" r="1.300" fill="#203332"/><circle cx="4.500" cy="25" r="1.500" fill="#A5667C"/>' },
  { id: 'bag', from: 'snacks', name: 'a bag of crunchies', tone: '#D98A4A', art: '<path d="M9 7l2.500 2L14 7l2.500 2L19 7l2.500 2L24 7l2.500 2L29 7l2 2-1 25H10L8 9z" fill="#D98A4A"/><ellipse cx="19.500" cy="22" rx="8" ry="7.500" fill="#FFF5DE"/><ellipse cx="19.500" cy="24.300" rx="3.200" ry="2.600" fill="#684333"/><circle cx="15.200" cy="20.800" r="1.400" fill="#684333"/><circle cx="18" cy="18.600" r="1.400" fill="#684333"/><circle cx="21" cy="18.600" r="1.400" fill="#684333"/><circle cx="23.800" cy="20.800" r="1.400" fill="#684333"/>' },
  { id: 'milk', from: 'drinks', name: 'a carton of milk', tone: '#E4DCC8', art: '<path d="M11 15l4-7h10l4 7z" fill="#B9AE97"/><path d="M15 5h10v4H15z" fill="#E4DCC8"/><path d="M11 15h18v19H11z" fill="#E4DCC8"/><path d="M11 27q4.500-3 9 0t9 0v7H11z" fill="#7FA8A0"/><ellipse cx="20" cy="21.500" rx="4" ry="3" fill="#2E6F78"/>' },
  { id: 'bottle', from: 'drinks', name: 'a bottle of catnip lemonade', tone: '#7FA8A0', art: '<path d="M17 5h6v4h-6z" fill="#1B3836"/><path d="M17.500 9h5v5q5 2 5 7v13q0 1-1 1h-13q-1 0-1-1V21q0-5 5-7z" fill="#7FA8A0"/><path d="M12.500 21h15v8h-15z" fill="#FFF5DE"/><path d="M20 28q-5-3 0-6 5 3 0 6z" fill="#4B6850"/>' },
  { id: 'can', from: 'drinks', name: 'a can of fish fizz', tone: '#8C7BA6', art: '<path d="M11 9h18v23H11z" fill="#8C7BA6"/><ellipse cx="20" cy="32" rx="9" ry="3" fill="#8C7BA6"/><ellipse cx="20" cy="9" rx="9" ry="3" fill="#D8D3DE"/><path d="M18 8.500h4" stroke="#6B5C85" stroke-width="1.800" stroke-linecap="round"/><ellipse cx="18.500" cy="21" rx="5" ry="3" fill="#FFF5DE"/><path d="M22 21l4-2.500v5z" fill="#FFF5DE"/><circle cx="24.500" cy="15" r="1.200" fill="#FFF5DE"/><circle cx="21.500" cy="14" r=".9" fill="#FFF5DE"/>' },
  { id: 'cup', from: 'drinks', name: 'a cup of warm cream', tone: '#C98B5A', art: '<path d="M22 12L26 2" stroke="#2E6F78" stroke-width="2.200" stroke-linecap="round"/><path d="M10 14h20l-2.500 20h-15z" fill="#C98B5A"/><path d="M10.900 21h18.200l-.9 7H11.800z" fill="#FFF5DE"/><rect x="8.500" y="10.500" width="23" height="4.500" rx="1.500" fill="#523426"/>' },
];
export const treatArt = t => `<svg viewBox="0 0 40 40" aria-hidden="true">${t.art}</svg>`;
