import { Connection, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import { getKeypairFromEnvironment } from '../../lib/getKeypair';
import { MongoClient } from 'mongodb';

const MONGO_URI = process.env.MONGO_URI;
const DB_NAME = 'marketplace';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { receiver } = req.body;

  try {
    const connection = new Connection('https://mainnet.helius-rpc.com/?api-key=59e6dc1d-e303-4202-80fc-e8ef8682cad4', 'confirmed');
    const senderKeypair = getKeypairFromEnvironment();
    const receiverPubkey = new PublicKey(receiver);

    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: senderKeypair.publicKey,
        toPubkey: receiverPubkey,
        lamports: 1000,
      })
    );

    const signature = await connection.sendTransaction(transaction, [senderKeypair]);
    await connection.confirmTransaction(signature, 'processed');

    // ✅ Save metadata to MongoDB
    const client = new MongoClient(MONGO_URI);
    await client.connect();
    const db = client.db(DB_NAME);
    const collection = db.collection('nfts');

    await collection.insertOne({
      receiver: receiver,
      tx: signature,
      timestamp: new Date(),
    });

    client.close();

    res.status(200).json({ success: true, signature });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: error.message });
  }
}