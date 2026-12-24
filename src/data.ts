export type DishId = 'pizza' | 'steak' | 'taco' | 'burger';

export type Item = { id: string; name: string; price: number; note: string; dish?: DishId };

export type Course = {
  id: string;
  name: string;
  short: string;
  /** The Kaushan line under the course name. */
  script: string;
  /** Deepened version of the dish's hero colour, dark enough for cream text at 4.5:1. */
  paint: string;
  accent: string;
  dish: DishId;
  alt: string;
  items: Item[];
};

export const COURSES: Course[] = [
  {
    id: 'small-plates',
    name: 'Small Plates',
    short: 'Small',
    script: 'start here',
    paint: '#6E4208',
    accent: '#F2B84B',
    dish: 'taco',
    alt: 'Crispy beef taco with cheddar, tomato and onion',
    items: [
      { id: 'taco', name: 'Street Taco', price: 7, note: 'Two corn shells, fried the second you order', dish: 'taco' },
      { id: 'marrow', name: 'Bone Marrow', price: 14, note: 'Split, roasted, served with the spoon it needs' },
      { id: 'wings', name: 'Wings, Dry-Rubbed', price: 11, note: 'Twelve hours in the rub. Nine minutes in the fryer.' },
      { id: 'corn', name: 'Charred Corn Ribs', price: 9, note: 'Cut on the bone, blistered over the coals' },
    ],
  },
  {
    id: 'from-the-flame',
    name: 'From the Flame',
    short: 'Flame',
    script: 'the whole point',
    paint: '#5A1A1F',
    accent: '#F08A80',
    dish: 'steak',
    alt: 'Grilled ribeye steak with herb butter and rosemary',
    items: [
      { id: 'ribeye', name: 'Ribeye', price: 38, note: 'Dry-aged forty-five days. Bone in. Herb butter.', dish: 'steak' },
      { id: 'lamb', name: 'Lamb Chops', price: 34, note: 'Four of them, pink, rosemary and salt' },
      { id: 'sirloin', name: 'Sirloin Cap', price: 29, note: 'Sliced against the grain, chimichurri' },
      { id: 'branzino', name: 'Whole Branzino', price: 32, note: 'Scored, salted, straight onto the bars' },
    ],
  },
  {
    id: 'wood-fired',
    name: 'Wood-Fired',
    short: 'Fired',
    script: 'ninety seconds',
    paint: '#9C2810',
    accent: '#FFB878',
    dish: 'pizza',
    alt: 'Wood-fired pepperoni and basil pizza',
    items: [
      { id: 'pepperoni', name: 'Pepperoni & Basil', price: 21, note: 'Forty-eight hour proof. Ninety seconds in the oven.', dish: 'pizza' },
      { id: 'margherita', name: 'Margherita', price: 18, note: 'Three ingredients. Nowhere to hide.' },
      { id: 'nduja', name: 'Nduja & Honey', price: 23, note: 'Hot sausage, hotter oven, cold honey' },
      { id: 'clam', name: 'White Clam', price: 24, note: 'No tomato, no apology. All garlic.' },
    ],
  },
  {
    id: 'handhelds',
    name: 'Handhelds',
    short: 'Hands',
    script: 'two hands',
    paint: '#3A2118',
    accent: '#E3AE80',
    dish: 'burger',
    alt: 'Double cheeseburger with lettuce, tomato and red onion',
    items: [
      { id: 'double', name: 'The Double', price: 19, note: 'Smashed, never pressed. Two patties, one slice.', dish: 'burger' },
      { id: 'sando', name: 'Fried Chicken Sando', price: 17, note: 'Buttermilk overnight, pickles, hot honey' },
      { id: 'melt', name: 'Short Rib Melt', price: 21, note: 'Braised eight hours, griddled on rye' },
      { id: 'single', name: 'The Single', price: 14, note: 'Same patty. Less argument.' },
    ],
  },
];

export const SIDES: Item[] = [
  { id: 'fries', name: 'Fat Fries', price: 7, note: '' },
  { id: 'greens', name: 'Charred Greens', price: 8, note: '' },
  { id: 'slaw', name: 'Buttermilk Slaw', price: 5, note: '' },
  { id: 'flatbread', name: 'Grilled Flatbread', price: 6, note: '' },
  { id: 'pickles', name: 'House Pickles', price: 4, note: '' },
];

export const ITEMS = new Map(
  [...COURSES.flatMap((c) => c.items), ...SIDES].map((item) => [item.id, item])
);

/** The four plates on the hero ring, in the order they come round. */
export const HERO: { dish: DishId; item: string; bg: string; alt: string }[] = [
  { dish: 'pizza', item: 'pepperoni', bg: '#C7431A', alt: 'Wood-fired pepperoni and basil pizza' },
  { dish: 'steak', item: 'ribeye', bg: '#6E2B30', alt: 'Grilled ribeye steak with herb butter and rosemary' },
  { dish: 'taco', item: 'taco', bg: '#A36410', alt: 'Crispy beef taco with cheddar, tomato and onion' },
  { dish: 'burger', item: 'double', bg: '#4A342A', alt: 'Double cheeseburger with lettuce, tomato and red onion' },
];

/** Hung in the order you would walk past them: in off the street, through to the fire. */
export const SHOTS = [
  { src: '/gallery-05.webp', name: 'The Two-Top', note: 'best seat in the house', ratio: 1, alt: 'A two-top by the window at dusk, one candle lit, street light behind the glass' },
  { src: '/gallery-01.webp', name: 'The Room', note: 'sixty covers, one fire', ratio: 16 / 9, alt: 'The dining room mid-service, every table taken, the open kitchen glowing at the back' },
  { src: '/gallery-02.webp', name: 'The Table', note: 'everything, at once', ratio: 16 / 9, alt: 'A full table shot from directly overhead, four dishes and hands reaching in' },
  { src: '/gallery-06.webp', name: 'The Pour', note: 'poured heavy', ratio: 1, alt: 'A drink being poured at the bar, the stream caught mid-fall' },
  { src: '/gallery-07.webp', name: 'Service', note: 'seven till eleven', ratio: 16 / 9, alt: 'Front of house crossing the floor with plates up, the room blurred around them' },
  { src: '/gallery-03.webp', name: 'The Pass', note: 'where it leaves us', ratio: 1, alt: 'A finished plate on the pass under the heat lamps' },
  { src: '/gallery-04.webp', name: 'The Fire', note: 'on since six', ratio: 1, alt: 'Flame coming up through the grill bars around a steak, sparks in the dark' },
];

/** Reserved fictional range (555-01xx), so no real line ever rings. */
export const PHONE_DISPLAY = '(212) 555-0147';
export const PHONE_HREF = 'tel:+12125550147';
