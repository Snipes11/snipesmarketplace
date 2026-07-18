"use client";
import { useState, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import Layout from "../components/Layout";
import { useCart } from "../components/CartContext";
import { useSettings } from "../contexts/SettingsContext";
import { getTranslation } from "../utils/translations";
import styles from "../styles/Activity.module.css";

// const PROGRAM_ID = new PublicKey('bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge');

// Activity types
const ACTIVITY_TYPES = [
  { value: "all", label: "All Activity", icon: "" },
  { value: "inscriptions", label: "Inscriptions", icon: "" },
  { value: "listings", label: "Listings", icon: "" },
  { value: "sales", label: "Sales", icon: "" },
  { value: "transfers", label: "Transfers", icon: "" }
];

// Time filters
const TIME_FILTERS = [
  { value: "1h", label: "Last Hour" },
  { value: "24h", label: "Last 24 Hours" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "all", label: "All Time" }
];

export default function ActivityPage() {
  const { connected, publicKey } = useWallet();
  const { addToCart } = useCart();
  
  const [collapsed, setCollapsed] = useState(false);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState("all");
  const [selectedTime, setSelectedTime] = useState("24h");
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch activities from blockchain
  useEffect(() => {
    fetchActivities();
  }, [selectedType, selectedTime]);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/activity");
      const data = await res.json();
      console.log("Fetched activity data:", data);
      // Ensure activities is always an array
      setActivities(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching activities:", error);
      if (error.message && error.message.includes('429')) {
        alert('Rate limit reached. Please wait a moment before refreshing.');
      }
    } finally {
      setLoading(false);
    }
  };
// ...existing code...

  const isWithinTimeFilter = (timestamp, filter) => {
    const now = new Date();
    const diff = now - timestamp;
    
    switch (filter) {
      case '1h': return diff < 60 * 60 * 1000;
      case '24h': return diff < 24 * 60 * 60 * 1000;
      case '7d': return diff < 7 * 24 * 60 * 60 * 1000;
      case '30d': return diff < 30 * 24 * 60 * 60 * 1000;
      case 'all': return true;
      default: return true;
    }
  };

  // Filter activities based on type and search
  const filteredActivities = activities.filter(activity => {
    const typeMatch = selectedType === "all" || 
      activity.type === selectedType.slice(0, -1) || // Remove 's' from plural
      activity.type === selectedType;
    
    const searchMatch = !searchQuery || 
      activity.signature.toLowerCase().includes(searchQuery.toLowerCase()) ||
      activity.from?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      activity.to?.toLowerCase().includes(searchQuery.toLowerCase());
    
    return typeMatch && searchMatch;
  });

  // Format time ago
  const formatTimeAgo = (date) => {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  // Get activity icon and color
  const getActivityStyle = (type) => {
    const styles = {
      inscription: { icon: "INS", color: "#8b5cf6", bg: "rgba(139, 92, 246, 0.1)" },
      sale: { icon: "SALE", color: "#22c55e", bg: "rgba(34, 197, 94, 0.1)" },
      listing: { icon: "LIST", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
      unlisting: { icon: "X", color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)" },
      price_update: { icon: "$", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)" },
      transfer: { icon: "XFER", color: "#6b7280", bg: "rgba(107, 114, 128, 0.1)" }
    };
    return styles[type] || styles.transfer;
  };

  const formatActivityType = (type) => {
    const typeMap = {
      inscription: 'Inscription Created',
      sale: 'Sale',
      listing: 'Listed',
      unlisting: 'Unlisted',
      price_update: 'Price Updated',
      transfer: 'Transfer'
    };
    return typeMap[type] || type;
  };

  return (
    <Layout>
      <div className={styles.content}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.headerContent}>
              <h1>Activity</h1>
              <p>Track all marketplace activities in real-time</p>
            </div>
            <div className={styles.headerStats}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{filteredActivities.length}</span>
                <span className={styles.statLabel}>Activities</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>
                  {activities.filter(a => a.type === 'sale').length}
                </span>
                <span className={styles.statLabel}>Sales</span>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className={styles.filtersSection}>
            <div className={styles.filterGroup}>
              <label>Activity Type</label>
              <div className={styles.filterButtons}>
                {ACTIVITY_TYPES.map(type => (
                  <button
                    key={type.value}
                    onClick={() => setSelectedType(type.value)}
                    className={`${styles.filterButton} ${selectedType === type.value ? styles.active : ''}`}
                  >
                    <span className={styles.filterIcon}>{type.icon}</span>
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.filterGroup}>
              <label>Time Range</label>
              <select
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className={styles.timeSelect}
              >
                {TIME_FILTERS.map(time => (
                  <option key={time.value} value={time.value}>
                    {time.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Activity List */}
          <div className={styles.activityContainer}>
            {loading ? (
              <div className={styles.loading}>
                <div className={styles.spinner}></div>
                <p>Loading activities...</p>
              </div>
            ) : filteredActivities.length === 0 ? (
              <div className={styles.empty}>
                <div className={styles.emptyIcon}>STATS</div>
                <h3>No Activities Found</h3>
                <p>No activities match your current filters.</p>
              </div>
            ) : (
              <div className={styles.activityList}>
                {filteredActivities.map(activity => {
                  const activityStyle = getActivityStyle(activity.type);
                  return (
                    <div key={activity.id} className={styles.activityItem}>
                      <div className={styles.activityIcon} style={{ 
                        backgroundColor: activityStyle.bg,
                        color: activityStyle.color 
                      }}>
                        {activityStyle.icon}
                      </div>
                      
                      <div className={styles.activityNft}>
                        <div className={styles.nftInfo}>
                          <h4>{formatActivityType(activity.type)}</h4>
                          <p>Marketplace Program</p>
                        </div>
                      </div>

                      <div className={styles.activityDetails}>
                        <div className={styles.activityType}>
                          {formatActivityType(activity.type)}
                        </div>
                        
                        <div className={styles.activityAddresses}>
                          {activity.from && (
                            <span className={styles.address}>
                              From: {activity.from}
                            </span>
                          )}
                          {activity.to && (
                            <span className={styles.address}>
                              To: {activity.to}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className={styles.activityMeta}>
                        <div className={styles.timestamp}>
                          {formatTimeAgo(activity.timestamp)}
                        </div>
                        <a 
                          href={`https://explorer.solana.com/tx/${activity.signature}?cluster=devnet`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.txLink}
                        >
                          View TX
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
      </div>
    </Layout>
  );
}
