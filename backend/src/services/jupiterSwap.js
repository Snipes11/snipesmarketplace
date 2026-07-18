const axios = require('axios');
const { Connection, Keypair, VersionedTransaction, PublicKey } = require('@solana/web3.js');
const bs58 = require('bs58');

const JUPITER_API = 'https://quote-api.jup.ag/v6';
const SOL_MINT = 'So11111111111111111111111111111111111111112';

/**
 * Get quote from Jupiter
 */
async function getJupiterQuote(inputMint, outputMint, amount, slippageBps = 100) {
  try {
    const response = await axios.get(`${JUPITER_API}/quote`, {
      params: {
        inputMint,
        outputMint,
        amount,
        slippageBps,
        onlyDirectRoutes: false,
        asLegacyTransaction: false
      }
    });

    return response.data;
  } catch (error) {
    console.error('Jupiter quote error:', error.message);
    throw error;
  }
}

/**
 * Execute swap on Jupiter
 */
async function executeJupiterSwap(wallet, quoteResponse, priorityFee = 0.0001) {
  try {
    // Get serialized transaction
    const swapResponse = await axios.post(`${JUPITER_API}/swap`, {
      quoteResponse,
      userPublicKey: wallet.publicKey.toString(),
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: Math.floor(priorityFee * 1e9)
    });

    const { swapTransaction } = swapResponse.data;

    // Deserialize transaction
    const swapTransactionBuf = Buffer.from(swapTransaction, 'base64');
    const transaction = VersionedTransaction.deserialize(swapTransactionBuf);

    // Sign transaction
    transaction.sign([wallet]);

    // Send transaction
    const connection = new Connection(process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com');
    
    // SIMULATE transaction first to check for errors
    const simulation = await connection.simulateTransaction(transaction);
    
    if (simulation.value.err) {
      console.error('Transaction simulation failed:', simulation.value.err);
      return {
        success: false,
        error: `Simulation failed: ${JSON.stringify(simulation.value.err)}`,
        simulationLogs: simulation.value.logs
      };
    }

    console.log('✅ Transaction simulation passed');

    const rawTransaction = transaction.serialize();
    const txid = await connection.sendRawTransaction(rawTransaction, {
      skipPreflight: true,
      maxRetries: 2
    });

    // Confirm transaction
    const confirmation = await connection.confirmTransaction(txid, 'confirmed');

    return {
      success: true,
      signature: txid,
      confirmation
    };
  } catch (error) {
    console.error('Jupiter swap execution error:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Buy token with SOL
 */
async function buyToken(privateKey, tokenMint, solAmount, slippage = 1, priorityFee = 0.0001) {
  try {
    // Create keypair from private key
    const wallet = Keypair.fromSecretKey(bs58.decode(privateKey));
    
    // Convert SOL to lamports
    const amount = Math.floor(solAmount * 1e9);

    // Get quote
    const quote = await getJupiterQuote(SOL_MINT, tokenMint, amount, slippage * 100);

    if (!quote) {
      throw new Error('Failed to get quote from Jupiter');
    }

    console.log(`💰 Buying ${quote.outAmount / 1e9} tokens for ${solAmount} SOL`);
    console.log(`📊 Price impact: ${quote.priceImpactPct}%`);

    // Execute swap
    const result = await executeJupiterSwap(wallet, quote, priorityFee);

    return {
      ...result,
      inputAmount: solAmount,
      outputAmount: quote.outAmount,
      priceImpact: quote.priceImpactPct,
      quote
    };
  } catch (error) {
    console.error('Buy token error:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Sell token for SOL
 */
async function sellToken(privateKey, tokenMint, tokenAmount, slippage = 1, priorityFee = 0.0001) {
  try {
    // Create keypair from private key
    const wallet = Keypair.fromSecretKey(bs58.decode(privateKey));

    // Get quote
    const quote = await getJupiterQuote(tokenMint, SOL_MINT, tokenAmount, slippage * 100);

    if (!quote) {
      throw new Error('Failed to get quote from Jupiter');
    }

    console.log(`💵 Selling ${tokenAmount / 1e9} tokens for ${quote.outAmount / 1e9} SOL`);
    console.log(`📊 Price impact: ${quote.priceImpactPct}%`);

    // Execute swap
    const result = await executeJupiterSwap(wallet, quote, priorityFee);

    return {
      ...result,
      inputAmount: tokenAmount,
      outputAmount: quote.outAmount / 1e9,
      priceImpact: quote.priceImpactPct,
      quote
    };
  } catch (error) {
    console.error('Sell token error:', error.message);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Get token balance
 */
async function getTokenBalance(walletAddress, tokenMint) {
  try {
    const connection = new Connection(process.env.SOLANA_RPC || 'https://api.mainnet-beta.solana.com');
    const publicKey = new PublicKey(walletAddress);

    if (tokenMint === SOL_MINT) {
      const balance = await connection.getBalance(publicKey);
      return balance / 1e9;
    }

    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(publicKey, {
      mint: new PublicKey(tokenMint)
    });

    if (tokenAccounts.value.length === 0) {
      return 0;
    }

    const balance = tokenAccounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
    return balance;
  } catch (error) {
    console.error('Get token balance error:', error.message);
    return 0;
  }
}

module.exports = {
  getJupiterQuote,
  executeJupiterSwap,
  buyToken,
  sellToken,
  getTokenBalance,
  SOL_MINT
};
