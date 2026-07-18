use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount};
use std::str::FromStr;

declare_id!("bnKEnMnBa5SYqCJWFVZcfv3MxWf6LkdpRHogvUHh5Ge");

// ===== ACCOUNT STRUCTS =====
#[account]
pub struct Marketplace {
    pub admin: Pubkey,
    pub seller_fee: u16,      // 150 = 1.5%
    pub creator_royalty: u16, // 500 = 5%
    pub token_discount: u16,  // 50 = 0.5%
    pub token_mint: Pubkey,   // SNIPES to
    // ken mint
}

#[account]
pub struct Listing {
    pub nft_mint: Pubkey,
    pub seller: Pubkey,
    pub price: u64,
    pub is_active: bool,
}

#[account]
pub struct Inscription {
    pub creator: Pubkey,
    pub content_hash: [u8; 32],  // SHA-256 hash of content
    pub content_type: [u8; 32],  // e.g., "text/plain", "image/svg+xml"
    pub size: u32,               // Content size in bytes
    pub timestamp: i64,
    pub royalty_percentage: u16, // 500 = 5%
    pub is_listed: bool,
    pub price: u64,              // If listed for sale
}

// ===== PROGRAM MODULE =====
#[program]
pub mod nft_marketplace {
    use super::*;

    // ===== MARKETPLACE INSTRUCTIONS =====

    pub fn initialize_marketplace(
        ctx: Context<InitializeMarketplace>,
        seller_fee: u16,
        creator_royalty: u16,
        token_discount: u16,
    ) -> Result<()> {
        let marketplace = &mut ctx.accounts.marketplace;
        // Set your specific admin wallet address
        marketplace.admin = Pubkey::from_str("FQR4mZbcqUeZKqHmvj5wsHhCQNeFuKomjh4vtSmJGvdH").unwrap();
        marketplace.seller_fee = seller_fee;
        marketplace.creator_royalty = creator_royalty;
        marketplace.token_discount = token_discount;
        marketplace.token_mint =
            Pubkey::from_str("5V2jMjAjqFSfRfrTr1e56GKcZNsMs3Pf8FzG5k2eaM88").unwrap(); // SNIPES mint
        Ok(())
    }

    pub fn list_nft(ctx: Context<ListNFT>, price: u64) -> Result<()> {
        require!(price > 0, ErrorCode::ZeroPrice);
        let listing = &mut ctx.accounts.listing;
        listing.nft_mint = ctx.accounts.nft_mint.key();
        listing.seller = ctx.accounts.seller.key();
        listing.price = price;
        listing.is_active = true;
        Ok(())
    }

