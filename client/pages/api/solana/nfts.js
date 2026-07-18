// /pages/api/solana/nfts.js
export default async function handler(req, res) {
  try {
    const { q } = req.query;
    const HELIUS = process.env.HELIUS_API_KEY;

    if (HELIUS) {
      // Helius NFT search (collections / assets) – real endpoint
      const url = `https://mainnet.helius-rpc.com/?api-key=${HELIUS}`;
      const body = {
        jsonrpc: "2.0",
        id: "searchAssets",
        method: "searchAssets",
        params: {
          // text query if provided
          ...(q ? { query: q } : {}),
          // only NFTs
          tokenType: "nonFungible",
          limit: 24,
        },
      };
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      const items = (j?.result || []).map((a) => ({
        id: a.id,
        name: a.name,
        image: a.content?.files?.[0]?.uri || a.content?.links?.image || a.content?.json_uri,
        collection: a.collection?.name || a.collection?.id,
        mint: a.id,
      }));
      return res.status(200).json(items);
    }

    // Fallback (very light): return empty array if no Helius key
    return res.status(200).json([]);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "SOL fetch failed" });
  }
}