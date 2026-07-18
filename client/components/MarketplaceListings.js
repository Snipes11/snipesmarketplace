// components/MarketplaceListings.js
import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import NFTCard from "./NFTCard";

export default function MarketplaceListings() {
  const [listings, setListings] = useState([]);
  const { publicKey } = useWallet();

  useEffect(() => {
    fetch("http://localhost:5000/nfts")
      .then(r => r.json())
      .then(data => {
        // Transform the data to include proper NFT structure
        const transformedData = data.map((listing, index) => ({
          id: listing.mint || listing._id || `listing-${index}`,
          name: listing.name || `NFT #${index + 1}`,
          image: listing.image || listing.imageUrl || '/placeholder.png',
          price: listing.price || listing.priceSol || '0.01',
          collection: listing.collection || 'Marketplace',
          description: listing.description || '',
          mint: listing.mint,
          ...listing
        }));
        setListings(transformedData);
      })
      .catch(() => setListings([]));
  }, []);

  const handleBuy = async (id) => {
    if (!publicKey) {
      alert("Please connect wallet first");
      return;
    }

    try {
      const res = await fetch("http://localhost:5000/buy", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({ buyer: publicKey.toString(), nftId: id })
      });
      const data = await res.json();
      if (data.success) alert("Purchase success");
      else alert("Buy failed: " + (data.message || "unknown"));
    } catch (e) { console.error(e); alert("Buy failed"); }
  };

  return (
    <section>
      <h2 style={{ marginBottom: '20px', color: 'var(--text)' }}>Marketplace Listings</h2>
      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", 
        gap: 20,
        maxWidth: '100%'
      }}>
        {listings.map((listing) => (
          <NFTCard 
            key={listing.id} 
            nft={listing}
          />
        ))}
      </div>
      
      {listings.length === 0 && (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px', 
          color: 'var(--muted)' 
        }}>
          <p>No NFTs listed for sale yet.</p>
        </div>
      )}
    </section>
  );
}