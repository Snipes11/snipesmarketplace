export default function handler(req, res) {
  const items = [
    { itemId: "sword1", name: "Iron Sword", power: 5, price: 10, type: "weapon" },
    { itemId: "shield1", name: "Wooden Shield", power: 3, price: 8, type: "armor" },
    { itemId: "boots1", name: "Swift Boots", power: 2, price: 7, type: "speed" }
  ];

  res.status(200).json({ items });
}
