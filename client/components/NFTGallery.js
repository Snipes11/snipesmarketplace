
// frontend/components/NFTGallery.js
"use client";
import { useEffect, useState } from "react";
import NFTCard from "./NFTCard";
import styles from "../styles/Home.module.css";

// Renders a featured NFT listings grid using real marketplace data
export default function NFTGallery({ query }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function run() {
      setLoading(true);
      try {
        // Use the real listings API instead of chain-specific dummy endpoints
        const params = new URLSearchParams();
        if (query) params.append('search', query);
        params.append('sortBy', 'newest');
        params.append('limit', '12');
        
        const url = `/api/listings${params.toString() ? `?${params.toString()}` : ''}`;
        const res = await fetch(url);
        const data = await res.json();
        if (!active) return;
        
        // Use real listings data from your database
        const listings = data.listings || [];
        const transformedData = listings.map((listing) => ({
          id: listing._id || listing.mintAddress,
          name: listing.name,
          image: listing.image,
          collection: listing.category || 'General',
          price: listing.price,
          description: listing.description,
          owner: listing.owner,
          verified: listing.verified,
          likes: listing.likes || 0,
          mintAddress: listing.mintAddress,
          createdAt: listing.createdAt
        }));
        
        setItems(transformedData);
      } catch (e) {
        console.error('Error fetching listings:', e);
        if (active) setItems([]);
      } finally {
        active && setLoading(false);
      }
    }
    run();
    return () => { active = false; };
  }, [query]); // Removed chain dependency since we're using real listings

  return (
    <section>
      <h2 className={styles.sectionTitle}>
        {query ? `Search Results for "${query}"` : "Featured Listings"}
      </h2>

      {loading && <div className={styles.loading}>Loading…</div>}

      <div style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", 
        gap: 20,
        margin: '20px 0'
      }}>
        {items.map((nft) => (
          <NFTCard 
            key={nft.id} 
            nft={nft}
          />
        ))}
      </div>
      
      {!loading && items.length === 0 && (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px', 
          color: 'var(--muted)' 
        }}>
          <p>No NFT listings found {query ? `for "${query}"` : 'at this time'}.</p>
        </div>
      )}
    </section>
  );
}