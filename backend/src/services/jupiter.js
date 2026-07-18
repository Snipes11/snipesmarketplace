import { Connection, Keypair } from "@solana/web3.js";
import { Jupiter } from "@jup-ag/api";
import bs58 from "bs58";

const connection = new Connection("https://api.devnet.solana.com");

export const buyToken = async (mint, amountSol) => {
  const wallet = Keypair.fromSecretKey(bs58.decode(process.env.PRIVATE_KEY));
  const jup = await Jupiter.load({ connection, user: wallet });

  const route = await jup.computeRoutes({
    inputMint: jup.tokens.SOL.mint,
    outputMint: mint,
    amount: amountSol * 1e9,
    slippage: 1,
  });

  const swap = await jup.exchange({ routeInfo: route.routesInfos[0] });
  return swap?.txid;
};

export const sellToken = async (mint, amount) => {
  const wallet = Keypair.fromSecretKey(bs58.decode(process.env.PRIVATE_KEY));
  const jup = await Jupiter.load({ connection, user: wallet });

  const route = await jup.computeRoutes({
    inputMint: mint,
    outputMint: jup.tokens.SOL.mint,
    amount: amount * 1e6,
    slippage: 1,
  });

  const swap = await jup.exchange({ routeInfo: route.routesInfos[0] });
  return swap?.txid;
};
