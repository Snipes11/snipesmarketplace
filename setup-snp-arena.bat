@echo off
echo 🎮 Setting up SNP Arena...

REM Check if Node.js is installed
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js not found. Please install Node.js 18+ first.
    pause
    exit /b 1
)

echo ✅ Node.js found

REM Check project structure
if not exist "package.json" (
    echo ❌ Please run this script from the project root directory
    pause
    exit /b 1
)

if not exist "client" (
    echo ❌ Client directory not found
    pause
    exit /b 1
)

if not exist "backend" (
    echo ❌ Backend directory not found  
    pause
    exit /b 1
)

echo ✅ Project structure verified

REM Copy environment file if it doesn't exist
if not exist ".env" (
    echo 🔐 Creating environment file...
    copy .env.example .env
    echo ⚠️ Please update .env file with your oracle keypair and configuration
) else (
    echo ✅ Environment file already exists
)

REM Install backend dependencies
echo 📦 Installing backend dependencies...
cd backend
call npm install
if %errorlevel% neq 0 (
    echo ❌ Failed to install backend dependencies
    pause
    exit /b 1
)
echo ✅ Backend dependencies installed
cd ..

REM Install frontend dependencies
echo 📦 Installing frontend dependencies...
cd client
call npm install
if %errorlevel% neq 0 (
    echo ❌ Failed to install frontend dependencies
    pause
    exit /b 1
)
echo ✅ Frontend dependencies installed
cd ..

REM Create startup scripts
echo 📝 Creating startup scripts...

echo @echo off > start-backend.bat
echo echo 🚀 Starting SNP Arena Oracle Server... >> start-backend.bat
echo cd backend >> start-backend.bat
echo npm run dev >> start-backend.bat

echo @echo off > start-frontend.bat
echo echo 🚀 Starting SNP Arena Frontend... >> start-frontend.bat
echo cd client >> start-frontend.bat
echo npm run dev >> start-frontend.bat

echo @echo off > start-dev.bat
echo echo 🚀 Starting SNP Arena Development Environment... >> start-dev.bat
echo echo 🔧 Starting Oracle Server... >> start-dev.bat
echo start "Oracle Server" cmd /k "cd backend && npm run dev" >> start-dev.bat
echo timeout /t 3 /nobreak ^>nul >> start-dev.bat
echo echo 🎨 Starting Frontend... >> start-dev.bat
echo start "Frontend" cmd /k "cd client && npm run dev" >> start-dev.bat
echo echo. >> start-dev.bat
echo echo ✅ SNP Arena is starting up! >> start-dev.bat
echo echo 🔧 Oracle Server: http://localhost:3001 >> start-dev.bat
echo echo 🎨 Frontend: http://localhost:3000 >> start-dev.bat
echo echo 📚 Setup Guide: SNP_ARENA_SETUP.md >> start-dev.bat
echo pause >> start-dev.bat

echo.
echo 🎉 SNP Arena setup complete!
echo.
echo 📋 Next Steps:
echo 1. Update .env file with your oracle keypair and configuration
echo 2. Deploy the Solana program: cd programe ^&^& anchor deploy
echo 3. Update SNP_ARENA_PROGRAM_ID in .env with deployed program ID  
echo 4. Start development: start-dev.bat
echo.
echo 📚 Full setup guide: SNP_ARENA_SETUP.md
echo 🎮 Have fun battling in SNP Arena!
echo.
pause