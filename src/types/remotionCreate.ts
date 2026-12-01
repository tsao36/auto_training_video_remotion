export type RemotionNarrationMode = 'none' | 'tts' | 'provided-audio';

export interface RemotionCreateBrief {
  title: string;
  prompt: string;
  durationSeconds: number;
  width: number;
  height: number;
  fps: number;
  narration: RemotionNarrationMode;
  narrationScript?: string;
  style: string;
  caption: {
    enabled: boolean;
    fontSize: number;
    progressLine: false;
  };
  editableInputs: string[];
}

export type RemotionCreateJobStatus =
  | 'ready'
  | 'queued'
  | 'running'
  | 'done'
  | 'error'
  | 'cancelled';

export interface RemotionCreateJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: RemotionCreateJobStatus;
  brief: RemotionCreateBrief;
  briefPath: string;
  promptPath: string;
  projectDir: string;
  runnerConfigured: boolean;
  error?: string;
  output?: {
    projectDir?: string;
    studioUrl?: string;
    studioCommand?: string;
    compositionId?: string;
  };
}
