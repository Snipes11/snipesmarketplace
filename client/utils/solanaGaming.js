// utils/solanaGaming.js
import { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Transaction } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, getAssociatedTokenAddress } from '@solana/spl-token';
import { Program, AnchorProvider, web3, BN } from '@coral-xyz/anchor';

// Replace with your actual program ID after deployment
const GAMING_PROGRAM_ID = new PublicKey('ReplaceWithYourProgramIdAfterDeploy');

export class SolanaGamingClient {
  constructor(connection, wallet, programId = GAMING_PROGRAM_ID) {
    this.connection = connection;
    this.wallet = wallet;
    this.programId = programId;
    this.provider = new AnchorProvider(connection, wallet, {});
    // You'll need to load the IDL after building the program
    // this.program = new Program(idl, programId, this.provider);
  }

  // Character Management
  async createCharacter(nftMint, characterId, name) {
    try {
      const characterKeypair = web3.Keypair.generate();
      const adminPublicKey = new PublicKey('YOUR_ADMIN_WALLET_ADDRESS');
      
      // Get token accounts
      const ownerTokenAccount = await getAssociatedTokenAddress(
        new PublicKey('YOUR_SNIPES_TOKEN_MINT'),
        this.wallet.publicKey
      );
      
      const adminTokenAccount = await getAssociatedTokenAddress(
        new PublicKey('YOUR_SNIPES_TOKEN_MINT'),
        adminPublicKey
      );

      const tx = await this.program.methods
        .createCharacter(characterId, name)
        .accounts({
          character: characterKeypair.publicKey,
          owner: this.wallet.publicKey,
          nftMint: new PublicKey(nftMint),
          admin: adminPublicKey,
          adminTokenAccount,
          ownerTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([characterKeypair])
        .rpc();

      return {
        success: true,
        signature: tx,
        characterAddress: characterKeypair.publicKey.toString(),
      };
    } catch (error) {
      console.error('Error creating character:', error);
      return { success: false, error: error.message };
    }
  }

  async getCharacter(characterAddress) {
    try {
      const character = await this.program.account.gameCharacter.fetch(
        new PublicKey(characterAddress)
      );
      return { success: true, character };
    } catch (error) {
      console.error('Error fetching character:', error);
      return { success: false, error: error.message };
    }
  }

  async regenerateEnergy(characterAddress) {
    try {
      const tx = await this.program.methods
        .regenerateEnergy()
        .accounts({
          character: new PublicKey(characterAddress),
          owner: this.wallet.publicKey,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error regenerating energy:', error);
      return { success: false, error: error.message };
    }
  }

  // Battle System
  async createBattle(challengerCharacterAddress, battleId, battleType = 1, opponentCharacterAddress = null) {
    try {
      const battleKeypair = web3.Keypair.generate();
      
      const accounts = {
        battle: battleKeypair.publicKey,
        challenger: this.wallet.publicKey,
        challengerCharacter: new PublicKey(challengerCharacterAddress),
        systemProgram: SystemProgram.programId,
      };

      if (battleType === 0 && opponentCharacterAddress) { // PvP
        accounts.opponent = new PublicKey(opponentCharacterAddress); // opponent's wallet
        accounts.opponentCharacter = new PublicKey(opponentCharacterAddress);
      }

      const tx = await this.program.methods
        .createBattle(battleId, battleType)
        .accounts(accounts)
        .signers([battleKeypair])
        .rpc();

      return {
        success: true,
        signature: tx,
        battleAddress: battleKeypair.publicKey.toString(),
      };
    } catch (error) {
      console.error('Error creating battle:', error);
      return { success: false, error: error.message };
    }
  }

  async executeBattle(battleAddress, challengerCharacterAddress) {
    try {
      const adminPublicKey = new PublicKey('YOUR_ADMIN_WALLET_ADDRESS');
      
      const adminTokenAccount = await getAssociatedTokenAddress(
        new PublicKey('YOUR_SNIPES_TOKEN_MINT'),
        adminPublicKey
      );
      
      const challengerTokenAccount = await getAssociatedTokenAddress(
        new PublicKey('YOUR_SNIPES_TOKEN_MINT'),
        this.wallet.publicKey
      );

      const tx = await this.program.methods
        .executeBattle()
        .accounts({
          battle: new PublicKey(battleAddress),
          challengerCharacter: new PublicKey(challengerCharacterAddress),
          admin: adminPublicKey,
          adminTokenAccount,
          challengerTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error executing battle:', error);
      return { success: false, error: error.message };
    }
  }

  async getBattle(battleAddress) {
    try {
      const battle = await this.program.account.battle.fetch(
        new PublicKey(battleAddress)
      );
      return { success: true, battle };
    } catch (error) {
      console.error('Error fetching battle:', error);
      return { success: false, error: error.message };
    }
  }

  // Treasure Hunt System
  async createTreasure(characterAddress, treasureData) {
    try {
      const treasureKeypair = web3.Keypair.generate();
      
      const tx = await this.program.methods
        .createTreasure(
          treasureData.treasureId,
          treasureData.zone,
          treasureData.coordinatesX,
          treasureData.coordinatesY,
          treasureData.difficulty,
          treasureData.contentHash,
          treasureData.clues
        )
        .accounts({
          treasure: treasureKeypair.publicKey,
          creator: this.wallet.publicKey,
          character: new PublicKey(characterAddress),
          systemProgram: SystemProgram.programId,
        })
        .signers([treasureKeypair])
        .rpc();

      return {
        success: true,
        signature: tx,
        treasureAddress: treasureKeypair.publicKey.toString(),
      };
    } catch (error) {
      console.error('Error creating treasure:', error);
      return { success: false, error: error.message };
    }
  }

  async discoverTreasure(treasureAddress, characterAddress, searchX, searchY) {
    try {
      const adminPublicKey = new PublicKey('YOUR_ADMIN_WALLET_ADDRESS');
      
      const adminTokenAccount = await getAssociatedTokenAddress(
        new PublicKey('YOUR_SNIPES_TOKEN_MINT'),
        adminPublicKey
      );
      
      const searcherTokenAccount = await getAssociatedTokenAddress(
        new PublicKey('YOUR_SNIPES_TOKEN_MINT'),
        this.wallet.publicKey
      );

      const tx = await this.program.methods
        .discoverTreasure(searchX, searchY)
        .accounts({
          treasure: new PublicKey(treasureAddress),
          searcher: this.wallet.publicKey,
          character: new PublicKey(characterAddress),
          admin: adminPublicKey,
          adminTokenAccount,
          searcherTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error discovering treasure:', error);
      return { success: false, error: error.message };
    }
  }

  async getTreasure(treasureAddress) {
    try {
      const treasure = await this.program.account.treasure.fetch(
        new PublicKey(treasureAddress)
      );
      return { success: true, treasure };
    } catch (error) {
      console.error('Error fetching treasure:', error);
      return { success: false, error: error.message };
    }
  }

  // Crafting System
  async createRecipe(recipeData) {
    try {
      const recipeKeypair = web3.Keypair.generate();
      
      const tx = await this.program.methods
        .createRecipe(
          recipeData.recipeId,
          recipeData.name,
          recipeData.category,
          recipeData.rarity,
          recipeData.levelRequired,
          recipeData.energyCost,
          recipeData.materialsRequired,
          recipeData.successRateBase,
          new BN(recipeData.tokensCost),
          recipeData.xpReward
        )
        .accounts({
          recipe: recipeKeypair.publicKey,
          creator: this.wallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([recipeKeypair])
        .rpc();

      return {
        success: true,
        signature: tx,
        recipeAddress: recipeKeypair.publicKey.toString(),
      };
    } catch (error) {
      console.error('Error creating recipe:', error);
      return { success: false, error: error.message };
    }
  }

  async craftItem(recipeAddress, characterAddress, itemId, name) {
    try {
      const itemKeypair = web3.Keypair.generate();
      
      const tx = await this.program.methods
        .craftItem(itemId, name)
        .accounts({
          item: itemKeypair.publicKey,
          recipe: new PublicKey(recipeAddress),
          crafter: this.wallet.publicKey,
          character: new PublicKey(characterAddress),
          systemProgram: SystemProgram.programId,
        })
        .signers([itemKeypair])
        .rpc();

      return {
        success: true,
        signature: tx,
        itemAddress: itemKeypair.publicKey.toString(),
      };
    } catch (error) {
      console.error('Error crafting item:', error);
      return { success: false, error: error.message };
    }
  }

  async upgradeItem(itemAddress, characterAddress) {
    try {
      const tx = await this.program.methods
        .upgradeItem()
        .accounts({
          item: new PublicKey(itemAddress),
          character: new PublicKey(characterAddress),
          upgrader: this.wallet.publicKey,
        })
        .rpc();

      return { success: true, signature: tx };
    } catch (error) {
      console.error('Error upgrading item:', error);
      return { success: false, error: error.message };
    }
  }

  async getItem(itemAddress) {
    try {
      const item = await this.program.account.gameItem.fetch(
        new PublicKey(itemAddress)
      );
      return { success: true, item };
    } catch (error) {
      console.error('Error fetching item:', error);
      return { success: false, error: error.message };
    }
  }

  async getRecipe(recipeAddress) {
    try {
      const recipe = await this.program.account.craftingRecipe.fetch(
        new PublicKey(recipeAddress)
      );
      return { success: true, recipe };
    } catch (error) {
      console.error('Error fetching recipe:', error);
      return { success: false, error: error.message };
    }
  }

  // Utility functions
  async getAllCharactersByOwner(ownerPublicKey) {
    try {
      const characters = await this.program.account.gameCharacter.all([
        {
          memcmp: {
            offset: 8, // Skip discriminator
            bytes: ownerPublicKey.toBase58(),
          },
        },
      ]);
      return { success: true, characters };
    } catch (error) {
      console.error('Error fetching characters:', error);
      return { success: false, error: error.message };
    }
  }

  async getAllTreasuresByZone(zone) {
    try {
      const treasures = await this.program.account.treasure.all();
      const zoneTreasures = treasures.filter(t => t.account.zone === zone);
      return { success: true, treasures: zoneTreasures };
    } catch (error) {
      console.error('Error fetching treasures:', error);
      return { success: false, error: error.message };
    }
  }

  async getAllItemsByOwner(ownerPublicKey) {
    try {
      const items = await this.program.account.gameItem.all([
        {
          memcmp: {
            offset: 8 + 64, // Skip discriminator and item_id
            bytes: ownerPublicKey.toBase58(),
          },
        },
      ]);
      return { success: true, items };
    } catch (error) {
      console.error('Error fetching items:', error);
      return { success: false, error: error.message };
    }
  }

  async getAllRecipes() {
    try {
      const recipes = await this.program.account.craftingRecipe.all();
      return { success: true, recipes };
    } catch (error) {
      console.error('Error fetching recipes:', error);
      return { success: false, error: error.message };
    }
  }
}

// Helper function to initialize the gaming client
export const initializeSolanaGamingClient = (connection, wallet) => {
  return new SolanaGamingClient(connection, wallet);
};

// Example usage constants
export const BATTLE_TYPES = {
  PVP: 0,
  PVE: 1,
};

export const ITEM_CATEGORIES = {
  WEAPON: 0,
  ARMOR: 1,
  ACCESSORY: 2,
  CONSUMABLE: 3,
  MATERIAL: 4,
};

export const RARITIES = {
  COMMON: 0,
  UNCOMMON: 1,
  RARE: 2,
  EPIC: 3,
  LEGENDARY: 4,
};

export const DIFFICULTIES = {
  EASY: 0,
  MEDIUM: 1,
  HARD: 2,
  EXPERT: 3,
};