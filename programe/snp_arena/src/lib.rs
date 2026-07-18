// programs/snp_arena/src/lib.rs
use anchor_lang::prelude::*;
use anchor_spl::token::{self, TokenAccount, Token, Transfer, Mint};

declare_id!("9AUyfkXkGE6GjBvJnDLT1b9Kz5qF6R8Reia92MKf4Ppy");

// Constants - moved outside program module to be accessible in constraints
const DECIMALS: u64 = 1_000_000;
const ENTRY_FEE: u64 = 10 * DECIMALS;      // 10 SNP
const MIN_STAKE: u64 = 75 * DECIMALS;     // 75 SNP
const BASE_EXP: u64 = 50;                 // base EXP magnitude (tunable)
const EXP_PER_LEVEL: u64 = 1000;          // EXP required per level
const MAX_INVENTORY_ITEMS: usize = 50;    // Max items per player

// Admin wallet for development fees and store
const ADMIN_WALLET: &str = "FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH";

#[program]
pub mod snp_arena {
    use super::*;

    /// Create a new battle with stake amount and optional NFT.
    /// NFT validation happens on frontend before calling this function.
    pub fn create_battle(ctx: Context<CreateBattle>, stake_amount: u64, nft_mint: Option<Pubkey>) -> Result<()> {
        require!(stake_amount >= MIN_STAKE, ArenaError::StakeTooLow);

        let battle = &mut ctx.accounts.battle_state;
        battle.player1 = ctx.accounts.player1.key();
        battle.player2 = Pubkey::default();
        battle.player1_nft = nft_mint.unwrap_or_default();
        battle.player2_nft = Pubkey::default();
        battle.player1_stake = stake_amount;
        battle.player2_stake = 0; // Will be set when player2 joins
        battle.entry_fee = ENTRY_FEE;
        battle.status = BattleStatus::Waiting;
        battle.bump = ctx.bumps.vault_authority;

        // 1. Transfer entry fee to admin wallet for development
        let cpi_accounts_admin = Transfer {
            from: ctx.accounts.player1_token.to_account_info(),
            to: ctx.accounts.admin_token.to_account_info(),
            authority: ctx.accounts.player1.to_account_info(),
        };
        let cpi_ctx_admin = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts_admin);
        token::transfer(cpi_ctx_admin, ENTRY_FEE)?;

