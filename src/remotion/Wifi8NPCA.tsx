import React from 'react';
import {AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Audio, Video} from '@remotion/media';
import type {Caption} from '@remotion/captions';
import timeline from './npca-cues.json';
import {
  HighwayAnalogy,
  LabMonitorPanel,
  LatencyComparison,
  PALETTE,
  RadioContention,
} from './Wifi8NPCAViz';

const asset = (name: string) => staticFile(`wifi8-demo/tutorial/${name}`);

function LiveCalloutBadge({label, detail}: {label: string; detail: string}) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 24,
        left: 36,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '12px 22px',
        borderRadius: 14,
        background: 'rgba(15, 28, 46, 0.88)',
        border: '2px solid rgba(147, 197, 253, 0.45)',
        color: 'white',
        boxShadow: '0 12px 28px rgba(0,0,0,0.30)',
      }}
    >
      <div style={{width: 12, height: 12, borderRadius: 99, background: '#10b981'}} />
      <span style={{fontFamily: 'Consolas, monospace', fontSize: 22, fontWeight: 800, color: '#93c5fd'}}>
        {label}
      </span>
      <span style={{fontSize: 24, fontWeight: 700}}>{detail}</span>
    </div>
  );
}

function Focus({chapter, step}: {chapter: number; step: number}) {
  if (chapter === 0) {
    return step < 2 ? (
      <LabMonitorPanel
        state="busy-off"
        focus={step === 0 ? 'all' : 'pingNumber'}
        timestamp="1:22"
        metricBadge="49 ms"
        heading="Primary busy · NPCA off"
        note="Neighbor traffic fills the primary 80 MHz block, delaying packets."
      />
    ) : (
      <LabMonitorPanel
        state="busy-on"
        focus={step === 2 ? 'primary80' : 'pingNumber'}
        timestamp="1:52"
        metricBadge="2 ms"
        heading="Primary still busy · NPCA on"
        note="The red band remains, yet ping drops back to 2 ms via Row #7."
      />
    );
  }

  if (chapter === 1 || (chapter === 9 && step === 5)) {
    return <HighwayAnalogy step={step} />;
  }

  if (chapter === 2) {
    return <RadioContention step={step} />;
  }

  if (chapter === 3) {
    const cfg = [
      {focus: 'bandwidth' as const, heading: 'RX Bandwidth', metric: '160 MHz', note: 'The lab monitor displays the full 160 MHz link.'},
      {focus: 'bandwidth' as const, heading: '160 MHz Link', metric: '160 MHz', note: 'Two 80 MHz blocks make up this Wi-Fi 8 test link.'},
      {focus: 'rows' as const, heading: '8 × 20 MHz Rows', metric: '8 Rows', note: 'Each horizontal row represents one 20 MHz channel.'},
      {focus: 'primary80' as const, heading: 'Primary 80 MHz', metric: '#1 – #4', note: 'The lower four rows form the primary 80 MHz half.'},
      {focus: 'row3' as const, heading: 'Primary Channel', metric: 'Row #3', note: 'Row #3 is the normal point of access for contention.'},
      {focus: 'upper80' as const, heading: 'Upper 80 MHz', metric: '#5 – #8', note: 'The upper four rows form the secondary half of the link.'},
    ][step];
    return (
      <LabMonitorPanel
        state="baseline"
        focus={cfg.focus}
        timestamp="0:45"
        metricBadge={cfg.metric}
        heading={cfg.heading}
        note={cfg.note}
      />
    );
  }

  if (chapter === 4) {
    return step < 2 ? (
      <LabMonitorPanel
        state="baseline"
        focus="switch"
        timestamp="0:45"
        metricBadge="OFF"
        heading="NPCA Switch Off"
        note="Capable means the device supports NPCA, not that it is enabled."
      />
    ) : (
      <LabMonitorPanel
        state="baseline"
        focus={step < 4 ? 'ping' : 'pingNumber'}
        timestamp="0:45"
        metricBadge="2 ms"
        heading="Baseline Ping"
        note="Steady 2 ms round-trip time before neighbor load begins."
      />
    );
  }

  if (chapter === 5) {
    if (step === 2) {
      return (
        <LabMonitorPanel
          state="busy-off"
          focus="legend"
          timestamp="1:22"
          heading="Other Traffic"
          note="Red bars indicate airtime occupied by neighboring Wi-Fi traffic."
        />
      );
    }
    return (
      <LabMonitorPanel
        state="busy-off"
        focus={step >= 4 ? 'ping' : 'upper80'}
        timestamp="1:22"
        heading={step >= 4 ? 'Ping Fluctuates' : 'Upper Half Idle'}
        note={
          step >= 4
            ? 'Packets wait for the busy primary channel before transmitting.'
            : 'Rows #5–#8 stay gray and unused while the primary block fills.'
        }
      />
    );
  }

  if (chapter === 6) {
    if (step === 5) {
      return (
        <LabMonitorPanel
          state="busy-off"
          focus="upper80"
          timestamp="1:22"
          heading="Open Upper Half"
          note="Can the radio leverage those clear upper 20 MHz channels?"
        />
      );
    }
    const isSpike = step === 2 || step === 3;
    return (
      <LabMonitorPanel
        state="busy-off"
        focus={isSpike ? 'spike' : 'pingNumber'}
        timestamp="1:22"
        metricBadge={step === 3 ? '106 ms' : '49 ms'}
        heading={step === 3 ? 'Peak Crosses 100 ms' : 'Snapshot · Not Average'}
        note={
          step === 3
            ? 'An earlier sample on the same trace spiked to 106 ms.'
            : '49 ms is one single reading with NPCA off—samples vary widely.'
        }
      />
    );
  }

  if (chapter === 7) {
    const isRow3 = step === 4;
    return (
      <LabMonitorPanel
        state="busy-on"
        focus={step < 2 ? 'switch' : isRow3 ? 'row3' : 'row7'}
        timestamp="1:52"
        metricBadge={step < 2 ? 'ON' : isRow3 ? 'Row #3' : 'Row #7'}
        heading={
          step < 2
            ? 'NPCA Enabled'
            : isRow3
              ? 'Primary Stays Anchored'
              : 'Alternate Access Active'
        }
        note={
          step < 2
            ? 'The operator switches Non-Primary Channel Access on.'
            : isRow3
              ? 'Row #3 remains the primary anchor—it has not permanently moved.'
              : 'Row #7 in the upper 80 MHz block is marked for temporary access.'
        }
      />
    );
  }

  if (chapter === 8) {
    const isScale = step >= 4;
    return (
      <LabMonitorPanel
        state="busy-on"
        focus={
          step === 1
            ? 'primary80'
            : step === 2
              ? 'row7'
              : isScale
                ? 'scale'
                : 'pingNumber'
        }
        timestamp="1:52"
        metricBadge={isScale ? '0–5 ms' : '2 ms'}
        heading={isScale ? 'Y-Axis Rescaled' : 'Back to 2 ms'}
        note={
          isScale
            ? 'Compare millisecond values (2 vs 49), not visual peak height.'
            : 'Primary stays red while NPCA on Row #7 restores 2 ms ping.'
        }
      />
    );
  }

  return <LatencyComparison step={step} />;
}

