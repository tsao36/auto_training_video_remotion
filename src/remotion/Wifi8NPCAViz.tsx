import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';

export const PALETTE = {
  bg: '#eef3f8',
  surface: '#ffffff',
  surfaceSubtle: '#f5f8fc',
  ink: '#0f1c2e',
  muted: '#475569',
  border: '#cbd5e1',
  blue: '#074ac2',
  blueSoft: '#dbeafe',
  emerald: '#059669',
  emeraldSoft: '#d1fae5',
  red: '#dc2626',
  redSoft: '#fee2e2',
  amber: '#d97706',
  amberSoft: '#fef3c7',
  idle: '#e2e8f0',
};

export type MonitorFocus =
  | 'all'
  | 'bandwidth'
  | 'rows'
  | 'primary80'
  | 'row3'
  | 'upper80'
  | 'switch'
  | 'ping'
  | 'pingNumber'
  | 'legend'
  | 'spike'
  | 'row7'
  | 'scale';

export type MonitorState = 'baseline' | 'busy-off' | 'busy-on';

const BASELINE_TRACE = [2.1, 2.0, 1.9, 2.2, 2.0, 2.1, 1.8, 2.0, 2.1, 1.9, 2.0, 2.1, 2.0, 1.9, 2.0];
const BUSY_OFF_TRACE = [4, 12, 28, 19, 64, 106, 42, 31, 78, 54, 22, 68, 39, 57, 49];
const BUSY_ON_TRACE = [2.3, 2.1, 2.0, 2.4, 1.9, 2.1, 2.2, 2.0, 1.8, 2.1, 2.0, 2.2, 1.9, 2.1, 2.0];

function buildPolylinePoints(
  values: number[],
  maxY: number,
  x0: number,
  y0: number,
  width: number,
  height: number,
): {x: number; y: number; value: number}[] {
  return values.map((value, idx) => {
    const x = x0 + (idx / (values.length - 1)) * width;
    const clamped = Math.max(0, Math.min(maxY, value));
    const y = y0 + height - (clamped / maxY) * height;
    return {x, y, value};
  });
}