        // 2. Transfer stake amount to vault (only stakes go to winner)
        let cpi_accounts_vault = Transfer {
            from: ctx.accounts.player1_token.to_account_info(),
            to: ctx.accounts.vault_token.to_account_info(),
            authority: ctx.accounts.player1.to_account_info(),
        };
        let cpi_ctx_vault = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts_vault);
        token::transfer(cpi_ctx_vault, stake_amount)?;

        Ok(())
    }

    /// Join a battle: player2 deposits entry_fee to admin and stake to vault (must be >= player1 stake)
    /// NFT validation happens on frontend before calling this function.
    pub fn join_battle(ctx: Context<JoinBattle>, stake_amount: u64, nft_mint: Option<Pubkey>) -> Result<()> {
        let battle = &mut ctx.accounts.battle_state;
        require!(battle.status == BattleStatus::Waiting, ArenaError::BattleNotOpen);
        require!(stake_amount >= battle.player1_stake, ArenaError::StakeTooLow);

        battle.player2 = ctx.accounts.player2.key();
        battle.player2_nft = nft_mint.unwrap_or_default();
        battle.player2_stake = stake_amount;
        battle.status = BattleStatus::Ongoing;

        // 1. Transfer entry fee to admin wallet for development
        let cpi_accounts_admin = Transfer {
            from: ctx.accounts.player2_token.to_account_info(),
            to: ctx.accounts.admin_token.to_account_info(),
            authority: ctx.accounts.player2.to_account_info(),
        };
        let cpi_ctx_admin = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts_admin);
        token::transfer(cpi_ctx_admin, ENTRY_FEE)?;

        // 2. Transfer stake amount to vault (only stakes go to winner)
        let cpi_accounts_vault = Transfer {
            from: ctx.accounts.player2_token.to_account_info(),
            to: ctx.accounts.vault_token.to_account_info(),
            authority: ctx.accounts.player2.to_account_info(),
        };
        let cpi_ctx_vault = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts_vault);
        token::transfer(cpi_ctx_vault, stake_amount)?;

        Ok(())
    }

    /// End battle: transfer prize to winner, award EXP, update PlayerStats.
    /// - Winner must be either player1 or player2.
    /// - Caller must pass both players' PlayerStats accounts.
    pub fn end_battle(ctx: Context<EndBattle>, winner: Pubkey) -> Result<()> {
        let battle = &mut ctx.accounts.battle_state;
        require!(battle.status == BattleStatus::Ongoing, ArenaError::BattleNotInProgress);
        require!(winner == battle.player1 || winner == battle.player2, ArenaError::InvalidWinner);

        // Compute total prize (player1_stake + player2_stake - entry fees already went to admin)
        let total_prize = battle.player1_stake.checked_add(battle.player2_stake).ok_or(ArenaError::MathOverflow)?;

        // Transfer total prize from vault to winner's token account using PDA signer
        let vault_seeds = &[b"vault", battle.to_account_info().key.as_ref(), &[battle.bump]];
        let signer = &[&vault_seeds[..]];
        let cpi_accounts = Transfer {
            from: ctx.accounts.vault_token.to_account_info(),
            to: ctx.accounts.winner_token.to_account_info(),
            authority: ctx.accounts.vault_authority.to_account_info(),
        };
        let cpi_ctx = CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(), cpi_accounts, signer);
        token::transfer(cpi_ctx, total_prize)?;

        // Update battle state
        battle.winner = winner;
        battle.status = BattleStatus::Ended;

        // Award EXP & update PlayerStats
        // Determine which PlayerStats corresponds to player1/player2
        let player1_stats = &mut ctx.accounts.player1_stats;
        let player2_stats = &mut ctx.accounts.player2_stats;

        // calculate EXP gains based on individual stakes (integer math)
        // winner_exp = BASE_EXP + own_stake / 10
        // loser_exp  = BASE_EXP / 3 + own_stake / 20

        if winner == player1_stats.owner {
            // player1 wins
            let winner_exp = BASE_EXP.checked_add(battle.player1_stake / 10).ok_or(ArenaError::MathOverflow)?;
            let loser_exp = (BASE_EXP / 3).checked_add(battle.player2_stake / 20).ok_or(ArenaError::MathOverflow)?;

            player1_stats.exp = player1_stats.exp.checked_add(winner_exp).ok_or(ArenaError::MathOverflow)?;
            player1_stats.wins = player1_stats.wins.checked_add(1).ok_or(ArenaError::MathOverflow)?;
            player1_stats.win_streak = player1_stats.win_streak.saturating_add(1);

            player2_stats.exp = player2_stats.exp.checked_add(loser_exp).ok_or(ArenaError::MathOverflow)?;
            player2_stats.losses = player2_stats.losses.checked_add(1).ok_or(ArenaError::MathOverflow)?;
            player2_stats.win_streak = 0;
        } else {
            // player2 wins
            let winner_exp = BASE_EXP.checked_add(battle.player2_stake / 10).ok_or(ArenaError::MathOverflow)?;
            let loser_exp = (BASE_EXP / 3).checked_add(battle.player1_stake / 20).ok_or(ArenaError::MathOverflow)?;

            player2_stats.exp = player2_stats.exp.checked_add(winner_exp).ok_or(ArenaError::MathOverflow)?;
            player2_stats.wins = player2_stats.wins.checked_add(1).ok_or(ArenaError::MathOverflow)?;
            player2_stats.win_streak = player2_stats.win_streak.saturating_add(1);

            player1_stats.exp = player1_stats.exp.checked_add(loser_exp).ok_or(ArenaError::MathOverflow)?;
            player1_stats.losses = player1_stats.losses.checked_add(1).ok_or(ArenaError::MathOverflow)?;
            player1_stats.win_streak = 0;
        }

        // Recompute levels (integer division)
        player1_stats.level = (player1_stats.exp / EXP_PER_LEVEL) as u32;
        player2_stats.level = (player2_stats.exp / EXP_PER_LEVEL) as u32;

        // Note: Leaderboard update removed to reduce stack usage
        // Can be implemented as a separate instruction if needed

        Ok(())
    }

    /// Register a player: create and initialize their PlayerStats account.
    pub fn register_player(ctx: Context<RegisterPlayer>) -> Result<()> {
        let stats = &mut ctx.accounts.player_stats;
        stats.owner = ctx.accounts.owner.key();
        stats.exp = 0;
        stats.level = 0;
        stats.wins = 0;
        stats.losses = 0;
        stats.win_streak = 0;
        stats.current_strategy = BattleStrategy::Balanced;
        Ok(())
    }

    /// Purchase store item: transfer SNP to store, add item to inventory
    pub fn purchase_item(ctx: Context<PurchaseItem>, item_id: u8, price: u64) -> Result<()> {
        let inventory = &mut ctx.accounts.player_inventory;
        
        // Check if inventory is full
        require!(inventory.items.len() < MAX_INVENTORY_ITEMS, ArenaError::InventoryFull);
        
        // Transfer SNP from player to store (admin wallet)
        let cpi_accounts = Transfer {
            from: ctx.accounts.player_token.to_account_info(),
            to: ctx.accounts.store_token.to_account_info(),
            authority: ctx.accounts.owner.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
        token::transfer(cpi_ctx, price)?;

        // Add item to inventory
        inventory.items.push(InventoryItem {
            item_id,
            item_type: get_item_type(item_id),
            equipped: false,
            purchase_timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Equip items to loadout
    pub fn equip_items(
        ctx: Context<EquipItems>,
        weapon_id: Option<u8>,
        armor_id: Option<u8>,
        boost_id: Option<u8>
    ) -> Result<()> {
        let loadout = &mut ctx.accounts.player_loadout;
        let inventory = &mut ctx.accounts.player_inventory;

        // Verify ownership of items and mark as equipped
        if let Some(id) = weapon_id {
            require!(
                inventory.items.iter().any(|item| item.item_id == id && item.item_type == ItemType::Weapon),
                ArenaError::ItemNotOwned
            );
            // Unequip previous weapon
            if let Some(prev_id) = loadout.weapon_id {
                if let Some(item) = inventory.items.iter_mut().find(|i| i.item_id == prev_id) {
                    item.equipped = false;
                }
            }
            // Equip new weapon
            if let Some(item) = inventory.items.iter_mut().find(|i| i.item_id == id) {
                item.equipped = true;
            }
            loadout.weapon_id = Some(id);
        }

        if let Some(id) = armor_id {
            require!(
                inventory.items.iter().any(|item| item.item_id == id && item.item_type == ItemType::Armor),
                ArenaError::ItemNotOwned
            );
            if let Some(prev_id) = loadout.armor_id {
                if let Some(item) = inventory.items.iter_mut().find(|i| i.item_id == prev_id) {
                    item.equipped = false;
                }
            }
            if let Some(item) = inventory.items.iter_mut().find(|i| i.item_id == id) {
                item.equipped = true;
            }
            loadout.armor_id = Some(id);
        }

        if let Some(id) = boost_id {
            require!(
                inventory.items.iter().any(|item| item.item_id == id && item.item_type == ItemType::Boost),
                ArenaError::ItemNotOwned
            );
            if let Some(prev_id) = loadout.boost_id {
                if let Some(item) = inventory.items.iter_mut().find(|i| i.item_id == prev_id) {
                    item.equipped = false;
                }
            }
            if let Some(item) = inventory.items.iter_mut().find(|i| i.item_id == id) {
                item.equipped = true;
            }
            loadout.boost_id = Some(id);
        }

        Ok(())
    }

    /// Set battle strategy
    pub fn set_strategy(ctx: Context<SetStrategy>, strategy: BattleStrategy) -> Result<()> {
        let stats = &mut ctx.accounts.player_stats;
        stats.current_strategy = strategy;
        Ok(())
    }

    /// Initialize player inventory (must be done once after registration)
    pub fn init_inventory(ctx: Context<InitInventory>) -> Result<()> {
        let inventory = &mut ctx.accounts.player_inventory;
        inventory.owner = ctx.accounts.owner.key();
        inventory.items = Vec::new();
        Ok(())
    }

    /// Initialize player loadout (must be done once after registration)
    pub fn init_loadout(ctx: Context<InitLoadout>) -> Result<()> {
        let loadout = &mut ctx.accounts.player_loadout;
        loadout.owner = ctx.accounts.owner.key();
        loadout.weapon_id = None;
        loadout.armor_id = None;
        loadout.boost_id = None;
        Ok(())
    }

    /// Initialize player stats account
    pub fn init_player_stats(ctx: Context<InitPlayerStats>) -> Result<()> {
        let player_stats = &mut ctx.accounts.player_stats;
        player_stats.owner = ctx.accounts.player.key();
        player_stats.level = 1;
        player_stats.exp = 0;
        player_stats.wins = 0;
        player_stats.losses = 0;
        player_stats.win_streak = 0;
        player_stats.current_strategy = BattleStrategy::Balanced;
        Ok(())
    }

    /// Batch auto-battle: Run multiple battles in a single transaction
    /// User pays total cost upfront, battles are simulated deterministically, stats updated once
    pub fn batch_auto_battle(
        ctx: Context<BatchAutoBattle>,
        num_battles: u8,
        strategy: BattleStrategy,
        difficulty_level: u8
    ) -> Result<()> {
        require!(num_battles > 0 && num_battles <= 50, ArenaError::InvalidBattleCount);
        require!(difficulty_level >= 1 && difficulty_level <= 3, ArenaError::InvalidDifficulty);
        
        let player_stats = &mut ctx.accounts.player_stats;
        let total_cost = (ENTRY_FEE as u128 * num_battles as u128) as u64;
        
        // Transfer total cost to admin wallet upfront
        let cpi_accounts = Transfer {
            from: ctx.accounts.player_token.to_account_info(),
            to: ctx.accounts.admin_token.to_account_info(),
            authority: ctx.accounts.player.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
        token::transfer(cpi_ctx, total_cost)?;
        
        // Simulate all battles deterministically
        let mut wins: u32 = 0;
        let mut losses: u32 = 0;
        let mut total_snp_earned: u64 = 0;
        
        for i in 0..num_battles {
            let battle_won = simulate_battle(
                player_stats.level,
                &strategy,
                difficulty_level,
                player_stats.wins,
                player_stats.losses,
                i
            )?;
            
            if battle_won {
                wins += 1;
                total_snp_earned += 50 * DECIMALS; // 50 SNP per win
            } else {
                losses += 1;
            }
        }
        
        // Update player stats atomically
        player_stats.wins = player_stats.wins.checked_add(wins).ok_or(ArenaError::MathOverflow)?;
        player_stats.losses = player_stats.losses.checked_add(losses).ok_or(ArenaError::MathOverflow)?;
        player_stats.exp = player_stats.exp.checked_add((wins as u64 * 25) + (losses as u64 * 10)).ok_or(ArenaError::MathOverflow)?;
        player_stats.current_strategy = strategy;
        
        // Update win streak
        if losses == 0 {
            player_stats.win_streak = player_stats.win_streak.checked_add(wins).ok_or(ArenaError::MathOverflow)?;
        } else {
            player_stats.win_streak = 0;
        }
        
        // Level up check
        let exp_for_next_level = (player_stats.level as u64 + 1) * EXP_PER_LEVEL;
        if player_stats.exp >= exp_for_next_level {
            player_stats.level += 1;
        }
        
        // Note: Reward distribution would require admin signature or PDA authority
        // For now, rewards are tracked in stats but not automatically transferred
        // Players can claim rewards separately through an admin-signed instruction
        
        Ok(())
    }
}

// Helper function to simulate battle deterministically
/// Uses player stats, strategy, difficulty, and battle history to determine outcome
fn simulate_battle(
    player_level: u32,
    strategy: &BattleStrategy,
    difficulty: u8,
    total_wins: u32,
    total_losses: u32,
    battle_index: u8
) -> Result<bool> {
    // Calculate player power based on level and strategy
    let mut player_power = player_level as u64 * 10;
    
    // Apply strategy bonuses
    player_power = match strategy {
        BattleStrategy::Aggressive => player_power * 120 / 100, // +20%
        BattleStrategy::Defensive => player_power * 110 / 100,  // +10%
        BattleStrategy::Balanced => player_power * 115 / 100,   // +15%
    };
    
    // AI power scales with difficulty
    let ai_power = match difficulty {
        1 => player_power * 80 / 100,  // Easy: 80% of player power
        2 => player_power * 100 / 100, // Medium: Equal to player
        3 => player_power * 120 / 100, // Hard: 120% of player power
        _ => player_power,
    };
    
    // Deterministic outcome using battle history and index
    // This creates a pseudo-random but reproducible result
    let win_rate_seed = (total_wins as u64 + total_losses as u64 + battle_index as u64) % 100;
    let power_difference = if player_power > ai_power {
        ((player_power - ai_power) * 100) / ai_power
    } else {
        0
    };
    
    // Win if power difference + seed is favorable
    let win_threshold = 50 + (power_difference / 2); // Base 50% + advantage
    Ok(win_rate_seed < win_threshold)
}

/// Data accounts & helpers

#[account]
pub struct BattleState {
    pub player1: Pubkey,
    pub player2: Pubkey,
    pub winner: Pubkey,
    pub player1_nft: Pubkey,    // Player 1's NFT mint (for display/verification)
    pub player2_nft: Pubkey,    // Player 2's NFT mint (for display/verification)
    pub player1_stake: u64,     // Player 1's stake amount
    pub player2_stake: u64,     // Player 2's stake amount  
    pub entry_fee: u64,
    pub status: BattleStatus,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum BattleStatus {
    Waiting,
    Ongoing,
    Ended,
}

#[account]
pub struct PlayerStats {
    pub owner: Pubkey,
    pub exp: u64,
    pub level: u32,
    pub wins: u32,
    pub losses: u32,
    pub win_streak: u32,
    pub current_strategy: BattleStrategy,
}

#[account]
pub struct PlayerInventory {
    pub owner: Pubkey,
    pub items: Vec<InventoryItem>,
}

#[account]
pub struct PlayerLoadout {
    pub owner: Pubkey,
    pub weapon_id: Option<u8>,
    pub armor_id: Option<u8>,
    pub boost_id: Option<u8>,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct InventoryItem {
    pub item_id: u8,
    pub item_type: ItemType,
    pub equipped: bool,
    pub purchase_timestamp: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum ItemType {
    Powerup,
    Weapon,
    Armor,
    Boost,
    Cosmetic,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq)]
pub enum BattleStrategy {
    Aggressive,  // +20% attack
    Defensive,   // +10% all stats
    Balanced,    // +15% all stats
}

/// Helper function to determine item type from ID
fn get_item_type(item_id: u8) -> ItemType {
    match item_id {
        1..=11 => ItemType::Powerup,
        19..=24 => ItemType::Weapon,
        25..=30 => ItemType::Armor,
        4..=5 | 12..=15 => ItemType::Boost,
        6..=8 | 16..=18 => ItemType::Cosmetic,
        _ => ItemType::Powerup, // default
    }
}

/// Accounts contexts

#[derive(Accounts)]
pub struct CreateBattle<'info> {
    // Updated space calculation: 8 (discriminator) + 32 (player1) + 32 (player2) + 32 (winner) + 32 (player1_nft) + 32 (player2_nft) + 8 (player1_stake) + 8 (player2_stake) + 8 (entry_fee) + 1 (status) + 1 (bump) + 50 (buffer) = 244 bytes
    #[account(init, payer = player1, space = 8 + 32 + 32 + 32 + 32 + 32 + 8 + 8 + 8 + 1 + 1 + 50)] // 244 bytes with buffer for NFT fields
    pub battle_state: Account<'info, BattleState>,

    /// PDA authority for vault: seeds = ["vault", battle_state_pubkey]
    /// We'll derive this in client with findProgramAddress and pass the signer bump as a bump.
    /// Anchor will verify bump via ctx.bumps
    /// CHECK because it's derived PDA (no data)
    #[account(seeds = [b"vault", battle_state.key().as_ref()], bump)]
    /// CHECK:
    pub vault_authority: UncheckedAccount<'info>,

    #[account(mut)]
    pub vault_token: Account<'info, TokenAccount>, // token account owned by vault_authority PDA

    #[account(mut, constraint = admin_token.owner.to_string() == ADMIN_WALLET @ ArenaError::InvalidAdminToken)]
    pub admin_token: Account<'info, TokenAccount>, // admin's SNP token account for development fees

    #[account(mut)]
    pub player1_token: Account<'info, TokenAccount>,

    #[account(mut)]
    pub player1: Signer<'info>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct JoinBattle<'info> {
    #[account(mut, has_one = player1)]
    pub battle_state: Account<'info, BattleState>,

    /// CHECK: Player1 from battle state
    pub player1: UncheckedAccount<'info>,

    #[account(seeds = [b"vault", battle_state.key().as_ref()], bump = battle_state.bump)]
    /// CHECK:
    pub vault_authority: UncheckedAccount<'info>,

    #[account(mut)]
    pub vault_token: Account<'info, TokenAccount>,

    #[account(mut, constraint = admin_token.owner.to_string() == ADMIN_WALLET @ ArenaError::InvalidAdminToken)]
    pub admin_token: Account<'info, TokenAccount>, // admin's SNP token account for development fees

    #[account(mut)]
    pub player2_token: Account<'info, TokenAccount>,

    #[account(mut)]
    pub player2: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct EndBattle<'info> {
    #[account(mut, has_one = player1)]
    pub battle_state: Account<'info, BattleState>,

    /// CHECK: Player1 from battle state
    pub player1: UncheckedAccount<'info>,

    #[account(seeds = [b"vault", battle_state.key().as_ref()], bump = battle_state.bump)]
    /// CHECK:
    pub vault_authority: UncheckedAccount<'info>,

    #[account(mut)]
    pub vault_token: Account<'info, TokenAccount>,

    /// destination token account for winner
    #[account(mut)]
    pub winner_token: Account<'info, TokenAccount>,

    /// player stats accounts for both players (must be created earlier by register_player)
    #[account(mut)]
    pub player1_stats: Account<'info, PlayerStats>,

    #[account(mut)]
    pub player2_stats: Account<'info, PlayerStats>,

    /// CHECK: Owner of player1_stats
    pub player1_owner: UncheckedAccount<'info>,

    /// CHECK: Owner of player2_stats 
    pub player2_owner: UncheckedAccount<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RegisterPlayer<'info> {
    // Space: 8 (disc) + 32 (owner) + 8 (exp) + 4 (level) + 4 (wins) + 4 (losses) + 4 (win_streak) + 1 (strategy) + 50 (buffer) = 115 bytes
    #[account(init, payer = owner, space = 8 + 32 + 8 + 4 + 4 + 4 + 4 + 1 + 50)]
    pub player_stats: Account<'info, PlayerStats>,
    #[account(mut)]
    pub owner: Signer<'info>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct PurchaseItem<'info> {
    #[account(mut)]
    pub player_inventory: Account<'info, PlayerInventory>,

    #[account(mut)]
    pub player_token: Account<'info, TokenAccount>,
    
    #[account(mut, constraint = store_token.owner.to_string() == ADMIN_WALLET @ ArenaError::InvalidStoreToken)]
    pub store_token: Account<'info, TokenAccount>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct InitLoadout<'info> {
    // Space: 8 (disc) + 32 (owner) + 1 + 1 + 1 + 1 + 1 + 1 (3 Options) + 50 (buffer) = 96 bytes
    #[account(init, payer = owner, space = 8 + 32 + 1 + 1 + 1 + 1 + 1 + 1 + 50)]
    pub player_loadout: Account<'info, PlayerLoadout>,
    
    #[account(mut)]
    pub owner: Signer<'info>,
    
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct BatchAutoBattle<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    
    #[account(
        mut,
        seeds = [b"player_stats", player.key().as_ref()],
        bump,
        has_one = owner
    )]
    pub player_stats: Account<'info, PlayerStats>,
    
    #[account(mut)]
    pub player_token: Account<'info, TokenAccount>,
    
    #[account(mut, constraint = admin_token.owner.to_string() == ADMIN_WALLET @ ArenaError::InvalidAdminToken)]
    pub admin_token: Account<'info, TokenAccount>,
    
    pub token_program: Program<'info, Token>,
    
    /// CHECK: Required for PDA verification
    pub owner: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct InitPlayerStats<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    
    #[account(
        init,
        payer = player,
        space = 8 + 32 + 1 + 8 + 4 + 4 + 2 + 2 + 8,
        seeds = [b"player_stats", player.key().as_ref()],
        bump
    )]
    pub player_stats: Account<'info, PlayerStats>,
    
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct EquipItems<'info> {
    #[account(mut, has_one = owner)]
    pub player_loadout: Account<'info, PlayerLoadout>,

    #[account(mut, has_one = owner)]
    pub player_inventory: Account<'info, PlayerInventory>,

    pub owner: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetStrategy<'info> {
    #[account(mut, has_one = owner)]
    pub player_stats: Account<'info, PlayerStats>,

    pub owner: Signer<'info>,
}

#[derive(Accounts)]
pub struct InitInventory<'info> {
    // Space: 8 (disc) + 32 (owner) + 4 (vec length) + (50 items * (1 + 1 + 1 + 8)) = ~600 bytes
    #[account(init, payer = owner, space = 8 + 32 + 4 + (MAX_INVENTORY_ITEMS * 11) + 50)]
    pub player_inventory: Account<'info, PlayerInventory>,
    
    #[account(mut)]
    pub owner: Signer<'info>,
    
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[error_code]
pub enum ArenaError {
    #[msg("Stake amount is below minimum")]
    StakeTooLow,
    #[msg("Math overflow")]
    MathOverflow,
    #[msg("Battle is not open")]
    BattleNotOpen,
    #[msg("Battle not in progress")]
    BattleNotInProgress,
    #[msg("Invalid winner address")]
    InvalidWinner,
    #[msg("Invalid admin token account")]
    InvalidAdminToken,
    #[msg("NFT not owned by player")]
    NFTNotOwned,
    #[msg("Invalid NFT provided")]
    InvalidNFT,
    #[msg("NFT not from allowed collection")]
    InvalidCollection,
    #[msg("Inventory is full")]
    InventoryFull,
    #[msg("Item not owned by player")]
    ItemNotOwned,
    #[msg("Invalid store token account")]
    InvalidStoreToken,
    #[msg("Invalid battle count (1-50)")]
    InvalidBattleCount,
    #[msg("Invalid difficulty level (1-3)")]
    InvalidDifficulty,
}