function Lesson({
  chapter,
  title,
  children,
}: {
  chapter: number;
  title: string;
  children?: React.ReactNode;
}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cues: Caption[] = timeline[chapter];
  const now = (frame * 1000) / fps;
  const step = Math.max(0, cues.filter((cue) => cue.startMs <= now).length - 1);
  const cue = cues[step];

  return (
    <AbsoluteFill style={{background: PALETTE.bg, color: PALETTE.ink, fontFamily: 'Segoe UI, sans-serif'}}>
      {/* Top Chapter Header */}
      <div
        style={{
          height: 120,
          display: 'flex',
          alignItems: 'center',
          padding: '0 74px',
          background: 'white',
          borderBottom: `2px solid ${PALETTE.border}`,
          gap: 36,
        }}
      >
        <span style={{color: PALETTE.blue, fontSize: 32, fontWeight: 800, letterSpacing: 0.6}}>
          WI-FI 8 / NPCA
        </span>
        <span style={{fontSize: 46, fontWeight: 700, color: PALETTE.ink}}>{title}</span>
        <span
          style={{
            marginLeft: 'auto',
            fontFamily: 'Consolas, monospace',
            fontWeight: 800,
            fontSize: 30,
            color: PALETTE.blue,
          }}
        >
          {String(chapter + 1).padStart(2, '0')} / 10
        </span>
      </div>

      {/* Main Content Stage (1920 x 750) */}
      <div style={{position: 'absolute', top: 120, width: 1920, height: 750, overflow: 'hidden'}}>
        <Sequence from={step === 0 ? 0 : Math.ceil((cue.startMs * fps) / 1000)}>
          <Focus chapter={chapter} step={step} />
        </Sequence>
        {children}
      </div>

      {/* Bottom Accessible Caption Bar (60px, no progress/cue strips) */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          width: 1920,
          height: 210,
          background: PALETTE.ink,
          color: 'white',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <div
          style={{
            fontSize: 60,
            fontWeight: 600,
            lineHeight: 1.16,
            textAlign: 'center',
            width: 1680,
            textWrap: 'balance',
          }}
        >
          {now >= cue.startMs && now < cue.endMs ? cue.text : ''}
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function Wifi8NPCA() {
  const {fps} = useVideoConfig();
  const monitor = staticFile('wifi8-demo/segment-0107.mp4');
  const presenter = staticFile('wifi8-demo/segment-0103.mp4');
  const full = {width: 1920, height: 1080, position: 'absolute', top: -145} as const;

  return (
    <AbsoluteFill>
      {/* Single mastered track: KJ Formosa (en-US) + sidechain-ducked Lo-fi BGM from bgmusic/ */}
      <Audio src={asset('kj-formosa-mix.m4a')} />

      <Sequence name="The latency puzzle" durationInFrames={30 * fps}>
        <Lesson chapter={0} title="Non-Primary Channel Access">
          <Sequence from={19 * fps} durationInFrames={11 * fps}>
            <Video name="Presenter" muted src={presenter} trimBefore={8 * fps} style={{...full, top: -34}} />
            <LiveCalloutBadge label="LIVE DEMO" detail="Wi-Fi 8 NPCA Overview" />
          </Sequence>
        </Lesson>
      </Sequence>

      <Sequence name="Highway analogy" from={30 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={1} title="Two entrances, one highway">
          <Sequence durationInFrames={5 * fps}>
            <Video name="Presenter points to diagram" muted src={presenter} trimBefore={40 * fps} style={{...full, top: -44}} />
            <LiveCalloutBadge label="LIVE DEMO" detail="Highway Analogy Board" />
          </Sequence>
        </Lesson>
      </Sequence>

      <Sequence name="Contention" from={60 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={2} title="Why a clear channel can sit idle" />
      </Sequence>

      <Sequence name="Read the monitor" from={90 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={3} title="Find the primary channel">
          <Sequence durationInFrames={4 * fps}>
            <Video name="Monitor overview" muted src={monitor} trimBefore={25 * fps} style={full} />
            <LiveCalloutBadge label="LAB MONITOR" detail="160 MHz Bandwidth View" />
          </Sequence>
        </Lesson>
      </Sequence>

      <Sequence name="Baseline" from={120 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={4} title="Establish a baseline" />
      </Sequence>

      <Sequence name="Load" from={150 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={5} title="Watch the primary fill up">
          <Sequence durationInFrames={5 * fps}>
            <Video name="Traffic begins" muted src={monitor} trimBefore={62 * fps} style={full} />
            <LiveCalloutBadge label="LAB MONITOR" detail="Neighbor Load Begins (NPCA OFF)" />
          </Sequence>
        </Lesson>
      </Sequence>

      <Sequence name="Read the spike" from={180 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={6} title="Separate a spike from an average" />
      </Sequence>

      <Sequence name="Enable NPCA" from={210 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={7} title="Turn on NPCA">
          <Sequence durationInFrames={6 * fps}>
            <Video name="Switch toggle" muted src={monitor} trimBefore={91 * fps} style={full} />
            <LiveCalloutBadge label="LAB MONITOR" detail="Enabling NPCA Switch Live" />
          </Sequence>
        </Lesson>
      </Sequence>

      <Sequence name="Read the new scale" from={240 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={8} title="Check the result" />
      </Sequence>

      <Sequence name="Review" from={270 * fps} durationInFrames={30 * fps}>
        <Lesson chapter={9} title="What the demo shows" />
      </Sequence>
    </AbsoluteFill>
  );
}