export const LabMonitorPanel: React.FC<{
  state: MonitorState;
  focus: MonitorFocus;
  timestamp: string;
  heading: string;
  metricBadge?: string;
  note: string;
}> = ({state, focus, timestamp, heading, metricBadge, note}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const enter = spring({frame, fps, config: {damping: 18, stiffness: 140}});
  const cardSlide = interpolate(enter, [0, 1], [18, 0]);
  const highlightPulse = 0.72 + 0.28 * Math.sin(frame * 0.16);

  const npcaOn = state === 'busy-on';
  const busyPrimary = state === 'busy-off' || state === 'busy-on';

  const traceValues =
    state === 'baseline' ? BASELINE_TRACE : state === 'busy-off' ? BUSY_OFF_TRACE : BUSY_ON_TRACE;
  const maxY = state === 'busy-off' ? 120 : 5;
  const currentPing = state === 'busy-off' ? 49 : 2;
  const pingColor = state === 'busy-off' ? PALETTE.red : npcaOn ? PALETTE.emerald : PALETTE.blue;

  const isSpectrumFocused =
    focus === 'all' ||
    focus === 'bandwidth' ||
    focus === 'rows' ||
    focus === 'primary80' ||
    focus === 'row3' ||
    focus === 'upper80' ||
    focus === 'switch' ||
    focus === 'legend' ||
    focus === 'row7';
  const isPingFocused =
    focus === 'all' || focus === 'ping' || focus === 'pingNumber' || focus === 'spike' || focus === 'scale';

  // SVG Ping chart geometry
  const chartW = 500;
  const chartH = 260;
  const padL = 62;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const pts = buildPolylinePoints(traceValues, maxY, padL, padT, plotW, plotH);
  const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
  const spikePt = pts[5]; // 106 ms peak
  const lastPt = pts[pts.length - 1];
  const yTicks = state === 'busy-off' ? [0, 30, 60, 90, 120] : [0, 1, 2, 3, 4, 5];

  const rows = [8, 7, 6, 5, 4, 3, 2, 1];

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '28px 64px',
        gap: 40,
      }}
    >
      {/* Left: Crisp Reconstructed Wi-Fi 8 Lab Monitor */}
      <div
        style={{
          width: 1250,
          height: 676,
          background: PALETTE.surface,
          borderRadius: 22,
          border: `2px solid ${PALETTE.border}`,
          boxShadow: '0 20px 50px rgba(15, 28, 46, 0.10)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Top Monitor Control Bar */}
        <div
          style={{
            height: 76,
            background: '#0f1c2e',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            padding: '0 28px',
            gap: 20,
          }}
        >
          <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: 99,
                background: npcaOn ? '#10b981' : busyPrimary ? '#ef4444' : '#38bdf8',
              }}
            />
            <span style={{fontSize: 24, fontWeight: 700, letterSpacing: 0.3}}>
              WI-FI 8 LAB MONITOR
            </span>
          </div>

          <div
            style={{
              padding: '6px 14px',
              borderRadius: 10,
              background: focus === 'bandwidth' ? '#1d4ed8' : 'rgba(255,255,255,0.10)',
              border:
                focus === 'bandwidth'
                  ? `3px solid #93c5fd`
                  : '1px solid rgba(255,255,255,0.15)',
              fontSize: 20,
              fontWeight: 700,
              fontFamily: 'Consolas, monospace',
            }}
          >
            RX BW: 160 MHz
          </div>

          {/* NPCA Toggle Switch */}
          <div
            style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '8px 16px',
              borderRadius: 12,
              background: focus === 'switch' ? 'rgba(59, 130, 246, 0.28)' : 'rgba(255,255,255,0.08)',
              outline: focus === 'switch' ? `4px solid #fbbf24` : 'none',
            }}
          >
            <span style={{fontSize: 20, fontWeight: 600, color: '#e2e8f0'}}>NPCA Capable</span>
            <div
              style={{
                width: 66,
                height: 34,
                borderRadius: 99,
                background: npcaOn ? PALETTE.emerald : '#64748b',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: npcaOn ? 'flex-end' : 'flex-start',
              }}
            >
              <div
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 99,
                  background: 'white',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
                }}
              />
            </div>
            <span
              style={{
                fontSize: 20,
                fontWeight: 800,
                fontFamily: 'Consolas, monospace',
                color: npcaOn ? '#6ee7b7' : '#cbd5e1',
                minWidth: 42,
              }}
            >
              {npcaOn ? 'ON' : 'OFF'}
            </span>
          </div>

          <div
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.12)',
              fontFamily: 'Consolas, monospace',
              fontSize: 18,
              color: '#93c5fd',
            }}
          >
            REF {timestamp}
          </div>
        </div>

        {/* Main Monitor Body: Spectrum (Left) + Ping Graph (Right) */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            padding: '22px 26px',
            gap: 24,
            background: PALETTE.surfaceSubtle,
          }}
        >
          {/* Spectrum Panel (8 x 20 MHz) */}
          <div
            style={{
              flex: 1.15,
              background: 'white',
              borderRadius: 16,
              border: `1.5px solid ${PALETTE.border}`,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              opacity: isSpectrumFocused ? 1 : 0.36,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <span style={{fontSize: 22, fontWeight: 750, color: PALETTE.ink}}>
                Channel Occupancy (8 × 20 MHz)
              </span>
              <span
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: PALETTE.blue,
                  fontFamily: 'Consolas, monospace',
                }}
              >
                160 MHz Link
              </span>
            </div>

            {/* Upper 80 MHz Group (#8-#5) */}
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 12,
                background:
                  focus === 'upper80'
                    ? 'rgba(7, 74, 194, 0.09)'
                    : focus === 'row7'
                      ? 'rgba(5, 150, 105, 0.07)'
                      : 'transparent',
                border:
                  focus === 'upper80'
                    ? `3px solid ${PALETTE.blue}`
                    : '2px dashed #cbd5e1',
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 750,
                  color: focus === 'upper80' ? PALETTE.blue : PALETTE.muted,
                  marginBottom: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>UPPER 80 MHz (Secondary Half)</span>
                <span>{npcaOn ? 'Row #7 NPCA Active' : 'Clear / Idle'}</span>
              </div>
              {rows.slice(0, 4).map((rowNum) => {
                const isRow7 = rowNum === 7;
                const highlightRow =
                  (focus === 'row7' && isRow7) || focus === 'rows' || focus === 'upper80';
                const pulseShift = ((frame * 3 + rowNum * 29) % 120) / 120;
                return (
                  <div
                    key={rowNum}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      height: 36,
                      marginBottom: rowNum === 5 ? 0 : 6,
                      padding: '0 8px',
                      borderRadius: 8,
                      background:
                        focus === 'row7' && isRow7
                          ? PALETTE.emeraldSoft
                          : 'transparent',
                      outline:
                        focus === 'row7' && isRow7
                          ? `3px solid ${PALETTE.emerald}`
                          : 'none',
                    }}
                  >
                    <div
                      style={{
                        width: 58,
                        fontFamily: 'Consolas, monospace',
                        fontSize: 18,
                        fontWeight: 800,
                        color: highlightRow ? PALETTE.ink : PALETTE.muted,
                      }}
                    >
                      #{rowNum}
                    </div>
                    <div
                      style={{
                        width: 82,
                        fontSize: 14,
                        fontWeight: 800,
                      }}
                    >
                      {isRow7 && npcaOn ? (
                        <span
                          style={{
                            background: PALETTE.emerald,
                            color: 'white',
                            padding: '3px 8px',
                            borderRadius: 6,
                          }}
                        >
                          NPCA
                        </span>
                      ) : (
                        <span style={{color: '#94a3b8'}}>20 MHz</span>
                      )}
                    </div>
                    <div
                      style={{
                        flex: 1,
                        height: 22,
                        borderRadius: 6,
                        background: PALETTE.idle,
                        position: 'relative',
                        overflow: 'hidden',
                      }}
                    >
                      {isRow7 && npcaOn ? (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                              opacity: 0.25,
                            }}
                          />
                          {[0, 0.28, 0.56, 0.82].map((offset, idx) => {
                            const leftPct = ((offset + pulseShift) % 1) * 86;
                            return (
                              <div
                                key={idx}
                                style={{
                                  position: 'absolute',
                                  top: 3,
                                  bottom: 3,
                                  left: `${leftPct}%`,
                                  width: '13%',
                                  borderRadius: 4,
                                  background: PALETTE.emerald,
                                }}
                              />
                            );
                          })}
                        </>
                      ) : (
                        <div
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: `${pulseShift * 70}%`,
                            width: '28%',
                            background:
                              'linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent)',
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Lower 80 MHz Group (#4-#1, Primary) */}
            <div
              style={{
                padding: '8px 10px',
                borderRadius: 12,
                background:
                  focus === 'primary80'
                    ? 'rgba(220, 38, 38, 0.08)'
                    : 'transparent',
                border:
                  focus === 'primary80'
                    ? `3px solid ${busyPrimary ? PALETTE.red : PALETTE.blue}`
                    : '2px solid #cbd5e1',
              }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 750,
                  color: busyPrimary ? PALETTE.red : PALETTE.blue,
                  marginBottom: 6,
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>LOWER 80 MHz (Primary Half)</span>
                <span>{busyPrimary ? 'Occupied by Other Traffic' : 'Normal Access'}</span>
              </div>
              {rows.slice(4).map((rowNum) => {
                const isRow3 = rowNum === 3;
                const highlightRow3 = focus === 'row3' && isRow3;
                const shimmer = ((frame * 2.5 + rowNum * 17) % 100) / 100;
                return (
                  <div
                    key={rowNum}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      height: 36,
                      marginBottom: rowNum === 1 ? 0 : 6,
                      padding: '0 8px',
                      borderRadius: 8,
                      background: highlightRow3 ? PALETTE.blueSoft : 'transparent',
                      outline: highlightRow3 ? `3px solid ${PALETTE.blue}` : 'none',
                    }}
                  >
                    <div
                      style={{
                        width: 58,
                        fontFamily: 'Consolas, monospace',
                        fontSize: 18,
                        fontWeight: 800,
                        color: PALETTE.ink,
                      }}
                    >
                      #{rowNum}
                    </div>
                    <div style={{width: 82, fontSize: 14, fontWeight: 800}}>
                      {isRow3 ? (
                        <span
                          style={{
                            background: PALETTE.blue,
                            color: 'white',
                            padding: '3px 8px',
                            borderRadius: 6,
                          }}
                        >
                          PRIMARY
                        </span>
                      ) : (
                        <span style={{color: '#94a3b8'}}>20 MHz</span>
                      )}
                    </div>
                    <div
                      style={{
                        flex: 1,
                        height: 22,
                        borderRadius: 6,
                        background: busyPrimary ? '#fecaca' : PALETTE.idle,
                        position: 'relative',
                        overflow: 'hidden',
                      }}
                    >
                      {busyPrimary ? (
                        <>
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              background:
                                'repeating-linear-gradient(90deg, #dc2626 0px, #dc2626 36px, #ef4444 36px, #ef4444 54px, #fca5a5 54px, #fca5a5 62px)',
                              transform: `translateX(${-shimmer * 62}px)`,
                              width: '130%',
                            }}
                          />
                        </>
                      ) : (
                        isRow3 && (
                          <div
                            style={{
                              position: 'absolute',
                              top: 3,
                              bottom: 3,
                              left: `${shimmer * 72}%`,
                              width: '22%',
                              borderRadius: 4,
                              background: PALETTE.blue,
                            }}
                          />
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Crisp Legend Row */}
            <div
              style={{
                marginTop: 'auto',
                paddingTop: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                padding: focus === 'legend' ? '8px 12px' : '10px 4px 0',
                borderRadius: 10,
                background: focus === 'legend' ? PALETTE.redSoft : 'transparent',
                outline: focus === 'legend' ? `3px solid ${PALETTE.red}` : 'none',
              }}
            >
              {[
                {color: PALETTE.red, label: 'Other traffic'},
                {color: PALETTE.blue, label: 'Primary link'},
                {color: PALETTE.emerald, label: 'NPCA alternate'},
                {color: PALETTE.idle, label: 'Idle spectrum'},
              ].map((item) => (
                <div
                  key={item.label}
                  style={{display: 'flex', alignItems: 'center', gap: 7, fontSize: 16, fontWeight: 700}}
                >
                  <span
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 4,
                      background: item.color,
                      border: '1px solid rgba(15,28,46,0.18)',
                    }}
                  />
                  <span style={{color: PALETTE.ink}}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Panel: Ping Trace & Rescaling Readout */}
          <div
            style={{
              flex: 0.95,
              background: 'white',
              borderRadius: 16,
              border: `1.5px solid ${PALETTE.border}`,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              opacity: isPingFocused ? 1 : 0.36,
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start'}}>
              <div>
                <div style={{fontSize: 20, fontWeight: 750, color: PALETTE.muted}}>
                  PING ROUND-TRIP TIME
                </div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    gap: 10,
                    marginTop: 6,
                    padding: focus === 'pingNumber' ? '4px 14px' : '4px 0',
                    borderRadius: 12,
                    background:
                      focus === 'pingNumber'
                        ? state === 'busy-off'
                          ? PALETTE.redSoft
                          : PALETTE.emeraldSoft
                        : 'transparent',
                    outline: focus === 'pingNumber' ? `3.5px solid ${pingColor}` : 'none',
                  }}
                >
                  <span
                    style={{
                      fontSize: 74,
                      fontWeight: 850,
                      lineHeight: 1,
                      color: pingColor,
                      fontFamily: 'Segoe UI, sans-serif',
                    }}
                  >
                    {currentPing}
                  </span>
                  <span style={{fontSize: 32, fontWeight: 750, color: pingColor}}>ms</span>
                </div>
              </div>

              <div
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  background:
                    focus === 'scale'
                      ? PALETTE.amberSoft
                      : state === 'busy-off'
                        ? PALETTE.redSoft
                        : PALETTE.blueSoft,
                  border:
                    focus === 'scale'
                      ? `3px solid ${PALETTE.amber}`
                      : `1.5px solid ${PALETTE.border}`,
                  textAlign: 'right',
                }}
              >
                <div style={{fontSize: 13, fontWeight: 800, color: PALETTE.muted}}>Y-AXIS SCALE</div>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 850,
                    fontFamily: 'Consolas, monospace',
                    color: focus === 'scale' ? '#92400e' : PALETTE.ink,
                  }}
                >
                  0 – {maxY} ms
                </div>
              </div>
            </div>

            {/* SVG Ping Chart */}
            <div style={{marginTop: 14, flex: 1, display: 'flex', alignItems: 'center'}}>
              <svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
                {/* Highlight Y-Axis region when focus === 'scale' */}
                {focus === 'scale' && (
                  <rect
                    x={4}
                    y={padT - 8}
                    width={54}
                    height={plotH + 16}
                    rx={8}
                    fill={PALETTE.amberSoft}
                    stroke={PALETTE.amber}
                    strokeWidth={3}
                  />
                )}

                {/* Horizontal Gridlines & Y-Axis Labels */}
                {yTicks.map((tick) => {
                  const y = padT + plotH - (tick / maxY) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeWidth={1.5}
                      />
                      <text
                        x={padL - 10}
                        y={y + 6}
                        textAnchor="end"
                        fontSize={16}
                        fontWeight={focus === 'scale' ? 800 : 650}
                        fontFamily="Consolas, monospace"
                        fill={focus === 'scale' ? '#92400e' : PALETTE.muted}
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {/* 100 ms threshold line when busy-off */}
                {state === 'busy-off' && (
                  <g>
                    <line
                      x1={padL}
                      y1={padT + plotH - (100 / maxY) * plotH}
                      x2={padL + plotW}
                      y2={padT + plotH - (100 / maxY) * plotH}
                      stroke={PALETTE.amber}
                      strokeWidth={2}
                      strokeDasharray="6 6"
                    />
                    <text
                      x={padL + plotW - 4}
                      y={padT + plotH - (100 / maxY) * plotH - 6}
                      textAnchor="end"
                      fontSize={14}
                      fontWeight={800}
                      fill={PALETTE.amber}
                    >
                      100 ms threshold
                    </text>
                  </g>
                )}

                {/* Area Fill */}
                <path d={areaD} fill={pingColor} fillOpacity={0.12} />

                {/* Main Trace Line */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={pingColor}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Spike Callout (106 ms) */}
                {state === 'busy-off' && (
                  <g opacity={focus === 'spike' ? 1 : 0.72}>
                    <circle
                      cx={spikePt.x}
                      cy={spikePt.y}
                      r={focus === 'spike' ? 9 : 6}
                      fill={PALETTE.amber}
                      stroke="white"
                      strokeWidth={2.5}
                    />
                    <rect
                      x={spikePt.x + 12}
                      y={spikePt.y - 20}
                      width={92}
                      height={30}
                      rx={8}
                      fill={focus === 'spike' ? PALETTE.amber : '#fef3c7'}
                    />
                    <text
                      x={spikePt.x + 58}
                      y={spikePt.y}
                      textAnchor="middle"
                      fontSize={16}
                      fontWeight={800}
                      fontFamily="Consolas, monospace"
                      fill={focus === 'spike' ? 'white' : '#92400e'}
                    >
                      106 ms
                    </text>
                  </g>
                )}

                {/* Current Sample Marker */}
                <circle
                  cx={lastPt.x}
                  cy={lastPt.y}
                  r={8 + highlightPulse * 3}
                  fill={pingColor}
                  fillOpacity={0.22}
                />
                <circle
                  cx={lastPt.x}
                  cy={lastPt.y}
                  r={7}
                  fill={pingColor}
                  stroke="white"
                  strokeWidth={2.5}
                />

                {/* X-Axis label */}
                <text
                  x={padL + plotW / 2}
                  y={chartH - 6}
                  textAnchor="middle"
                  fontSize={15}
                  fontWeight={700}
                  fill={PALETTE.muted}
                >
                  Recent Ping Samples (Time →)
                </text>
              </svg>
            </div>

            {/* Bottom Status Pill */}
            <div
              style={{
                marginTop: 8,
                padding: '10px 14px',
                borderRadius: 10,
                background:
                  state === 'busy-off'
                    ? PALETTE.redSoft
                    : npcaOn
                      ? PALETTE.emeraldSoft
                      : PALETTE.blueSoft,
                color:
                  state === 'busy-off'
                    ? '#991b1b'
                    : npcaOn
                      ? '#065f46'
                      : '#1e3a8a',
                fontSize: 17,
                fontWeight: 700,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>
                {state === 'baseline'
                  ? 'Baseline: Low latency on clear primary'
                  : state === 'busy-off'
                    ? 'Primary congested · Packets wait'
                    : 'NPCA active · Bypassing primary wait'}
              </span>
              <span style={{fontFamily: 'Consolas, monospace'}}>{timestamp}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Crisp Editorial Callout Panel */}
      <div
        style={{
          width: 500,
          transform: `translateY(${cardSlide}px)`,
          opacity: enter,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignSelf: 'flex-start',
            padding: '8px 16px',
            borderRadius: 99,
            background: PALETTE.blueSoft,
            color: PALETTE.blue,
            fontFamily: 'Consolas, monospace',
            fontSize: 22,
            fontWeight: 800,
          }}
        >
          DATA FOCUS · {timestamp}
        </div>

        {metricBadge && (
          <div
            style={{
              fontSize: 112,
              lineHeight: 0.98,
              fontWeight: 850,
              color: state === 'busy-off' && metricBadge.includes('49') ? PALETTE.red : npcaOn && metricBadge.includes('2') ? PALETTE.emerald : PALETTE.ink,
              letterSpacing: -2,
            }}
          >
            {metricBadge}
          </div>
        )}

        <div
          style={{
            fontSize: metricBadge ? 44 : 62,
            lineHeight: 1.08,
            fontWeight: 800,
            color: PALETTE.ink,
          }}
        >
          {heading}
        </div>

        <div
          style={{
            fontSize: 34,
            lineHeight: 1.32,
            color: PALETTE.muted,
            fontWeight: 500,
          }}
        >
          {note}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const HighwayAnalogy: React.FC<{step: number}> = ({step}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const enter = spring({frame, fps, config: {damping: 18, stiffness: 120}});

  const focusLeft = step < 3;
  const focusRight = step === 3 || step === 4;
  const showBoth = step >= 5;

  const carProgress = (frame * 0.018) % 1;

  const renderCard = (isNpca: boolean, active: boolean) => {
    const accent = isNpca ? PALETTE.emerald : PALETTE.red;
    return (
      <div
        style={{
          flex: 1,
          background: 'white',
          borderRadius: 24,
          border: `3.5px solid ${active ? accent : PALETTE.border}`,
          boxShadow: active
            ? `0 24px 56px ${isNpca ? 'rgba(5,150,105,0.18)' : 'rgba(220,38,38,0.16)'}`
            : '0 10px 26px rgba(15,28,46,0.06)',
          opacity: active || showBoth ? 1 : 0.38,
          transform: `scale(${active && !showBoth ? 1.015 : 0.99})`,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span
            style={{
              padding: '6px 14px',
              borderRadius: 99,
              background: isNpca ? PALETTE.emeraldSoft : PALETTE.redSoft,
              color: accent,
              fontSize: 20,
              fontWeight: 800,
              fontFamily: 'Consolas, monospace',
            }}
          >
            {isNpca ? 'WI-FI 8 · NPCA ON' : 'TRADITIONAL · SINGLE RAMP'}
          </span>
          <span style={{fontSize: 22, fontWeight: 700, color: PALETTE.muted}}>
            {isNpca ? '2nd Temporary Entrance' : '1 Primary Entrance'}
          </span>
        </div>

        <div style={{fontSize: 38, fontWeight: 800, color: PALETTE.ink}}>
          {isNpca ? 'Blue cars bypass the queue' : 'Open lanes sit unused'}
        </div>

        <svg width={800} height={360} viewBox="0 0 800 360" style={{width: '100%', height: 'auto'}}>
          {/* Highway Asphalt */}
          <rect x={20} y={40} width={760} height={210} rx={16} fill="#1e293b" />
          {/* Lane Dividers */}
          {[92, 145, 198].map((y) => (
            <line
              key={y}
              x1={40}
              y1={y}
              x2={760}
              y2={y}
              stroke="#94a3b8"
              strokeWidth={3}
              strokeDasharray="24 18"
            />
          ))}

          {/* Open Lanes Label */}
          <text x={540} y={76} fontSize={20} fontWeight={700} fill="#93c5fd">
            UPPER LANES (CLEAR)
          </text>

          {/* Primary Entrance Ramp (Bottom Left) */}
          <path d="M 110 340 L 180 250 L 250 250 L 185 340 Z" fill="#334155" />
          <text x={32} y={335} fontSize={18} fontWeight={800} fill={PALETTE.red}>
            PRIMARY RAMP
          </text>

          {/* Red Bottleneck Block on Primary Ramp */}
          <rect x={165} y={214} width={96} height={36} rx={8} fill={PALETTE.red} />
          <text x={213} y={238} textAnchor="middle" fontSize={16} fontWeight={800} fill="white">
            BUSY
          </text>

          {/* Queued Cars waiting on Primary Ramp */}
          {[0, 1, 2].map((i) => (
            <rect
              key={i}
              x={145 - i * 18}
              y={266 + i * 24}
              width={48}
              height={20}
              rx={6}
              fill={isNpca ? '#94a3b8' : '#f87171'}
              stroke="white"
              strokeWidth={2}
            />
          ))}

          {/* NPCA Temporary Entrance Ramp (Right Side) */}
          {isNpca && (
            <g>
              <path d="M 410 340 L 470 250 L 540 250 L 480 340 Z" fill="#065f46" />
              <rect x={448} y={258} width={144} height={30} rx={8} fill={PALETTE.emerald} />
              <text x={520} y={279} textAnchor="middle" fontSize={16} fontWeight={800} fill="white">
                NPCA TEMP RAMP
              </text>

              {/* Animated Blue Cars Merging smoothly onto Open Upper Lanes */}
              {[0, 0.35, 0.7].map((offset, idx) => {
                const t = (carProgress + offset) % 1;
                const cx = t < 0.3 ? interpolate(t, [0, 0.3], [440, 505]) : interpolate(t, [0.3, 1], [505, 735]);
                const cy = t < 0.3 ? interpolate(t, [0, 0.3], [315, 110]) : 110;
                return (
                  <g key={idx}>
                    <rect
                      x={cx - 26}
                      y={cy - 12}
                      width={52}
                      height={24}
                      rx={8}
                      fill="#2563eb"
                      stroke="#bfdbfe"
                      strokeWidth={2.5}
                    />
                  </g>
                );
              })}
            </g>
          )}
        </svg>

        <div style={{fontSize: 25, color: PALETTE.muted, fontWeight: 600}}>
          {isNpca
            ? 'Same highway width — a second entrance unlocks the clear upper lanes.'
            : 'Every packet queues at the single primary entrance even when other lanes are empty.'}
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        padding: '32px 64px',
        gap: 36,
        opacity: enter,
      }}
    >
      {renderCard(false, focusLeft)}
      {renderCard(true, focusRight)}
    </AbsoluteFill>
  );
};

export const RadioContention: React.FC<{step: number}> = ({step}) => {
  const frame = useCurrentFrame();
  const headings = [
    'One normal entry point',
    'Listen before transmitting',
    'A neighbor is transmitting',
    'The packet waits',
    'A temporary alternative',
    'Contend on the alternate',
  ];

  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: '0 120px'}}>
      <div style={{fontSize: 64, fontWeight: 800, color: PALETTE.ink, marginBottom: 38}}>
        {headings[step] || headings[0]}
      </div>

      {[7, 3].map((row) => {
        const busy = row === 3 && step >= 2;
        const target = row === 7 && step >= 4;
        const badgeX = interpolate(frame, [0, 95], [22, 690], {extrapolateRight: 'clamp'});
        return (
          <div
            key={row}
            style={{
              display: 'flex',
              alignItems: 'center',
              height: 174,
              borderTop: `2px solid ${PALETTE.border}`,
              padding: '0 12px',
            }}
          >
            <div style={{width: 390}}>
              <div style={{fontSize: 38, fontWeight: 800, color: PALETTE.ink}}>
                {row === 3 ? 'Primary Channel' : 'Non-Primary Channel'}
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontFamily: 'Consolas, monospace',
                  color: PALETTE.muted,
                  marginTop: 6,
                }}
              >
                20 MHz · Row #{row}
              </div>
            </div>

            <div
              style={{
                width: 920,
                height: 102,
                borderRadius: 16,
                background: busy ? PALETTE.red : target ? PALETTE.emeraldSoft : '#dce6f2',
                border: target ? `3px solid ${PALETTE.emerald}` : 'none',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              {(target || (row === 3 && step < 2)) && (
                <div
                  style={{
                    position: 'absolute',
                    top: 15,
                    left: badgeX,
                    padding: '14px 30px',
                    borderRadius: 12,
                    fontSize: 32,
                    color: 'white',
                    background: target ? PALETTE.emerald : PALETTE.blue,
                    fontWeight: 800,
                    boxShadow: '0 8px 20px rgba(15,28,46,0.20)',
                  }}
                >
                  {step === 5 ? 'Packet' : 'Listen'}
                </div>
              )}
              {busy && (
                <div
                  style={{
                    color: 'white',
                    fontSize: 36,
                    fontWeight: 800,
                    textAlign: 'center',
                    lineHeight: '102px',
                  }}
                >
                  Neighbor traffic occupying primary
                </div>
              )}
            </div>

            <div
              style={{
                fontSize: 34,
                marginLeft: 36,
                fontWeight: 800,
                color: busy ? PALETTE.red : target ? PALETTE.emerald : PALETTE.blue,
              }}
            >
              {busy ? 'Busy' : target ? 'NPCA' : row === 3 ? 'Primary' : 'Clear'}
            </div>
          </div>
        );
      })}

      <div style={{fontSize: 28, color: PALETTE.muted, marginTop: 30, fontWeight: 600}}>
        Schematic · Two selected 20 MHz rows of the 160 MHz Wi-Fi 8 link
      </div>
    </AbsoluteFill>
  );
};

export const LatencyComparison: React.FC<{step: number}> = ({step}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const readings = [
    ['0:45', 'Baseline (Primary clear)', 2, PALETTE.blue],
    ['1:22', 'Busy · NPCA OFF', 49, PALETTE.red],
    ['1:52', 'Busy · NPCA ON', 2, PALETTE.emerald],
  ] as const;

  return (
    <AbsoluteFill style={{justifyContent: 'center', padding: '0 100px'}}>
      <div style={{fontSize: 54, fontWeight: 800, color: PALETTE.ink, marginBottom: 38}}>
        Ping Latency · Three Lab Snapshots (Common Scale)
      </div>

      {readings.map(([time, label, ms, color], index) => {
        const active = step === index + 1;
        const grow = spring({frame: Math.max(0, frame - index * 5), fps, config: {damping: 18}});
        return (
          <div
            key={time}
            style={{
              display: 'flex',
              alignItems: 'center',
              height: 146,
              padding: '0 24px',
              borderRadius: 16,
              borderTop: `2px solid ${PALETTE.border}`,
              background: active ? 'white' : 'transparent',
              boxShadow: active ? '0 12px 30px rgba(15,28,46,0.08)' : 'none',
            }}
          >
            <div style={{width: 150, fontFamily: 'Consolas, monospace', fontSize: 34, color: PALETTE.muted}}>
              {time}
            </div>
            <div style={{width: 530, fontSize: 44, fontWeight: 750, color: PALETTE.ink}}>{label}</div>
            <div
              style={{
                background: color,
                width: Math.max(32, ms * 16 * grow),
                height: 60,
                borderRadius: 12,
              }}
            />
            <div style={{marginLeft: 28, color, fontSize: 58, fontWeight: 850}}>{ms} ms</div>
          </div>
        );
      })}

      <div style={{marginTop: 32, fontSize: 30, color: PALETTE.muted, fontWeight: 600}}>
        Source recording 0107 · Individual snapshot readings, not averages or guaranteed performance
      </div>
    </AbsoluteFill>
  );
};
