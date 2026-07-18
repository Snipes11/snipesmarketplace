// client/pages/program-test.js
import { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import Layout from '../components/Layout';
import programManager, { 
  initializePrograms, 
  validatePrograms, 
  getProgramStatus,
  getConnection,
  getNftMarketplaceProgram,
  getSnpArenaProgram 
} from '../utils/programManager';
import { PROGRAM_IDS } from '../utils/programIds';

export default function ProgramTest() {
  const { connected, publicKey, signTransaction } = useWallet();
  const [status, setStatus] = useState({ initialized: false, programs: {} });
  const [validation, setValidation] = useState(null);
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState([]);
  const [logs, setLogs] = useState([]);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { message, type, timestamp }]);
    console.log(`[${type.toUpperCase()}] ${message}`);
  };

  useEffect(() => {
    if (connected && publicKey && signTransaction) {
      initializePrograms({ publicKey, signTransaction })
        .then(result => {
          setStatus(result);
          addLog('Program initialization completed', result.success ? 'success' : 'error');
        })
        .catch(error => {
          addLog(`Initialization error: ${error.message}`, 'error');
        });
    } else {
      setStatus({ initialized: false, programs: {} });
      setLogs([]);
    }
  }, [connected, publicKey, signTransaction]);

  const runProgramTests = async () => {
    if (!connected || !publicKey) {
      addLog('Please connect your wallet first', 'error');
      return;
    }

    setTesting(true);
    setResults([]);
    addLog('Starting comprehensive program tests...', 'info');

    const testResults = [];

    try {
      // Test 1: Program Status
      addLog('Testing program manager status...', 'info');
      const programStatus = getProgramStatus();
      testResults.push({
        test: 'Program Manager Status',
        passed: programStatus.initialized,
        details: programStatus
      });

      // Test 2: Connection
      addLog('Testing Solana connection...', 'info');
      try {
        const connection = getConnection();
        const slot = await connection.getSlot();
        testResults.push({
          test: 'Solana Connection',
          passed: true,
          details: { currentSlot: slot, endpoint: connection.rpcEndpoint }
        });
        addLog(`Connected to Solana - Current slot: ${slot}`, 'success');
      } catch (error) {
        testResults.push({
          test: 'Solana Connection',
          passed: false,
          details: { error: error.message }
        });
        addLog(`Connection test failed: ${error.message}`, 'error');
      }

      // Test 3: Program Validation
      addLog('Validating deployed programs...', 'info');
      try {
        const validationResults = await validatePrograms();
        setValidation(validationResults);
        
        testResults.push({
          test: 'NFT Marketplace Program',
          passed: validationResults.nftMarketplace.deployed && validationResults.nftMarketplace.accessible,
          details: validationResults.nftMarketplace
        });

        testResults.push({
          test: 'SNP Arena Program',
          passed: validationResults.snpArena.deployed && validationResults.snpArena.accessible,
          details: validationResults.snpArena
        });

        addLog('Program validation completed', 'success');
      } catch (error) {
        testResults.push({
          test: 'Program Validation',
          passed: false,
          details: { error: error.message }
        });
        addLog(`Program validation failed: ${error.message}`, 'error');
      }

      // Test 4: NFT Marketplace Program Access
      if (status.programs?.nftMarketplace) {
        addLog('Testing NFT Marketplace program access...', 'info');
        try {
          const program = getNftMarketplaceProgram();
          testResults.push({
            test: 'NFT Marketplace Access',
            passed: !!program,
            details: { 
              programId: program?.programId?.toString(),
              provider: !!program?.provider
            }
          });
          addLog('NFT Marketplace program accessible', 'success');
        } catch (error) {
          testResults.push({
            test: 'NFT Marketplace Access',
            passed: false,
            details: { error: error.message }
          });
          addLog(`NFT Marketplace access failed: ${error.message}`, 'error');
        }
      }

      // Test 5: SNP Arena Program Access
      if (status.programs?.snpArena) {
        addLog('Testing SNP Arena program access...', 'info');
        try {
          const program = getSnpArenaProgram();
          testResults.push({
            test: 'SNP Arena Access',
            passed: !!program,
            details: { 
              programId: program?.programId?.toString(),
              provider: !!program?.provider
            }
          });
          addLog('SNP Arena program accessible', 'success');
        } catch (error) {
          testResults.push({
            test: 'SNP Arena Access',
            passed: false,
            details: { error: error.message }
          });
          addLog(`SNP Arena access failed: ${error.message}`, 'error');
        }
      }

      setResults(testResults);
      const passedTests = testResults.filter(r => r.passed).length;
      addLog(`Testing completed: ${passedTests}/${testResults.length} tests passed`, 'info');

    } catch (error) {
      addLog(`Test execution failed: ${error.message}`, 'error');
    } finally {
      setTesting(false);
    }
  };

  const clearLogs = () => {
    setLogs([]);
    setResults([]);
    setValidation(null);
  };

  return (
    <Layout>
      <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ marginBottom: '2rem' }}>
          <h1>🔗 Program Integration Test</h1>
          <p>Test and validate Solana program connections</p>
        </div>

        {/* Program IDs Display */}
        <div style={{ 
          background: 'rgba(255, 255, 255, 0.05)', 
          padding: '1rem', 
          borderRadius: '8px', 
          marginBottom: '2rem' 
        }}>
          <h3>📋 Deployed Program IDs</h3>
          <div style={{ fontSize: '0.9rem', fontFamily: 'monospace' }}>
            <div style={{ marginBottom: '0.5rem' }}>
              <strong>NFT Marketplace:</strong> {PROGRAM_IDS.NFT_MARKETPLACE}
            </div>
            <div>
              <strong>SNP Arena:</strong> {PROGRAM_IDS.SNP_ARENA}
            </div>
          </div>
        </div>

        {/* Status Display */}
        <div style={{ 
          background: 'rgba(255, 255, 255, 0.05)', 
          padding: '1rem', 
          borderRadius: '8px', 
          marginBottom: '2rem' 
        }}>
          <h3>📊 Current Status</h3>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            <div>
              <span style={{ color: status.initialized ? '#22c55e' : '#ef4444' }}>●</span>
              <span style={{ marginLeft: '0.5rem' }}>
                Program Manager: {status.initialized ? 'Initialized' : 'Not Initialized'}
              </span>
            </div>
            <div>
              <span style={{ color: status.programs?.nftMarketplace ? '#22c55e' : '#ef4444' }}>●</span>
              <span style={{ marginLeft: '0.5rem' }}>
                NFT Marketplace: {status.programs?.nftMarketplace ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div>
              <span style={{ color: status.programs?.snpArena ? '#22c55e' : '#ef4444' }}>●</span>
              <span style={{ marginLeft: '0.5rem' }}>
                SNP Arena: {status.programs?.snpArena ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        {/* Test Controls */}
        <div style={{ marginBottom: '2rem' }}>
          <button
            onClick={runProgramTests}
            disabled={!connected || testing}
            style={{
              background: '#22c55e',
              color: 'white',
              border: 'none',
              padding: '0.75rem 1.5rem',
              borderRadius: '6px',
              cursor: !connected || testing ? 'not-allowed' : 'pointer',
              opacity: !connected || testing ? 0.5 : 1,
              marginRight: '1rem'
            }}
          >
            {testing ? 'Running Tests...' : '🧪 Run Program Tests'}
          </button>
          <button
            onClick={clearLogs}
            style={{
              background: '#6b7280',
              color: 'white',
              border: 'none',
              padding: '0.75rem 1.5rem',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            🗑️ Clear Logs
          </button>
        </div>

        {/* Test Results */}
        {results.length > 0 && (
          <div style={{ 
            background: 'rgba(255, 255, 255, 0.05)', 
            padding: '1rem', 
            borderRadius: '8px', 
            marginBottom: '2rem' 
          }}>
            <h3>🧪 Test Results</h3>
            {results.map((result, index) => (
              <div key={index} style={{ 
                padding: '0.5rem', 
                margin: '0.5rem 0', 
                background: result.passed ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                border: `1px solid ${result.passed ? '#22c55e' : '#ef4444'}`,
                borderRadius: '4px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: result.passed ? '#22c55e' : '#ef4444' }}>
                    {result.passed ? '✅' : '❌'}
                  </span>
                  <strong>{result.test}</strong>
                </div>
                <div style={{ fontSize: '0.8rem', marginTop: '0.25rem', opacity: 0.8 }}>
                  <pre style={{ margin: 0 }}>{JSON.stringify(result.details, null, 2)}</pre>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Logs */}
        <div style={{ 
          background: '#000', 
          padding: '1rem', 
          borderRadius: '8px', 
          height: '300px', 
          overflow: 'auto',
          fontSize: '0.85rem',
          fontFamily: 'monospace'
        }}>
          <h4 style={{ margin: '0 0 1rem 0' }}>📋 Activity Logs</h4>
          {logs.length === 0 ? (
            <div style={{ color: '#666' }}>No logs yet. Click "Run Program Tests" to start testing.</div>
          ) : (
            logs.map((log, index) => (
              <div key={index} style={{ 
                color: log.type === 'error' ? '#ef4444' : log.type === 'success' ? '#22c55e' : '#fff',
                marginBottom: '0.25rem'
              }}>
                [{log.timestamp}] {log.message}
              </div>
            ))
          )}
        </div>
      </div>
    </Layout>
  );
}