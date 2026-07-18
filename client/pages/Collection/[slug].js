// frontend/pages/collection/[slug].js
import axios from 'axios';
import CollectionCard from '../../components/CollectionCard';
import styles from '../../styles/CollectionPage.module.css';
import dynamic from 'next/dynamic';
const WalletConnect = dynamic(() => import('../../components/WalletConnect'), { ssr:false });

export default function CollectionPage({ collection }) {
  if (!collection) return <div style={{padding:40}}>Collection not found</div>;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.left}>
          <img src={collection.bannerImage || '/placeholder-banner.jpg'} className={styles.banner} alt="" />
          <div className={styles.meta}>
            <img src={collection.logoImage || '/placeholder-logo.png'} className={styles.logo} alt="" />
            <div>
              <h1>{collection.name} {collection.verified && <span className={styles.verified}>✓</span>}</h1>
              <div className={styles.creator}>By {collection.creator}</div>
            </div>
          </div>
        </div>
        <div className={styles.right}>
          <WalletConnect />
        </div>
      </header>

      <div className={styles.stats}>
        <div>FLOOR PRICE <div className={styles.value}>{collection.stats.floor ?? '-' } SOL</div></div>
        <div>ITEMS <div className={styles.value}>{collection.stats.items ?? '-'}</div></div>
        <div>TOTAL VOLUME <div className={styles.value}>{collection.stats.volume ?? '-'}</div></div>
      </div>

      <div className={styles.tabs}>
        <button className={styles.active}>Items</button>
        <button>Offers</button>
        <button>Holders</button>
        <button>Traits</button>
        <button>Activity</button>
      </div>

      <section className={styles.itemsGrid}>
        {collection.items && collection.items.length ? (
          collection.items.map(item => (
            <div key={item.mintAddress} className={styles.itemCard}>
              <img src={item.image || '/placeholder-card.png'} alt={item.name}/>
              <div className={styles.itemInfo}>
                <div>{item.name}</div>
                <div className={styles.price}>{item.price ? item.price + ' SOL' : '—'}</div>
              </div>
            </div>
          ))
        ) : <div>No items in this collection yet</div>}
      </section>
    </div>
  );
}

export async function getServerSideProps(ctx){
  const slug = ctx.params.slug;
  const backend = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
  try {
    const res = await axios.get(`${backend}/api/collections/${slug}`);
    if (!res.data.success) return { props: { collection: null } };
    return { props: { collection: res.data.collection } };
  } catch (e) {
    console.error(e);
    return { props: { collection: null } };
  }
}