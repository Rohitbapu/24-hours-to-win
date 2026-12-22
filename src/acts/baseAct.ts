import * as THREE from 'three';
import type {
  ActSnapshot,
  CandidateData,
  ColorGradeConfig,
  EndingId,
  HackathonTrack,
  QualityLevel,
} from '../core/types';
import type { CinematicCamera } from '../engine/camera';
import type { PhysicsWorld } from '../engine/physics';
import type { InteractionSystem } from '../systems/interaction';

export interface ActContext {
  renderer: THREE.WebGLRenderer;
  camera: CinematicCamera;
  rawCamera: THREE.PerspectiveCamera;
  setColorGrade: (cfg: ColorGradeConfig) => void;
  setCutsceneDOF: (enabled: boolean, focusDistance?: number) => void;
  setLetterbox: (enabled: boolean) => void;
  goToAct: (actId: number) => void;
  openDialogue: (nodeId: string, onComplete?: () => void) => void;
  openCustomDialogue: (node: {
    speaker: string;
    role: string;
    lines: string[];
    choices: { label: string; tag?: 'CLEAN' | 'RISKY' | 'SHORTCUT'; onPick: () => void }[];
  }) => void;
  showFlashback: (
    clue: { title: string; timestamp: string; speaker: string; caption: string; color: string; rootCause: string },
    onDone: () => void
  ) => void;
  openBugEncounter: (
    bugId: string,
    isMini: boolean,
    onReadSuccess: () => void,
    onAiPaste: () => void
  ) => void;
  openPhoneCallModal: (candidates: CandidateData[], onDone: (called: CandidateData[]) => void) => void;
  openTeamDraftModal: (
    candidates: CandidateData[],
    onComplete: (team: CandidateData[], reserve: CandidateData | null) => void
  ) => void;
  openRegistrationModal: (
    onSubmit: (data: { teamName: string; track: HackathonTrack }) => void
  ) => void;
  saveCheckpoint?: () => void;
  showEnding: (forcedId?: EndingId) => void;
  showToast: (text: string, tone?: 'info' | 'warn' | 'good' | 'bad') => void;
  showSubtitle: (speaker: string, text: string, duration?: number) => void;
  quality: QualityLevel;
}

export interface GameAct {
  readonly id: number;
  scene: THREE.Scene;
  physics: PhysicsWorld;
  interactions: InteractionSystem;
  init(ctx: ActContext): Promise<void>;
  onReady?(ctx: ActContext): void;
  update(dt: number, ctx: ActContext): void;
  getSnapshot(): ActSnapshot;
  dispose(): void;
}
