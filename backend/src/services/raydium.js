import axios from "axios";

export const fetchLpData = async (mint) => {
  const url = `https://api.raydium.io/v2/sdk/liquidity/mainnet.json`;

  const { data } = await axios.get(url);

  for (const pool of data.official) {
    if (pool.baseMint === mint || pool.quoteMint === mint) {
      return {
        poolAddress: pool.id,
        liquidity: pool.lpAmountUsd,
      };
    }
  }

  return null;
};
