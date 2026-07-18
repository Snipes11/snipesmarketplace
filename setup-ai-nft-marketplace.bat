@echo off
REM setup-ai-nft-marketplace.bat - Quick setup script for AI NFT Marketplace (Windows)

echo 🚀 AI NFT Marketplace Setup Script
echo ==================================
echo.

REM Check if we're in the right directory
if not exist "README.md" (
    echo ❌ Please run this script from the marketplace root directory
    pause
    exit /b 1
)

echo 📦 Setting up AI NFT Marketplace...

REM 1. Backend setup
echo.
echo 1️⃣ Setting up backend dependencies...
cd backend
if not exist "package.json" (
    echo ❌ Backend package.json not found
    pause
    exit /b 1
)

call npm install
if errorlevel 1 (
    echo ❌ Backend npm install failed
    pause
    exit /b 1
)
echo ✅ Backend dependencies installed

REM 2. Frontend setup
echo.
echo 2️⃣ Setting up frontend dependencies...
cd ..\client
if not exist "package.json" (
    echo ❌ Frontend package.json not found
    pause
    exit /b 1
)

call npm install
if errorlevel 1 (
    echo ❌ Frontend npm install failed
    pause
    exit /b 1
)
echo ✅ Frontend dependencies installed

REM 3. Smart contracts setup
echo.
echo 3️⃣ Building smart contracts...
cd ..\programe
where anchor >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    call anchor build
    if %ERRORLEVEL% EQU 0 (
        echo ✅ Smart contracts built successfully
    ) else (
        echo ⚠️ Smart contract build failed ^(you can continue without this^)
    )
) else (
    echo ⚠️ Anchor not found - skipping smart contract build
    echo    Install Anchor from: https://www.anchor-lang.com/docs/installation
)

REM 4. Create environment file templates
echo.
echo 4️⃣ Creating environment file templates...
cd ..

REM Backend .env template
if not exist "backend\.env" (
    echo # Solana Configuration > backend\.env
    echo SOLANA_RPC=https://api.devnet.solana.com >> backend\.env
    echo ADMIN_WALLET=YOUR_ADMIN_WALLET_PUBKEY >> backend\.env
    echo TOKEN_MINT=YOUR_TOKEN_MINT_ADDRESS >> backend\.env
    echo. >> backend\.env
    echo # AI Generation >> backend\.env
    echo OPENAI_API_KEY=sk-your-openai-api-key >> backend\.env
    echo. >> backend\.env
    echo # IPFS Storage >> backend\.env
    echo PINATA_API_KEY=your-pinata-api-key >> backend\.env
    echo PINATA_SECRET_KEY=your-pinata-secret-key >> backend\.env
    echo. >> backend\.env
    echo # Database >> backend\.env
    echo MONGODB_URI=mongodb://localhost:27017/nft-marketplace >> backend\.env
    echo. >> backend\.env
    echo # Server >> backend\.env
    echo PORT=5000 >> backend\.env
    echo ✅ Created backend\.env template
) else (
    echo ℹ️ Backend .env already exists
)

REM Frontend .env.local template
if not exist "client\.env.local" (
    echo NEXT_PUBLIC_BACKEND_URL=http://localhost:5000 > client\.env.local
    echo NEXT_PUBLIC_SOLANA_RPC=https://api.devnet.solana.com >> client\.env.local
    echo ✅ Created client\.env.local template
) else (
    echo ℹ️ Frontend .env.local already exists
)

echo.
echo 🎉 Setup Complete!
echo.
echo 📝 Next Steps:
echo 1. Edit backend\.env with your API keys:
echo    - OpenAI API key ^(for DALL-E 3^)
echo    - Pinata API keys ^(for IPFS^)
echo    - MongoDB URI ^(if using cloud^)
echo.
echo 2. Start the services:
echo    Terminal 1: cd backend ^&^& npm run marketplace
echo    Terminal 2: cd client ^&^& npm run dev
echo.
echo 3. Visit the AI Mint page:
echo    http://localhost:3000/ai-mint
echo.
echo 4. Run tests to verify everything works:
echo    cd backend ^&^& npm test
echo.
echo 📖 For detailed instructions, see AI_NFT_SETUP_GUIDE.md
echo.
echo 🚀 Happy minting!
pause