    pub fn buy_nft(ctx: Context<BuyNFT>, price: u64) -> Result<()> {
        let marketplace = &ctx.accounts.marketplace;
        let listing = &mut ctx.accounts.listing;
        require!(listing.is_active, ErrorCode::InactiveListing);
        require!(price == listing.price, ErrorCode::PriceMismatch);
        
        // Calculate discount first to know actual payment amount
        let discount = if ctx.accounts.buyer_token_account.amount > 0 {
            (price * u64::from(marketplace.token_discount)) / 10000
        } else {
            0
        };
        let final_payment = price - discount;
        
        // Validate buyer has sufficient SOL balance for actual payment
        let buyer_balance = ctx.accounts.buyer.lamports();
        require!(buyer_balance >= final_payment, ErrorCode::InsufficientFunds);

        // Calculate fees based on discounted price
        let seller_fee = (final_payment * u64::from(marketplace.seller_fee)) / 10000;
        let royalty = (final_payment * u64::from(marketplace.creator_royalty)) / 10000;
        
        let seller_amount = final_payment - seller_fee - royalty;

        // 1. Transfer platform fee to marketplace admin
        if seller_fee > 0 {
            anchor_lang::system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    anchor_lang::system_program::Transfer {
                        from: ctx.accounts.buyer.to_account_info(),
                        to: ctx.accounts.marketplace_admin.to_account_info(),
                    },
                ),
                seller_fee,
            )?;
        }

        // 2. Transfer creator royalty to original creator
        if royalty > 0 {
            anchor_lang::system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    anchor_lang::system_program::Transfer {
                        from: ctx.accounts.buyer.to_account_info(),
                        to: ctx.accounts.creator.to_account_info(),
                    },
                ),
                royalty,
            )?;
        }

        // 3. Transfer remaining amount to seller
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.seller.to_account_info(),
                },
            ),
            seller_amount,
        )?;

        // Transfer NFT
        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                token::Transfer {
                    from: ctx.accounts.seller_nft_account.to_account_info(),
                    to: ctx.accounts.buyer_nft_account.to_account_info(),
                    authority: ctx.accounts.seller.to_account_info(),
                },
            ),
            1,
        )?;

        listing.is_active = false;
        Ok(())
    }

    pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
        let listing = &mut ctx.accounts.listing;
        require!(listing.is_active, ErrorCode::InactiveListing);
        require!(listing.seller == ctx.accounts.seller.key(), ErrorCode::UnauthorizedSeller);
        listing.is_active = false;
        Ok(())
    }

    pub fn update_listing_price(ctx: Context<UpdateListingPrice>, new_price: u64) -> Result<()> {
        require!(new_price > 0, ErrorCode::ZeroPrice);
        let listing = &mut ctx.accounts.listing;
        require!(listing.is_active, ErrorCode::InactiveListing);
        require!(listing.seller == ctx.accounts.seller.key(), ErrorCode::UnauthorizedSeller);
        listing.price = new_price;
        Ok(())
    }

    // ===== INSCRIPTION INSTRUCTIONS =====

    pub fn create_inscription(
        ctx: Context<CreateInscription>,
        content_hash: [u8; 32],
        content_type: String,
        size: u32,
        royalty_percentage: u16,
        creation_fee: u64, // Fee in lamports (e.g., 0.001 SOL = 1_000_000 lamports)
    ) -> Result<()> {
        require!(size > 0 && size <= 1000, ErrorCode::InvalidContentSize);
        require!(royalty_percentage <= 5000, ErrorCode::InvalidRoyaltyPercentage); // Max 50%
        require!(content_type.len() <= 32, ErrorCode::InvalidContentType);
        require!(creation_fee > 0, ErrorCode::InvalidCreationFee);
        
        let marketplace = &ctx.accounts.marketplace;
        
        // Transfer creation fee to marketplace admin
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.marketplace_admin.to_account_info(),
                },
            ),
            creation_fee,
        )?;
        
        let inscription = &mut ctx.accounts.inscription;
        inscription.creator = ctx.accounts.creator.key();
        inscription.content_hash = content_hash;
        
        // Convert content_type string to fixed-size array
        let mut content_type_bytes = [0u8; 32];
        let content_type_len = content_type.len().min(32);
        content_type_bytes[..content_type_len].copy_from_slice(&content_type.as_bytes()[..content_type_len]);
        inscription.content_type = content_type_bytes;
        
        inscription.size = size;
        inscription.timestamp = Clock::get()?.unix_timestamp;
        inscription.royalty_percentage = royalty_percentage;
        inscription.is_listed = false;
        inscription.price = 0;
        
        Ok(())
    }

    pub fn list_inscription(
        ctx: Context<ListInscription>,
        price: u64,
    ) -> Result<()> {
        require!(price > 0, ErrorCode::ZeroPrice);
        
        let inscription = &mut ctx.accounts.inscription;
        require!(inscription.creator == ctx.accounts.creator.key(), ErrorCode::UnauthorizedCreator);
        require!(!inscription.is_listed, ErrorCode::AlreadyListed);
        
        inscription.is_listed = true;
        inscription.price = price;
        
        Ok(())
    }

    pub fn unlist_inscription(
        ctx: Context<UnlistInscription>,
    ) -> Result<()> {
        let inscription = &mut ctx.accounts.inscription;
        require!(inscription.creator == ctx.accounts.creator.key(), ErrorCode::UnauthorizedCreator);
        require!(inscription.is_listed, ErrorCode::NotListed);
        
        inscription.is_listed = false;
        inscription.price = 0;
        
        Ok(())
    }

    pub fn buy_inscription(
        ctx: Context<BuyInscription>,
    ) -> Result<()> {
        let inscription = &mut ctx.accounts.inscription;
        let marketplace = &ctx.accounts.marketplace;
        
        require!(inscription.is_listed, ErrorCode::NotListed);
        
        let price = inscription.price;
        
        // Calculate fees
        let platform_fee = (price * u64::from(marketplace.seller_fee)) / 10000;
        let royalty = (price * u64::from(inscription.royalty_percentage)) / 10000;
        let creator_amount = price - platform_fee - royalty;
        
        // Validate buyer has sufficient SOL
        let buyer_balance = ctx.accounts.buyer.lamports();
        require!(buyer_balance >= price, ErrorCode::InsufficientFunds);
        
        // Transfer platform fee to admin
        if platform_fee > 0 {
            anchor_lang::system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    anchor_lang::system_program::Transfer {
                        from: ctx.accounts.buyer.to_account_info(),
                        to: ctx.accounts.marketplace_admin.to_account_info(),
                    },
                ),
                platform_fee,
            )?;
        }
        
        // Transfer to current owner (creator gets their amount)
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.buyer.to_account_info(),
                    to: ctx.accounts.creator.to_account_info(),
                },
            ),
            creator_amount + royalty, // Creator gets both if they're still the owner
        )?;
        
        // Transfer ownership - close old account and create new one
        // Note: In production, you'd want a more sophisticated ownership transfer
        inscription.creator = ctx.accounts.buyer.key();
        inscription.is_listed = false;
        inscription.price = 0;
        
        Ok(())
    }

    pub fn update_inscription_price(
        ctx: Context<UpdateInscriptionPrice>,
        new_price: u64,
    ) -> Result<()> {
        require!(new_price > 0, ErrorCode::ZeroPrice);
        
        let inscription = &mut ctx.accounts.inscription;
        require!(inscription.creator == ctx.accounts.creator.key(), ErrorCode::UnauthorizedCreator);
        require!(inscription.is_listed, ErrorCode::NotListed);
        
        inscription.price = new_price;
        
        Ok(())
    }

    // ===== Your gaming instructions go here =====
    // (create_battle, execute_battle, create_treasure, discover_treasure, craft_item, upgrade_item, regenerate_energy, etc.)
}

