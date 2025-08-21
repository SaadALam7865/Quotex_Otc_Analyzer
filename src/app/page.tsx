"use client"; 
import React, { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Activity, Clock, Target, Zap } from "lucide-react";

// Types
type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};

type Signal = {
  direction: 'UP' | 'DOWN';
  confidence: number;
  expiry: string;
  reason: string;
};

// Finorix-style market data fetcher
class MarketDataService {
  private static instance: MarketDataService;
  private wsConnections: Map<string, WebSocket> = new Map();

  static getInstance(): MarketDataService {
    if (!MarketDataService.instance) {
      MarketDataService.instance = new MarketDataService();
    }
    return MarketDataService.instance;
  }

  // Simulate real-time Quotex OTC data
  async getOTCData(symbol: string): Promise<Candle[]> {
    // In real app, this would connect to Quotex/IQ Option API
    // For demo, generating realistic OTC data
    const basePrice = this.getBasePrice(symbol);
    const candles: Candle[] = [];
    const now = Math.floor(Date.now() / 1000);
    
    for (let i = 59; i >= 0; i--) {
      const time = now - (i * 60);
      const volatility = 0.0003 + Math.random() * 0.0005;
      const trend = Math.sin((now - time) / 3600) * 0.0001;
      
      const open = basePrice + trend + (Math.random() - 0.5) * volatility;
      const close = open + (Math.random() - 0.5) * volatility + trend * 0.5;
      const high = Math.max(open, close) + Math.random() * volatility * 0.5;
      const low = Math.min(open, close) - Math.random() * volatility * 0.5;
      
      candles.push({
        time,
        open: Number(open.toFixed(5)),
        high: Number(high.toFixed(5)),
        low: Number(low.toFixed(5)),
        close: Number(close.toFixed(5))
      });
    }
    
    return candles;
  }

  private getBasePrice(symbol: string): number {
    const prices: Record<string, number> = {
      'EUR/USD': 1.0892,
      'GBP/USD': 1.2654,
      'USD/JPY': 149.87,
      'AUD/USD': 0.6523,
      'USD/CAD': 1.3456,
      'NZD/USD': 0.5987
    };
    return prices[symbol] || 1.0000;
  }

  // Finorix AI Signal Generation
  generateSignal(candles: Candle[]): Signal {
    const recent = candles.slice(-10);
    const prices = recent.map(c => c.close);
    
    // Simple EMA calculation
    const ema5 = this.calculateEMA(prices, 5);
    const ema10 = this.calculateEMA(prices, 10);
    
    const currentPrice = prices[prices.length - 1];
    const prevPrice = prices[prices.length - 2];
    const momentum = (currentPrice - prevPrice) / prevPrice;
    
    // Signal logic (simplified Finorix algorithm)
    const bullishSignals = [
      ema5[ema5.length - 1] > ema10[ema10.length - 1], // EMA crossover
      momentum > 0.00001, // Positive momentum
      currentPrice > recent[recent.length - 3].close // Breaking resistance
    ].filter(Boolean).length;
    
    const bearishSignals = [
      ema5[ema5.length - 1] < ema10[ema10.length - 1],
      momentum < -0.00001,
      currentPrice < recent[recent.length - 3].close
    ].filter(Boolean).length;
    
    const direction: 'UP' | 'DOWN' = bullishSignals > bearishSignals ? 'UP' : 'DOWN';
    const confidence = Math.max(60, Math.min(95, 70 + Math.abs(bullishSignals - bearishSignals) * 8));
    
    const reasons = {
      UP: ['EMA Bullish Crossover', 'Strong Upward Momentum', 'Breaking Resistance Level'],
      DOWN: ['EMA Bearish Crossover', 'Strong Downward Momentum', 'Breaking Support Level']
    };
    
    return {
      direction,
      confidence: Math.round(confidence),
      expiry: this.getNextExpiryTime(),
      reason: reasons[direction][Math.floor(Math.random() * reasons[direction].length)]
    };
  }
  
  private calculateEMA(prices: number[], period: number): number[] {
    const k = 2 / (period + 1);
    const ema = [prices[0]];
    
    for (let i = 1; i < prices.length; i++) {
      ema.push(prices[i] * k + ema[i - 1] * (1 - k));
    }
    
    return ema;
  }
  
  private getNextExpiryTime(): string {
    const now = new Date();
    const next = new Date(now.getTime() + 60000); // Next minute
    return next.toLocaleTimeString('en-US', { 
      hour12: false, 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit' 
    });
  }
}

