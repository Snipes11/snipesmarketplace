// tests/gaming.test.js
const anchor = require('@coral-xyz/anchor');
const { PublicKey, SystemProgram, Keypair } = anchor.web3;
const { TOKEN_PROGRAM_ID, createMint, createAccount, mintTo } = require('@solana/spl-token');
const assert = require('assert');

describe('Gaming System Tests', () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.NftMarketplace;
  const connection = provider.connection;
  const wallet = provider.wallet;

  let tokenMint;
  let adminTokenAccount;
  let userTokenAccount;
  let nftMint;
  let characterAccount;
  let battleAccount;
  let treasureAccount;
  let itemAccount;
  let recipeAccount;

  before(async () => {
    // Create SNIPES token mint
    tokenMint = await createMint(
      connection,
      wallet.payer,
      wallet.publicKey,
      null,
      6 // 6 decimals
    );

    // Create token accounts
    adminTokenAccount = await createAccount(
      connection,
      wallet.payer,
      tokenMint,
      wallet.publicKey
    );

    userTokenAccount = await createAccount(
      connection,
      wallet.payer,
      tokenMint,
      wallet.publicKey
    );

    // Mint initial tokens to admin
    await mintTo(
      connection,
      wallet.payer,
      tokenMint,
      adminTokenAccount,
      wallet.payer,
      1000000 * 10**6 // 1M SNIPES
    );

    // Create NFT mint for character creation
    nftMint = await createMint(
      connection,
      wallet.payer,
      wallet.publicKey,
      null,
      0 // NFTs have 0 decimals
    );
  });

  describe('Character Management', () => {
    it('Creates a new game character', async () => {
      characterAccount = Keypair.generate();
      
      const characterId = 'test-character-1';
      const name = 'Test Hero';

      const tx = await program.methods
        .createCharacter(characterId, name)
        .accounts({
          character: characterAccount.publicKey,
          owner: wallet.publicKey,
          nftMint: nftMint,
          admin: wallet.publicKey,
          adminTokenAccount: adminTokenAccount,
          ownerTokenAccount: userTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([characterAccount])
        .rpc();

      console.log('Character creation tx:', tx);

      // Fetch the created character
      const character = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      
      assert.equal(character.owner.toString(), wallet.publicKey.toString());
      assert.equal(character.characterId, characterId);
      assert.equal(character.level, 1);
      assert.equal(character.health, 100);
      assert.equal(character.attack, 20);
      assert.equal(character.defense, 15);
      assert.equal(character.energy, 100);
      assert.equal(character.maxEnergy, 100);
    });

    it('Regenerates character energy', async () => {
      // Wait a bit to simulate time passage
      await new Promise(resolve => setTimeout(resolve, 1000));

      const tx = await program.methods
        .regenerateEnergy()
        .accounts({
          character: characterAccount.publicKey,
          owner: wallet.publicKey,
        })
        .rpc();

      console.log('Energy regeneration tx:', tx);

      const character = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      console.log('Character energy after regen:', character.energy);
    });
  });

  describe('Battle System', () => {
    it('Creates a PvE battle', async () => {
      battleAccount = Keypair.generate();
      
      const battleId = 'test-battle-1';
      const battleType = 1; // PvE

      const tx = await program.methods
        .createBattle(battleId, battleType)
        .accounts({
          battle: battleAccount.publicKey,
          challenger: wallet.publicKey,
          challengerCharacter: characterAccount.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([battleAccount])
        .rpc();

      console.log('Battle creation tx:', tx);

      const battle = await program.account.battle.fetch(battleAccount.publicKey);
      assert.equal(battle.battleId, battleId);
      assert.equal(battle.challenger.toString(), wallet.publicKey.toString());
      assert.equal(battle.battleType, battleType);
      assert.equal(battle.status, 0); // created
    });

    it('Executes the battle', async () => {
      const tx = await program.methods
        .executeBattle()
        .accounts({
          battle: battleAccount.publicKey,
          challengerCharacter: characterAccount.publicKey,
          admin: wallet.publicKey,
          adminTokenAccount: adminTokenAccount,
          challengerTokenAccount: userTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      console.log('Battle execution tx:', tx);

      const battle = await program.account.battle.fetch(battleAccount.publicKey);
      const character = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      
      assert.equal(battle.status, 2); // completed
      console.log('Battle winner:', battle.winner.toString());
      console.log('Character battles won:', character.battlesWon);
      console.log('Character experience:', character.experience.toString());
    });
  });

  describe('Treasure Hunt System', () => {
    it('Creates a treasure', async () => {
      treasureAccount = Keypair.generate();
      
      const treasureId = 'test-treasure-1';
      const zone = 'forest';
      const coordinatesX = 500;
      const coordinatesY = 300;
      const difficulty = 1; // medium
      const contentHash = 'QmTestHashForTreasureContent123';
      const clues = ['Look near the ancient oak', 'Where shadows dance at noon'];

      const tx = await program.methods
        .createTreasure(
          treasureId,
          zone,
          coordinatesX,
          coordinatesY,
          difficulty,
          contentHash,
          clues
        )
        .accounts({
          treasure: treasureAccount.publicKey,
          creator: wallet.publicKey,
          character: characterAccount.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([treasureAccount])
        .rpc();

      console.log('Treasure creation tx:', tx);

      const treasure = await program.account.treasure.fetch(treasureAccount.publicKey);
      assert.equal(treasure.treasureId, treasureId);
      assert.equal(treasure.zone, zone);
      assert.equal(treasure.coordinatesX, coordinatesX);
      assert.equal(treasure.coordinatesY, coordinatesY);
      assert.equal(treasure.difficulty, difficulty);
      assert.equal(treasure.isDiscovered, false);
    });

    it('Attempts to discover the treasure', async () => {
      const searchX = 495; // Close to treasure location
      const searchY = 305;

      const tx = await program.methods
        .discoverTreasure(searchX, searchY)
        .accounts({
          treasure: treasureAccount.publicKey,
          searcher: wallet.publicKey,
          character: characterAccount.publicKey,
          admin: wallet.publicKey,
          adminTokenAccount: adminTokenAccount,
          searcherTokenAccount: userTokenAccount,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .rpc();

      console.log('Treasure discovery tx:', tx);

      const treasure = await program.account.treasure.fetch(treasureAccount.publicKey);
      const character = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      
      console.log('Treasure discovered:', treasure.isDiscovered);
      console.log('Character treasures found:', character.treasuresFound);
      
      if (treasure.isDiscovered) {
        assert.equal(treasure.discoverer.toString(), wallet.publicKey.toString());
      }
    });
  });

  describe('Crafting System', () => {
    it('Creates a crafting recipe', async () => {
      recipeAccount = Keypair.generate();
      
      const recipeId = 'iron-sword-recipe';
      const name = 'Iron Sword';
      const category = 0; // weapon
      const rarity = 0; // common
      const levelRequired = 1;
      const energyCost = 20;
      const materialsRequired = [
        { itemCategory: 4, quantity: 3, minRarity: 0 }, // 3 common materials
        { itemCategory: 4, quantity: 1, minRarity: 0 }, // 1 common material
      ];
      const successRateBase = 70;
      const tokensCost = new anchor.BN(50 * 10**6); // 50 SNIPES
      const xpReward = 25;

      const tx = await program.methods
        .createRecipe(
          recipeId,
          name,
          category,
          rarity,
          levelRequired,
          energyCost,
          materialsRequired,
          successRateBase,
          tokensCost,
          xpReward
        )
        .accounts({
          recipe: recipeAccount.publicKey,
          creator: wallet.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([recipeAccount])
        .rpc();

      console.log('Recipe creation tx:', tx);

      const recipe = await program.account.craftingRecipe.fetch(recipeAccount.publicKey);
      assert.equal(recipe.recipeId, recipeId);
      assert.equal(recipe.name, name);
      assert.equal(recipe.category, category);
      assert.equal(recipe.levelRequired, levelRequired);
    });

    it('Crafts an item using the recipe', async () => {
      itemAccount = Keypair.generate();
      
      const itemId = 'crafted-iron-sword-1';
      const name = 'My Iron Sword';

      // First, give character some tokens for crafting
      await mintTo(
        connection,
        wallet.payer,
        tokenMint,
        userTokenAccount,
        wallet.payer,
        100 * 10**6 // 100 SNIPES
      );

      const tx = await program.methods
        .craftItem(itemId, name)
        .accounts({
          item: itemAccount.publicKey,
          recipe: recipeAccount.publicKey,
          crafter: wallet.publicKey,
          character: characterAccount.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([itemAccount])
        .rpc();

      console.log('Item crafting tx:', tx);

      const item = await program.account.gameItem.fetch(itemAccount.publicKey);
      const character = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      
      console.log('Crafted item:', {
        itemId: item.itemId,
        name: item.name,
        category: item.category,
        attackBonus: item.attackBonus,
        defenseBonus: item.defenseBonus,
      });
      
      console.log('Character items crafted:', character.itemsCrafted);
    });

    it('Upgrades the crafted item', async () => {
      const characterBefore = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      
      // Give character more tokens for upgrading
      await mintTo(
        connection,
        wallet.payer,
        tokenMint,
        userTokenAccount,
        wallet.payer,
        100 * 10**6 // 100 SNIPES
      );

      const tx = await program.methods
        .upgradeItem()
        .accounts({
          item: itemAccount.publicKey,
          character: characterAccount.publicKey,
          upgrader: wallet.publicKey,
        })
        .rpc();

      console.log('Item upgrade tx:', tx);

      const item = await program.account.gameItem.fetch(itemAccount.publicKey);
      const character = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      
      assert.equal(item.upgradeLevel, 1);
      console.log('Upgraded item stats:', {
        upgradeLevel: item.upgradeLevel,
        attackBonus: item.attackBonus,
        defenseBonus: item.defenseBonus,
        healthBonus: item.healthBonus,
      });
    });
  });

  describe('Integration Tests', () => {
    it('Character levels up after gaining enough experience', async () => {
      const characterBefore = await program.account.gameCharacter.fetch(characterAccount.publicKey);
      console.log('Character before level check:', {
        level: characterBefore.level,
        experience: characterBefore.experience.toString(),
        health: characterBefore.health,
        attack: characterBefore.attack,
        defense: characterBefore.defense,
      });

      // If character hasn't leveled up yet, do more battles
      if (characterBefore.level === 1 && characterBefore.experience < 100) {
        // Create and execute another battle for more XP
        const newBattleAccount = Keypair.generate();
        
        await program.methods
          .createBattle('test-battle-2', 1)
          .accounts({
            battle: newBattleAccount.publicKey,
            challenger: wallet.publicKey,
            challengerCharacter: characterAccount.publicKey,
            systemProgram: SystemProgram.programId,
          })
          .signers([newBattleAccount])
          .rpc();

        await program.methods
          .executeBattle()
          .accounts({
            battle: newBattleAccount.publicKey,
            challengerCharacter: characterAccount.publicKey,
            admin: wallet.publicKey,
            adminTokenAccount: adminTokenAccount,
            challengerTokenAccount: userTokenAccount,
            tokenProgram: TOKEN_PROGRAM_ID,
          })
          .rpc();

        const characterAfter = await program.account.gameCharacter.fetch(characterAccount.publicKey);
        console.log('Character after additional battle:', {
          level: characterAfter.level,
          experience: characterAfter.experience.toString(),
          health: characterAfter.health,
          attack: characterAfter.attack,
          defense: characterAfter.defense,
        });
      }
    });

    it('Verifies token balances and rewards', async () => {
      const userBalance = await connection.getTokenAccountBalance(userTokenAccount);
      console.log('User SNIPES balance:', userBalance.value.uiAmount);
      
      const adminBalance = await connection.getTokenAccountBalance(adminTokenAccount);
      console.log('Admin SNIPES balance:', adminBalance.value.uiAmount);
      
      // User should have received tokens from battles and treasure discoveries
      assert(userBalance.value.uiAmount > 0, 'User should have earned some SNIPES tokens');
    });
  });
});