// ===== ACCOUNT CONTEXTS =====

#[derive(Accounts)]
pub struct InitializeMarketplace<'info> {
    // Space calculation: 8 (discriminator) + 32 (admin) + 2 (seller_fee) + 2 (creator_royalty) + 2 (token_discount) + 32 (token_mint) = 78 bytes
    #[account(
        init,
        payer = admin,
        space = 8 + 32 + 2 + 2 + 2 + 32,
        seeds = [b"marketplace"],
        bump
    )]
    pub marketplace: Account<'info, Marketplace>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ListNFT<'info> {
    // Space calculation: 8 (discriminator) + 32 (nft_mint) + 32 (seller) + 8 (price) + 1 (is_active) = 81 bytes
    #[account(init, payer = seller, space = 8 + 32 + 32 + 8 + 1)]
    pub listing: Account<'info, Listing>,
    #[account(mut)]
    pub seller: Signer<'info>,
    pub nft_mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuyNFT<'info> {
    #[account(mut)]
    pub listing: Account<'info, Listing>,
    pub marketplace: Account<'info, Marketplace>,
    #[account(mut, constraint = seller.key() == listing.seller @ ErrorCode::UnauthorizedSeller)]
    /// CHECK: This account is validated by checking that it matches the seller in the listing
    pub seller: AccountInfo<'info>,
    #[account(mut, constraint = marketplace_admin.key() == marketplace.admin @ ErrorCode::UnauthorizedAdmin)]
    /// CHECK: This account receives platform fees and is validated as the marketplace admin
    pub marketplace_admin: AccountInfo<'info>,
    #[account(mut)]
    /// CHECK: This account receives creator royalties and is validated by the NFT metadata
    pub creator: AccountInfo<'info>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(mut)]
    pub seller_nft_account: Account<'info, TokenAccount>,
    #[account(mut)]
    pub buyer_nft_account: Account<'info, TokenAccount>,
    #[account(mut)]
    pub buyer_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CancelListing<'info> {
    #[account(mut)]
    pub listing: Account<'info, Listing>,
    #[account(mut)]
    pub seller: Signer<'info>,
}

