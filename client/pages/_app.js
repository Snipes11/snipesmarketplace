// client/pages/_app.js
import { useRouter } from "next/router";
import "../styles/globals.css";
import { ThemeProvider } from "../components/ThemeContext";
import Topbar from "../components/Topbar";
import { CartProvider } from "../components/CartContext";
import { SettingsProvider } from "../contexts/SettingsContext";
import { SidebarProvider } from "../contexts/SidebarContext";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { 
  PhantomWalletAdapter,
  SolflareWalletAdapter,
  CoinbaseWalletAdapter,
  TorusWalletAdapter
} from "@solana/wallet-adapter-wallets";
import { GlowWalletAdapter } from "@solana/wallet-adapter-glow";
import "@solana/wallet-adapter-react-ui/styles.css";

const SOLANA_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";

function App({ Component, pageProps }) {
  const router = useRouter();
  const showTopbar = router.pathname !== '/profile';
  
  const wallets = [
    new PhantomWalletAdapter(),
    new SolflareWalletAdapter(),
    new CoinbaseWalletAdapter(),
    new TorusWalletAdapter(),
    new GlowWalletAdapter()
  ];

  return (
    <SettingsProvider>
      <SidebarProvider>
        <ThemeProvider>
          <ConnectionProvider endpoint={SOLANA_RPC}>
            <WalletProvider wallets={wallets} autoConnect>
              <WalletModalProvider>
                <CartProvider>
                  {showTopbar && <Topbar />}
                  <Component {...pageProps} />
                </CartProvider>
              </WalletModalProvider>
            </WalletProvider>
          </ConnectionProvider>
        </ThemeProvider>
      </SidebarProvider>
    </SettingsProvider>
  );
}

export default App;