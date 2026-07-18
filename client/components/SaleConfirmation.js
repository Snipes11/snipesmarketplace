import { useState } from 'react';

export default function SaleConfirmation({ price, onConfirm }) {
  const [discountApplied, setDiscountApplied] = useState(true); // Simulate token discount
  const sellerFee = price * (Math.random() * (0.02 - 0.015) + 0.015); // 1.5%-2%
  const royalty = price * 0.05; // 5% creator royalty
  const discount = discountApplied ? price * 0.005 : 0; // 0.5% token discount
  const total = price + sellerFee + royalty - discount;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
      <div className="bg-gray-800 p-6 rounded-lg text-white">
        <h2 className="text-2xl mb-4">Confirm Sale</h2>
        <p>Price: {price} SOL</p>
        <p>Seller Fee: {sellerFee.toFixed(4)} SOL (1.5%-2%)</p>
        <p>Creator Royalty: {royalty.toFixed(4)} SOL (5%)</p>
        <p>Token Discount: -{discount.toFixed(4)} SOL (if applicable)</p>
        <p className="font-bold mt-2">Total: {total.toFixed(4)} SOL</p>
        <button onClick={onConfirm} className="bg-green-600 text-white p-2 rounded mt-4 mr-2">Confirm</button>
        <button onClick={() => {}} className="bg-red-600 text-white p-2 rounded mt-4">Cancel</button>
      </div>
    </div>
  );
}