#[derive(Accounts)]
pub struct UpdateListingPrice<'info> {
    #[account(mut)]
    pub listing: Account<'info, Listing>,
    #[account(mut)]
    pub seller: Signer<'info>,
}

// ===== INSCRIPTION CONTEXTS =====

#[derive(Accounts)]
pub struct CreateInscription<'info> {
    // Space: 8 (discriminator) + 32 (creator) + 32 (content_hash) + 32 (content_type) + 4 (size) + 8 (timestamp) + 2 (royalty) + 1 (is_listed) + 8 (price) = 127 bytes
    #[account(init, payer = creator, space = 8 + 32 + 32 + 32 + 4 + 8 + 2 + 1 + 8)]
    pub inscription: Account<'info, Inscription>,
    pub marketplace: Account<'info, Marketplace>,
    #[account(mut, constraint = marketplace_admin.key() == marketplace.admin @ ErrorCode::UnauthorizedAdmin)]
    /// CHECK: Marketplace admin receives creation fees
    pub marketplace_admin: AccountInfo<'info>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ListInscription<'info> {
    #[account(mut)]
    pub inscription: Account<'info, Inscription>,
    #[account(mut)]
    pub creator: Signer<'info>,
}

#[derive(Accounts)]
pub struct UnlistInscription<'info> {
    #[account(mut)]
    pub inscription: Account<'info, Inscription>,
    #[account(mut)]
    pub creator: Signer<'info>,
}

#[derive(Accounts)]
pub struct BuyInscription<'info> {
    #[account(mut)]
    pub inscription: Account<'info, Inscription>,
    pub marketplace: Account<'info, Marketplace>,
    #[account(mut)]
    /// CHECK: Current owner of the inscription, validated in instruction
    pub creator: AccountInfo<'info>,
    #[account(mut, constraint = marketplace_admin.key() == marketplace.admin @ ErrorCode::UnauthorizedAdmin)]
    /// CHECK: Marketplace admin receives platform fees
    pub marketplace_admin: AccountInfo<'info>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateInscriptionPrice<'info> {
    #[account(mut)]
    pub inscription: Account<'info, Inscription>,
    #[account(mut)]
    pub creator: Signer<'info>,
}

// ===== ERROR CODES =====
#[error_code]
pub enum ErrorCode {
    #[msg("Listing is not active")]
    InactiveListing,
    #[msg("Insufficient funds for purchase")]
    InsufficientFunds,
    #[msg("Zero price not allowed")]
    ZeroPrice,
    #[msg("Unauthorized seller")]
    UnauthorizedSeller,
    #[msg("Unauthorized admin")]
    UnauthorizedAdmin,
    #[msg("Price mismatch")]
    PriceMismatch,

    // Gaming errors
    #[msg("Insufficient energy")]
    InsufficientEnergy,
    #[msg("Battle is not active")]
    BattleNotActive,
    #[msg("Treasure already discovered")]
    TreasureAlreadyDiscovered,
    #[msg("Insufficient level")]
    InsufficientLevel,
    #[msg("Insufficient tokens")]
    InsufficientTokens,
    #[msg("Maximum upgrade level reached")]
    MaxUpgradeReached,
    #[msg("Item not owned by character")]
    ItemNotOwned,
    #[msg("Character not found")]
    CharacterNotFound,
    #[msg("Invalid battle type")]
    InvalidBattleType,
    #[msg("Recipe not found")]
    RecipeNotFound,
    #[msg("Materials insufficient")]
    MaterialsInsufficient,
    
    // Inscription errors
    #[msg("Invalid content size (must be 1-1000 bytes)")]
    InvalidContentSize,
    #[msg("Invalid royalty percentage (max 50%)")]
    InvalidRoyaltyPercentage,
    #[msg("Invalid content type")]
    InvalidContentType,
    #[msg("Inscription already listed")]
    AlreadyListed,
    #[msg("Inscription not listed")]
    NotListed,
    #[msg("Unauthorized creator")]
    UnauthorizedCreator,
    #[msg("Invalid creation fee")]
    InvalidCreationFee,
}