// Finorix Chart Component (minimal like original)
function FinorixChart({ candles, signal }: { candles: Candle[], signal: Signal | null }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || candles.length === 0) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Set canvas size
    canvas.width = 800;
    canvas.height = 300;
    
    // Clear canvas
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Calculate price range
    const prices = candles.flatMap(c => [c.high, c.low]);
    const maxPrice = Math.max(...prices);
    const minPrice = Math.min(...prices);
    const priceRange = maxPrice - minPrice || 0.001;
    
    const candleWidth = canvas.width / candles.length;
    
    // Draw candles
    candles.forEach((candle, i) => {
      const x = i * candleWidth + candleWidth / 2;
      const openY = ((maxPrice - candle.open) / priceRange) * canvas.height;
      const closeY = ((maxPrice - candle.close) / priceRange) * canvas.height;
      const highY = ((maxPrice - candle.high) / priceRange) * canvas.height;
      const lowY = ((maxPrice - candle.low) / priceRange) * canvas.height;
      
      const isBullish = candle.close > candle.open;
      ctx.strokeStyle = isBullish ? '#22c55e' : '#ef4444';
      ctx.fillStyle = isBullish ? '#22c55e' : '#ef4444';
      
      // Draw wick
      ctx.beginPath();
      ctx.moveTo(x, highY);
      ctx.lineTo(x, lowY);
      ctx.stroke();
      
      // Draw body
      const bodyHeight = Math.abs(closeY - openY) || 1;
      ctx.fillRect(x - candleWidth * 0.3, Math.min(openY, closeY), candleWidth * 0.6, bodyHeight);
    });
    
    // Draw signal arrow
    if (signal) {
      const lastCandle = candles[candles.length - 1];
      const x = (candles.length - 1) * candleWidth + candleWidth / 2;
      const y = signal.direction === 'UP' ? 
        ((maxPrice - lastCandle.low) / priceRange) * canvas.height + 20 :
        ((maxPrice - lastCandle.high) / priceRange) * canvas.height - 20;
      
      ctx.fillStyle = signal.direction === 'UP' ? '#22c55e' : '#ef4444';
      ctx.font = '20px Arial';
      ctx.fillText(signal.direction === 'UP' ? '▲' : '▼', x - 10, y);
    }
    
  }, [candles, signal]);
  
  return (
    <div className="bg-slate-900 rounded-lg p-4">
      <canvas 
        ref={canvasRef}
        className="w-full h-auto border border-slate-700 rounded"
        style={{ maxWidth: '100%', height: 'auto' }}
      />
    </div>
  );
}

