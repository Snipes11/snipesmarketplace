@echo off
REM deploy-programs.bat - Windows deployment script for Anchor programs

echo 🚀 Solana Program Deployment Script
echo ===================================
echo.

REM Check if we're in the right directory
if not exist "Anchor.toml" (
    echo ❌ Please run this script from the programe directory
    pause
    exit /b 1
)

echo 📊 Checking Solana configuration...
solana config get

echo.
echo 💰 Checking wallet balance...
for /f "tokens=1" %%i in ('solana balance') do set BALANCE=%%i
echo Current balance: %BALANCE%

echo.
echo 🔨 Building programs first...
call anchor build

if errorlevel 1 (
    echo ❌ Build failed. Please fix compilation errors first.
    pause
    exit /b 1
)

echo.
echo 📦 Checking built programs...
if not exist "target\deploy\nft_marketplace.so" (
    echo ❌ nft_marketplace.so not found in target\deploy\
    pause
    exit /b 1
)

if not exist "target\deploy\snp_arena.so" (
    echo ❌ snp_arena.so not found in target\deploy\
    pause
    exit /b 1
)

echo ✅ Both programs built successfully

echo.
echo 🚀 Starting deployment...

REM Try standard anchor deploy first
call anchor deploy

if %ERRORLEVEL% EQU 0 (
    echo ✅ Deployment successful!
) else (
    echo.
    echo ⚠️ Standard deployment failed. 
    echo This might be due to:
    echo - Account data too small ^(existing program is smaller^)
    echo - Insufficient balance
    echo - Program account issues
    echo.
    echo 💡 Suggested solutions:
    echo 1. Try: solana airdrop 5
    echo 2. Close existing program accounts if they exist
    echo 3. Use fresh program keypairs
    echo.
    echo To generate new program IDs:
    echo   solana-keygen new -o nft-marketplace-keypair.json
    echo   solana-keygen new -o snp-arena-keypair.json
    echo.
    echo Then update Anchor.toml with the new public keys
)

echo.
echo 📋 Checking final status...
echo Verifying program accounts exist on devnet...

REM We'll just show the commands since batch scripting is limited
echo.
echo 🔍 To check if programs deployed successfully:
echo   solana account [YOUR_NFT_MARKETPLACE_ID]
echo   solana account [YOUR_SNP_ARENA_ID]
echo.

pause