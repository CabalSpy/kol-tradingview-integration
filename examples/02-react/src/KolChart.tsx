// src/KolChart.tsx
// Lightweight Charts + KOL avatar markers + cabalspy stream — one component.
// The `mint` prop is mandatory: only trades for that mint will be rendered.

import React, { useEffect, useRef } from 'react';
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type Time,
} from 'lightweight-charts';
import { useCabalspy } from './useCabalspy';
import { KolMarkerRenderer } from '../../../shared/kol-marker.js';

export interface KolChartCandle {
  time: number;  // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

interface KolChartProps {
  apiKey?: string;
  useMock?: boolean;
  mockUrl?: string;
  /** Mint address of the token whose chart this is.
   *  Only trades for THIS mint will appear as markers. Required. */
  mint: string;
  /** Initial OHLCV data. Replace with your real feed. */
  candles: KolChartCandle[];
}

export const KolChart: React.FC<KolChartProps> = ({
  apiKey, useMock = false, mockUrl, mint, candles,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const overlayContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const rendererRef = useRef<KolMarkerRenderer | null>(null);
  const candlesByTimeRef = useRef<Map<number, KolChartCandle>>(new Map());

  const { state, latestTrade, subscribe } = useCabalspy({ apiKey, useMock, mockUrl });

  // ─── Init chart, series, marker renderer (mount only) ─────
  useEffect(() => {
    if (!chartContainerRef.current || !overlayContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: chartContainerRef.current.clientHeight,
      layout: { background: { color: '#0d0e12' } as any, textColor: '#888' },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.04)' },
        horzLines: { color: 'rgba(255,255,255,0.04)' },
      },
      timeScale: { timeVisible: true, secondsVisible: false, borderColor: '#232631' },
      rightPriceScale: { borderColor: '#232631' },
    });

    const series = chart.addCandlestickSeries({
      upColor: '#1D9E75', downColor: '#E24B4A',
      borderUpColor: '#1D9E75', borderDownColor: '#E24B4A',
      wickUpColor: '#1D9E75', wickDownColor: '#E24B4A',
      priceFormat: { type: 'price', precision: 8, minMove: 0.00000001 },
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const renderer = new KolMarkerRenderer({
      overlayContainer: overlayContainerRef.current,
      mint,  // initial mint — updated via setMint() below
      coordinator: (time: number, price: number) => {
        const x = chart.timeScale().timeToCoordinate(time as Time);
        const candle = candlesByTimeRef.current.get(time) || nearestCandle(candlesByTimeRef.current, time);
        const refPrice = candle ? candle.high : price;
        const y = series.priceToCoordinate(refPrice);
        if (x === null || y === null) return null;
        return { x, y };
      },
      avatarOffsetPx: 36,
    });
    rendererRef.current = renderer;

    const reposition = () => renderer.repositionAll();
    chart.timeScale().subscribeVisibleTimeRangeChange(reposition);

    const ro = new ResizeObserver(() => {
      if (!chartContainerRef.current) return;
      chart.applyOptions({
        width: chartContainerRef.current.clientWidth,
        height: chartContainerRef.current.clientHeight,
      });
      reposition();
    });
    ro.observe(chartContainerRef.current);

    return () => {
      ro.disconnect();
      renderer.destroy();
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      rendererRef.current = null;
    };
  }, []);

  // ─── Update candles when prop changes ─────────────────────
  useEffect(() => {
    if (!seriesRef.current || !chartRef.current) return;
    seriesRef.current.setData(candles as CandlestickData[]);
    candlesByTimeRef.current = new Map(candles.map(c => [c.time, c]));
    chartRef.current.timeScale().fitContent();
  }, [candles]);

  // ─── Switch mint filter when prop changes ─────────────────
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setMint(mint);
      rendererRef.current.clear();
    }
  }, [mint]);

  // ─── Subscribe to '*' once we're connected ────────────────
  // Subscribing to '*' lets us serve any mint without a re-subscribe
  // round-trip when the user switches tokens. The renderer's mint
  // filter handles the filtering on the client side.
  useEffect(() => {
    if (state === 'connected') subscribe('*');
  }, [state, subscribe]);

  // ─── Add new trades — renderer's mint filter does the work ──
  useEffect(() => {
    if (latestTrade && rendererRef.current) {
      rendererRef.current.add(latestTrade);
    }
  }, [latestTrade]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={chartContainerRef} style={{ position: 'absolute', inset: 0 }} />
      <div
        ref={overlayContainerRef}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
      />
      <div style={{
        position: 'absolute', top: 12, right: 12,
        background: 'rgba(21,23,28,0.9)', padding: '6px 12px',
        borderRadius: 6, fontSize: 12, color: '#888',
        border: '1px solid #232631',
      }}>
        Status:{' '}
        <strong style={{ color: state === 'connected' ? '#1D9E75' : '#f59e0b' }}>{state}</strong>
        {' · '}
        <span style={{ fontFamily: 'monospace', fontSize: 11 }}>
          {mint.slice(0, 8)}…{mint.slice(-4)}
        </span>
      </div>
    </div>
  );
};

function nearestCandle(map: Map<number, KolChartCandle>, time: number) {
  let nearest: KolChartCandle | null = null;
  let minDelta = Infinity;
  for (const c of map.values()) {
    const d = Math.abs(c.time - time);
    if (d < minDelta) { minDelta = d; nearest = c; }
  }
  return nearest;
}