// Main Finorix Component
export default function FinorixClone() {
  const [selectedPair, setSelectedPair] = useState('EUR/USD');
  const [candles, setCandles] = useState<Candle[]>([]);
  const [currentSignal, setCurrentSignal] = useState<Signal | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [isConnected, setIsConnected] = useState(false);
  
  const marketService = MarketDataService.getInstance();
  
  const otcPairs = [
    'EUR/USD', 'GBP/USD', 'USD/JPY', 
    'AUD/USD', 'USD/CAD', 'NZD/USD'
  ];
  
  // Load market data
  useEffect(() => {
    const loadData = async () => {
      setIsConnected(false);
      const data = await marketService.getOTCData(selectedPair);
      setCandles(data);
      setIsConnected(true);
    };
    
    loadData();
    const interval = setInterval(loadData, 5000); // Update every 5 seconds
    
    return () => clearInterval(interval);
  }, [selectedPair]);
  
  // Timer countdown
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const secondsLeft = 60 - now.getSeconds();
      setTimeLeft(secondsLeft);
    }, 1000);
    
    return () => clearInterval(timer);
  }, []);
  
  const analyzeMarket = async () => {
    if (candles.length === 0) return;
    
    setIsAnalyzing(true);
    
    // Simulate analysis time
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const signal = marketService.generateSignal(candles);
    setCurrentSignal(signal);
    setIsAnalyzing(false);
  };
  
  const currentPrice = candles[candles.length - 1]?.close || 0;
  const prevPrice = candles[candles.length - 2]?.close || currentPrice;
  const priceChange = currentPrice - prevPrice;
  const isUp = priceChange >= 0;
  
  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header - Finorix Style */}
      <div className="bg-slate-900 border-b border-slate-800 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-blue-400">⚡ FINORIX</h1>
            <Badge variant={isConnected ? "default" : "destructive"} className="text-xs">
              {isConnected ? "🟢 LIVE" : "🔴 CONNECTING"}
            </Badge>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-sm text-slate-400">Next Candle</div>
              <div className="text-lg font-mono">{String(timeLeft).padStart(2, '0')}s</div>
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto p-4 grid lg:grid-cols-4 gap-4">
        {/* Chart Section */}
        <div className="lg:col-span-3">
          <Card className="bg-slate-900 border-slate-800 h-full">
            <CardHeader className="border-b border-slate-800">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Select value={selectedPair} onValueChange={setSelectedPair}>
                    <SelectTrigger className="w-32 bg-slate-800 border-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {otcPairs.map(pair => (
                        <SelectItem key={pair} value={pair}>{pair}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  <Badge variant="outline" className="text-xs">OTC • 1M</Badge>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-2xl font-bold font-mono">{currentPrice.toFixed(5)}</div>
                    <div className={`text-sm flex items-center gap-1 ${isUp ? 'text-green-400' : 'text-red-400'}`}>
                      {isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {(priceChange * 10000).toFixed(1)} pips
                    </div>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <FinorixChart candles={candles} signal={currentSignal} />
            </CardContent>
          </Card>
        </div>
        
        {/* Signal Panel */}
        <div className="space-y-4">
          {/* Analysis Button */}
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4">
              <Button 
                onClick={analyzeMarket}
                disabled={isAnalyzing || !isConnected}
                className="w-full h-12 text-lg font-bold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              >
                {isAnalyzing ? (
                  <>
                    <Activity className="mr-2 h-5 w-5 animate-spin" />
                    ANALYZING...
                  </>
                ) : (
                  <>
                    <Zap className="mr-2 h-5 w-5" />
                    ANALYZE MARKET
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          
          {/* Signal Display */}
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader className="border-b border-slate-800 pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="h-5 w-5" />
                AI Signal
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {currentSignal ? (
                <div className="space-y-4">
                  {/* Direction */}
                  <div className="text-center">
                    <Badge 
                      className={`text-2xl px-6 py-3 font-bold ${
                        currentSignal.direction === 'UP' 
                          ? 'bg-green-600 hover:bg-green-700' 
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {currentSignal.direction === 'UP' ? '⬆️ CALL' : '⬇️ PUT'}
                    </Badge>
                  </div>
                  
                  {/* Signal Details */}
                  <div className="space-y-3 bg-slate-800 rounded-lg p-4">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Confidence:</span>
                      <span className="font-bold text-lg">{currentSignal.confidence}%</span>
                    </div>
                    
                    <div className="w-full bg-slate-700 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          currentSignal.confidence > 80 ? 'bg-green-500' : 
                          currentSignal.confidence > 70 ? 'bg-yellow-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${currentSignal.confidence}%` }}
                      />
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Expiry:</span>
                      <span className="font-mono">{currentSignal.expiry}</span>
                    </div>
                    
                    <div className="text-xs text-slate-400 mt-2">
                      <strong>Reason:</strong> {currentSignal.reason}
                    </div>
                  </div>
                  
                  {/* Recommendation */}
                  <div className={`p-3 rounded-lg text-center font-bold ${
                    currentSignal.confidence > 80 
                      ? 'bg-green-900/50 text-green-300' 
                      : currentSignal.confidence > 70
                      ? 'bg-yellow-900/50 text-yellow-300'
                      : 'bg-red-900/50 text-red-300'
                  }`}>
                    {currentSignal.confidence > 80 ? '✅ STRONG SIGNAL' : 
                     currentSignal.confidence > 70 ? '⚠️ MODERATE SIGNAL' : '❌ WEAK SIGNAL'}
                  </div>
                </div>
              ) : (
                <div className="text-center text-slate-400 py-8">
                  <Target className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Click <strong>ANALYZE MARKET</strong> to get AI signal</p>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* Market Status */}
          <Card className="bg-slate-900 border-slate-800">
            <CardContent className="p-4">
              <div className="flex items-center gap-3 text-sm">
                <Clock className="h-4 w-4 text-blue-400" />
                <div>
                  <div className="font-medium">Market Status</div>
                  <div className="text-slate-400">OTC Markets • 24/7 Trading</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      
      {/* Footer Disclaimer */}
      <div className="border-t border-slate-800 mt-8 p-4">
        <div className="max-w-7xl mx-auto text-center text-xs text-slate-500">
          ⚠️ <strong>Risk Warning:</strong> This is an educational tool. Real trading involves risk of loss. 
          Finorix signals are for analysis purpose only, not financial advice.
        </div>
      </div>
    </div>
  );
}