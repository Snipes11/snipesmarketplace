// frontend/components/CollectionCard.js
import Link from 'next/link';
import styles from '../styles/CollectionCard.module.css';

export default function CollectionCard({ collection }) {
  return (
    <div className={styles.card}>
      <Link href={`/collection/${collection.slug}`}>
        <a>
          <div className={styles.bannerWrap}>
            <img src={collection.bannerImage || '/placeholder-banner.jpg'} alt={collection.name} />
          </div>
          <div className={styles.info}>
            <div className={styles.left}>
              <img className={styles.logo} src={collection.logoImage || '/placeholder-logo.png'} alt="" />
              <div>
                <div className={styles.name}>{collection.name} {collection.verified && <span className={styles.verified}>✓</span>}</div>
                <div className={styles.creator}>By {collection.creator}</div>
              </div>
            </div>
            <div className={styles.metrics}>
              <div>Floor: <strong>{collection.stats?.floor ?? '-' } SOL</strong></div>
              <div>Items: {collection.stats?.items ?? '-'}</div>
              <div>Volume: {collection.stats?.volume ?? '-'}</div>
            </div>
          </div>
        </a>
      </Link>
    </div>
  );
}