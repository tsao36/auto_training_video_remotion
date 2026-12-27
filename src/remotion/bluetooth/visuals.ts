import type React from 'react';
import {AspectsMap, Coexistence, DualModeArch, FamilySplit, Modulation, ModeCompat, RangePower, SpectrumClassic, SpectrumLE, Timeline, TitleHero} from './diagrams-a';
import {
  AdvertisingLE,
  BatteryLife,
  ClassicPowerModes,
  ConnectionEvents,
  DiscoveryClassic,
  DutyCycle,
  ExtendedAdv,
  PowerCalc,
  RolesStates,
  Throughput,
  Topology,
  Tradeoff,
} from './diagrams-b';
import {
  AudioCompare,
  Decision,
  Developer,
  GattTree,
  NewFeatures,
  Outro,
  Privacy,
  ProfileMigration,
  Scorecard,
  Security,
  Stacks,
  UseCases,
} from './diagrams-c';
import type {StagePresetName} from './Stage3D';

/**
 * hero  – 3D stage fills the frame, text overlays it.
 * split – 3D stage on the left, diagram panel on the right.
 * wide  – full-width diagram; the 3D stage dims behind it.
 */
export type VisualLayout = 'hero' | 'split' | 'wide';

export const VISUALS: Record<string, {Component: React.FC; layout: VisualLayout; stage: StagePresetName}> = {
  'title-hero': {Component: TitleHero, layout: 'hero', stage: 'hero'},
  timeline: {Component: Timeline, layout: 'split', stage: 'classicPair'},
  'family-split': {Component: FamilySplit, layout: 'split', stage: 'dual'},
  'mode-compat': {Component: ModeCompat, layout: 'split', stage: 'dual'},
  'dual-mode-arch': {Component: DualModeArch, layout: 'split', stage: 'chip'},
  'aspects-map': {Component: AspectsMap, layout: 'wide', stage: 'hero'},
  'spectrum-classic': {Component: SpectrumClassic, layout: 'split', stage: 'classicPair'},
  'spectrum-le': {Component: SpectrumLE, layout: 'split', stage: 'lePair'},
  modulation: {Component: Modulation, layout: 'split', stage: 'dual'},
  'range-power': {Component: RangePower, layout: 'split', stage: 'broadcast'},
  coexistence: {Component: Coexistence, layout: 'split', stage: 'coexist'},
  'discovery-classic': {Component: DiscoveryClassic, layout: 'split', stage: 'classicPair'},
  'advertising-le': {Component: AdvertisingLE, layout: 'split', stage: 'broadcast'},
  'extended-adv': {Component: ExtendedAdv, layout: 'split', stage: 'broadcast'},
  'connection-events': {Component: ConnectionEvents, layout: 'split', stage: 'dual'},
  'roles-states': {Component: RolesStates, layout: 'split', stage: 'lePair'},
  topology: {Component: Topology, layout: 'split', stage: 'piconet'},
  'duty-cycle': {Component: DutyCycle, layout: 'split', stage: 'dual'},
  'classic-power-modes': {Component: ClassicPowerModes, layout: 'split', stage: 'laptop'},
  'battery-life': {Component: BatteryLife, layout: 'split', stage: 'battery'},
  'power-calc': {Component: PowerCalc, layout: 'split', stage: 'battery'},
  throughput: {Component: Throughput, layout: 'split', stage: 'dual'},
  tradeoff: {Component: Tradeoff, layout: 'split', stage: 'lePair'},
  stacks: {Component: Stacks, layout: 'split', stage: 'chip'},
  'gatt-tree': {Component: GattTree, layout: 'split', stage: 'lePair'},
  'profile-migration': {Component: ProfileMigration, layout: 'split', stage: 'laptop'},
  audio: {Component: AudioCompare, layout: 'split', stage: 'audio'},
  security: {Component: Security, layout: 'split', stage: 'dual'},
  privacy: {Component: Privacy, layout: 'split', stage: 'broadcast'},
  'use-cases': {Component: UseCases, layout: 'split', stage: 'piconet'},
  'new-features': {Component: NewFeatures, layout: 'split', stage: 'mesh'},
  decision: {Component: Decision, layout: 'split', stage: 'dual'},
  developer: {Component: Developer, layout: 'split', stage: 'laptop'},
  scorecard: {Component: Scorecard, layout: 'wide', stage: 'hero'},
  outro: {Component: Outro, layout: 'hero', stage: 'hero'},
};
