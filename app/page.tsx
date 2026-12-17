'use client';

import { useState, useRef } from 'react';

export default function Home() {
  // Initialize as string to match input value type and avoid TS errors
  const [numbersInput, setNumbersInput] = useState('');
  const [repeatCount, setRepeatCount] = useState('1'); 
  const [isBlasting, setIsBlasting] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [logs, setLogs] = useState<string[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  const addLog = (message: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev].slice(0, 50));
  };

  const startBlasting = async () => {
    if (isBlasting) return;

    // 1. Parse Numbers
    const numbers = numbersInput
      .split('\n')
      .map(n => n.trim())
      .filter(n => n && /^\+?[0-9\s-]{7,15}$/.test(n)); // Basic validation

    if (numbers.length === 0) {
      alert('Please enter valid phone numbers (one per line).');
      return;
    }

    // Parse repeat count safely
    const count = parseInt(repeatCount, 10);
    if (isNaN(count) || count < 1) {
      alert('Please enter a valid repeat count (integer >= 1).');
      return;
    }

    const totalCalls = numbers.length * count;

    setIsBlasting(true);
    setProgress({ current: 0, total: totalCalls });
    addLog(`Starting blast: ${numbers.length} numbers x ${count} repeats = ${totalCalls} total calls.`);

    abortControllerRef.current = new AbortController();
    const { signal } = abortControllerRef.current;

    // Concurrency Pool
    const CONCURRENCY = 5; // 5 simultaneous API calls
    let currentIndex = 0;

    const worker = async () => {
      while (currentIndex < totalCalls && !signal.aborted) {
        const globalIndex = currentIndex++;
        const numberIndex = globalIndex % numbers.length;
        const targetNumber = numbers[numberIndex];
        const round = Math.floor(globalIndex / numbers.length) + 1;

        try {
          const response = await fetch('/api/blast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone: targetNumber }),
            signal,
          });

          const data = await response.json();

          if (response.ok) {
            addLog(`✅ [Round ${round}] Called ${targetNumber} (ID: ${data.callId})`);
          } else {
            addLog(`❌ [Round ${round}] Failed ${targetNumber}: ${data.message}`);
          }
        } catch (error: any) {
          if (error.name !== 'AbortError') {
            addLog(`⚠️ Error for ${targetNumber}: ${error.message}`);
          }
        }

        // Update Progress
        setProgress({ current: globalIndex + 1, total: totalCalls });

        // Small delay to be nice to the API (100ms)
        await new Promise(r => setTimeout(r, 100));
      }
    };

    // Start N workers
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

    if (!signal.aborted) {
      addLog('🎉 Blasting complete!');
    } else {
      addLog('🛑 Blasting stopped by user.');
    }

    setIsBlasting(false);
  };

  const stopBlasting = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const progressPercent = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;

  // Helper to calculate total for display
  const detectedNumbers = numbersInput.split('\n').filter(n => n.trim()).length;
  const displayTotal = detectedNumbers * (parseInt(repeatCount, 10) || 1);

  return (
    <div className="min-h-screen bg-gray-900 text-white p-8 font-sans">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-2 text-blue-400">JusCall Auto-Blaster</h1>
        <p className="text-gray-400 mb-6">
          Automate missed calls and outbound blasts using your JusCall (juscall.global) account.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Numbers Input */}
          <div className="bg-gray-800 p-4 rounded-lg border border-gray-700">
            <label className="block mb-2 font-medium text-gray-300">
              Phone Numbers (One per line)
            </label>
            <textarea
              value={numbersInput}
              onChange={(e) => setNumbersInput(e.target.value)}
              className="w-full h-48 bg-gray-900 border border-gray-700 rounded p-2 text-sm font-mono text-green-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="+15551234567&#10;+15551234568&#10;+442071234567"
              disabled={isBlasting}
            />
            <div className="mt-2 text-sm text-gray-500">
              {detectedNumbers} numbers detected
            </div>
          </div>

          {/* Controls */}
          <div className="bg-gray-800 p-4 rounded-lg border border-gray-700 flex flex-col justify-between">
            <div>
              <label className="block mb-2 font-medium text-gray-300">
                Repeat Count (How many times to call each number)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={repeatCount}
                onChange={(e) => setRepeatCount(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded p-2 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={isBlasting}
              />
              <div className="mt-2 text-sm text-gray-500">
                Total Calls: {displayTotal}
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                onClick={startBlasting}
                disabled={isBlasting}
                className={`flex-1 py-3 px-4 rounded font-bold transition ${
                  isBlasting ? 'bg-gray-600 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isBlasting ? 'Blasting...' : 'Start Blasting'}
              </button>
              <button
                onClick={stopBlasting}
                disabled={!isBlasting}
                className={`py-3 px-4 rounded font-bold transition ${
                  isBlasting ? 'bg-red-600 hover:bg-red-700' : 'bg-gray-700 cursor-not-allowed'
                }`}
              >
                Stop
              </button>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 w-full bg-gray-700 rounded-full h-4 overflow-hidden">
              <div
                className="bg-green-500 h-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="text-center text-sm text-gray-400 mt-1">
              {progress.current} / {progress.total} calls processed
            </div>
          </div>
        </div>

        {/* Logs */}
        <div className="bg-black rounded-lg p-4 h-64 overflow-y-auto font-mono text-xs text-green-500 border border-gray-700">
          <div className="text-gray-400 mb-2 font-bold text-white">Console Logs</div>
          {logs.map((log, idx) => (
            <div key={idx} className="border-b border-gray-900 py-1">{log}</div>
          ))}
          {logs.length === 0 && <div className="text-gray-600 italic">Waiting for activity...</div>}
        </div>

        <div className="mt-6 text-xs text-gray-500 bg-gray-800 p-4 rounded-lg">
          <strong>⚠️ Important Notes:</strong>
          <ul className="list-disc list-inside space-y-1 mt-2">
            <li><strong>Rate Limits:</strong> JusCall may throttle requests if you send them too fast. The code uses a concurrency limit of 5 to prevent this.</li>
            <li><strong>Missed Call Behavior:</strong> The API initiates the call. To ensure it hangs up after a few seconds (creating a "missed call"), you should configure your JusCall Number to have an IVR Flow that plays nothing and hangs up after 10 seconds, or forwards to Voicemail.</li>
            <li><strong>Security:</strong> Ensure your `.env.local` file is not committed to GitHub.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
