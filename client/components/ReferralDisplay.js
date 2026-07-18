export default function ReferralDisplay() {
  return (
    <div className="bg-blue-800 p-4 rounded-lg mb-6">
      <h3 className="text-xl font-bold">Referral Program</h3>
      <p>Earn 0.01 $SNIPES per referral! Share your link: https://yourmarketplace.com/ref/{Math.random().toString(36).slice(2)}</p>
      <p>Airdrop: Hold our token for 5% minting discounts.</p>
    </div>
  );
}