// components/BuyButton.js
import { useWallet } from '@solana/wallet-adapter-react';
import bs58 from 'bs58';

export default function BuyButton({ listing }) {
  const { publicKey, signTransaction, sendTransaction } = useWallet();

  const handleBuy = async () => {
    if (!publicKey) return alert('Connect wallet');
    try {
      // 1. Ask backend to calculate fees (optional UX)
      const calcRes = await fetch('/api/purchase/calc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceSol: listing.priceSol, useToken: false }),
      });
      const { fees } = await calcRes.json();

      const confirm = window.confirm(`Buy for ${listing.priceSol} SOL? Marketplace fee ${fees.marketplaceFee} SOL, royalty ${fees.royaltyFee} SOL. Continue?`);
      if (!confirm) return;

      // 2. Get the serialized transaction to sign
      const txRes = await fetch('/api/purchase/create-tx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: listing._id, buyerPubkey: publicKey.toBase58() }),
      });
      const txJson = await txRes.json();
      if (!txJson.success) throw new Error(txJson.error || 'create-tx failed');

      const serialized = txJson.serializedTx;
      // decode transaction
      const raw = Buffer.from(serialized, 'base64');
      // Create Transaction object from raw - wallet adapters generally provide signTransaction which expects a Transaction instance
      const { Transaction } = await import('@solana/web3.js');
      const tx = Transaction.from(raw);

      // 3. Wallet signs & sends
      const signed = await signTransaction(tx); // prompts user to sign
      const signature = await sendTransaction(signed, /* connection */); // sendTransaction convenience from adapter

      // sendTransaction may already return signature. If not, use connection.sendRawTransaction
      // Wait for confirmation (optional)
      // 4. Inform backend to complete (mint) after confirming payment
      const completeRes = await fetch('/api/purchase/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId: listing._id, buyerPubkey: publicKey.toBase58(), paymentTxSignature: signature || signed.signature }),
      });
      const completeJson = await completeRes.json();
      if (!completeJson.success) throw new Error(completeJson.error || 'complete failed');

      alert('Purchase complete! NFT minted to your wallet: ' + completeJson.mintAddress);
    } catch (e) {
      console.error(e);
      alert('Buy failed: ' + (e.message || e.toString()));
    }
  };

  return <button onClick={handleBuy}>Buy for {listing.priceSol} SOL</button>;
}