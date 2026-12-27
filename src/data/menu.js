// Sample pickup menu. The items follow what the cafe shows on its Instagram;
// the prices are placeholders until the cafe confirms them. AUD, GST inclusive.
// `cat` drives the tab filter in the order flow.

export const CATEGORIES = [
  { id: 'coffee', label: 'Coffee' },
  { id: 'drinks', label: 'Drinks' },
  { id: 'food', label: 'Food' },
]

export const MENU = [
  { id: 'espresso', cat: 'coffee', name: 'Espresso', price: 4.0, desc: 'Single shot, house blend' },
  { id: 'longblack', cat: 'coffee', name: 'Long Black', price: 4.5, desc: 'Double shot, hot water' },
  { id: 'flatwhite', cat: 'coffee', name: 'Flat White', price: 5.0, desc: 'Double shot, silky milk' },
  { id: 'latte', cat: 'coffee', name: 'Latte', price: 5.0, desc: 'Double shot, textured milk' },
  { id: 'cappuccino', cat: 'coffee', name: 'Cappuccino', price: 5.0, desc: 'Double shot, cocoa dusted' },
  { id: 'piccolo', cat: 'coffee', name: 'Piccolo', price: 4.5, desc: 'Ristretto in a small glass' },
  { id: 'mocha', cat: 'coffee', name: 'Mocha', price: 5.5, desc: 'Espresso, chocolate, milk' },
  { id: 'batchbrew', cat: 'coffee', name: 'Batch Brew', price: 5.0, desc: 'Rotating single origin' },
  { id: 'pourover', cat: 'coffee', name: 'Pour Over', price: 6.5, desc: 'Hand brewed to order' },

  { id: 'hotchoc', cat: 'drinks', name: 'Hot Chocolate', price: 5.0, desc: 'Dark chocolate, steamed milk' },
  { id: 'chai', cat: 'drinks', name: 'Chai Latte', price: 5.5, desc: 'House spice blend' },
  { id: 'icedlatte', cat: 'drinks', name: 'Iced Latte', price: 6.0, desc: 'Double shot over ice and milk' },
  { id: 'icedlong', cat: 'drinks', name: 'Iced Long Black', price: 5.5, desc: 'Double shot over ice and water' },
  { id: 'matcha', cat: 'drinks', name: 'Matcha Latte', price: 6.0, desc: 'Layered over steamed milk' },
  { id: 'sparkling', cat: 'drinks', name: 'Sparkling Water', price: 4.0, desc: 'Chilled, 330ml' },

  { id: 'croissant', cat: 'food', name: 'Butter Croissant', price: 5.5, desc: 'Flaky and buttery' },
  { id: 'doughnut', cat: 'food', name: 'Glazed Doughnut', price: 6.0, desc: 'Soft, with a thin glaze' },
  { id: 'toastie', cat: 'food', name: 'Ham & Cheese Toastie', price: 9.5, desc: 'Leg ham, gruyère, seeded sourdough' },
  { id: 'reuben', cat: 'food', name: 'Reuben Toastie', price: 12.0, desc: 'Pastrami, sauerkraut, pickles, cheese' },
  { id: 'cookie', cat: 'food', name: 'Cookie Sandwich', price: 6.0, desc: 'Two chocolate cookies, creamy middle' },
  { id: 'wrap', cat: 'food', name: 'Chicken Wrap', price: 11.0, desc: 'Warm, with crisp salad' },
  { id: 'rolls', cat: 'food', name: 'Rice Paper Rolls', price: 9.0, desc: 'Fresh herbs, dipping sauce' },
]

const BY_ID = new Map(MENU.map((item) => [item.id, item]))

export function findMenuItem(id) {
  return BY_ID.get(id) || null
}
