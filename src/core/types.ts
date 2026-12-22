export type QualityLevel = 'low' | 'medium' | 'high';

export type EndingId = 'win' | 'lucky' | 'machine' | 'lose' | 'missed_reg';

export type HackathonTrack = 'AI & Agents' | 'Smart Campus' | 'FinTech' | 'Open Innovation';

export type ProjectScope = 'mvp' | 'balanced' | 'ambitious';

export type PhoneStatus = 'free' | 'busy' | 'unsure' | 'no_answer';

export interface GameSettings {
  quality: QualityLevel;
  muted: boolean;
  volume: number;
  subtitles: boolean;
  cameraSensitivity: number;
}

export interface CandidateSkills {
  code: number; // 0..10
  design: number; // 0..10
  pitch: number; // 0..10
  reliability: number; // 0..10
}

export interface HeroProfile {
  id: string;
  name: string;
  role: string;
  year: string;
  portrait: string;
  initials: string;
  color: string;
  secondaryColor: string;
  greeting: string;
}

export interface CandidateData {
  id: string;
  name: string;
  role: string;
  year: string;
  skills: CandidateSkills;
  strength: string;
  pastEvents: string[];
  hiddenTraitTitle: string;
  hiddenTrait: string;
  phoneStatus: PhoneStatus;
  availabilityLabel: string;
  callReply: string;
  greeting: string;
  portrait: string | null;
  initials: string;
  color: string;
  secondaryColor: string;
  preferredTrack: HackathonTrack;
}

export interface CandidatesFileData {
  hero: HeroProfile;
  candidates: CandidateData[];
}

export interface ChoiceEffect {
  timeDelta?: number;
  /** Alias for energyDelta (kept for full backwards compatibility). */
  staminaDelta?: number;
  energyDelta?: number;
  moraleDelta?: number;
  stabilityDelta?: number;
  innovationDelta?: number;
  presentationDelta?: number;
  skillCoverageDelta?: number;
  addItem?: string;
  addShortcut?: string;
  setProblemStatement?: string;
  setTechStack?: string;
  setScope?: ProjectScope;
  callReserve?: boolean;
  costNote?: string;
  setFlags?: Record<string, boolean | string | number | undefined>;
}

export interface ChoiceLogEntry {
  id: string;
  act: number;
  speaker: string;
  label: string;
  tag?: 'CLEAN' | 'RISKY' | 'SHORTCUT';
  timeStr: string;
  impactSummary: string;
  costNote?: string;
}

export interface DialogueChoice {
  id?: string;
  label: string;
  tag?: 'CLEAN' | 'RISKY' | 'SHORTCUT';
  next?: string | null;
  costNote?: string;
  effects?: ChoiceEffect;
}

export interface DialogueNode {
  id?: string;
  speaker: string;
  role: string;
  emotion?: string;
  voiceFile?: string;
  lipsyncFile?: string;
  lines: string[];
  choices?: DialogueChoice[];
}

export interface PhoneMessage {
  id: string;
  trigger: string;
  sender: string;
  time: string;
  text: string;
}

export interface DeliveredPhoneMessage extends PhoneMessage {
  read: boolean;
}

export interface ProblemStatementData {
  id: string;
  title: string;
  track: HackathonTrack;
  tagline: string;
  difficulty: 'Focused' | 'Balanced' | 'Hard';
  innovationBonus: number;
  stabilityRisk: number;
  description: string;
  echoLink: string;
}

export interface EchoClueData {
  id: string;
  title: string;
  location: string;
  timestamp: string;
  color: string;
  speaker: string;
  caption: string;
  rootCause: string;
  problemStatementId?: string;
  recommendedTrack?: HackathonTrack;
}

export interface BugCodeLine {
  num: number;
  code: string;
}

export interface BugOption {
  label: string;
  correct: boolean;
  feedback: string;
}

export interface BugPuzzleData {
  id: string;
  district: string;
  name: string;
  errorCode: string;
  color: string;
  crisisType?: string;
  aiFixComment: string;
  aiFixStabilityCost: number;
  readCodeReward: number;
  prompt: string;
  codeLines: BugCodeLine[];
  question: string;
  options: BugOption[];
}

export interface DemoStepOption {
  label: string;
  stabilityDelta: number;
  moraleDelta?: number;
  innovationDelta?: number;
  presentationDelta?: number;
  success: boolean;
}

export interface DemoStepData {
  id: string;
  title: string;
  judgeName?: string;
  judgeRole?: string;
  judgeType?: 'technical' | 'business' | 'strict';
  judgeLine: string;
  shortcutFlag: string;
  bugKey: string;
  glitchTitle: string;
  recoverOptions: DemoStepOption[];
}

export interface ActMeta {
  id: number;
  code: string;
  title: string;
  location: string;
  clockStart: string;
  timeBudgetMinutes: number;
  loadingTip: string;
}

export interface EndingData {
  id: EndingId;
  badge: string;
  title: string;
  subtitle: string;
  body: string;
}

export interface StoryData {
  title: string;
  subtitle: string;
  tagline: string;
  demoTimeLabel: string;
  acts: ActMeta[];
  endings: Record<EndingId, EndingData>;
}

export interface MinimapZone {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  label?: string;
}

export interface MinimapMarker {
  id: string;
  x: number;
  z: number;
  color: string;
  label: string;
  kind: 'objective' | 'npc' | 'clue' | 'bug' | 'portal' | 'item';
  pulse?: boolean;
}

export interface ColorGradeConfig {
  saturation: number;
  hue: number;
  brightness: number;
  contrast: number;
  vignetteDarkness: number;
  vignetteOffset: number;
  bloomIntensity: number;
  bloomThreshold: number;
  chromaticAberration: number;
  exposure: number;
}

export interface ActSnapshot {
  actId: number;
  objectiveTitle: string;
  objectiveSteps: { label: string; done: boolean }[];
  clockDisplay: string;
  playerPos: { x: number; z: number; yaw: number };
  mapRadius: number;
  mapZones: MinimapZone[];
  mapMarkers: MinimapMarker[];
}

export interface SkillCoverageBreakdown {
  total: number;
  code: number;
  design: number;
  pitch: number;
  reliability: number;
}

export interface GameStateSnapshot {
  currentAct: number;
  started: boolean;
  paused: boolean;
  inCutscene: boolean;
  inModal: boolean;

  // All 7 core stats
  timeLeftMinutes: number; // Countdown budget (0..90)
  energy: number; // 0..100
  stamina: number; // Alias of energy (0..100) for legacy UI/acts
  morale: number; // 0..100
  codeStability: number; // 0..100
  innovation: number; // 0..100
  presentation: number; // 0..100
  skillCoverage: number; // 0..100

  // Act 1 live registration window
  registrationSecondsLeft: number; // 1800 -> 0 (30 min)
  registered: boolean;

  // Squad & hackathon build choices
  selectedTeam: string[]; // Up to 3 candidate IDs
  reserve: string | null; // 1 reserve candidate ID
  reserveCalledIn: boolean;
  teamName: string;
  track: HackathonTrack | '';
  problemStatement: string;
  techStack: string;
  scope: ProjectScope | '';

  // Logs & tracking
  inventory: string[];
  shortcutsTaken: string[];
  choiceLog: ChoiceLogEntry[];
  aiFixCount: number;
  readCodeCount: number;
  bugsSpawnedExtra: number;
  echoesFound: string[];
  flags: Record<string, boolean | string | number>;
  messages: DeliveredPhoneMessage[];
  unreadCount: number;
  bugResolution: Record<string, 'pending' | 'read' | 'ai'>;
  liveFailuresTriggered: number;
  liveRecoveries: number;
  forcedEnding: EndingId | null;
  settings: GameSettings;
}

export interface SavePayload {
  version: number;
  savedAt: string;
  currentAct: number;
  timeLeftMinutes: number;
  energy: number;
  morale: number;
  codeStability: number;
  innovation: number;
  presentation: number;
  skillCoverage: number;
  registrationSecondsLeft: number;
  registered: boolean;
  selectedTeam: string[];
  reserve: string | null;
  reserveCalledIn: boolean;
  teamName: string;
  track: HackathonTrack | '';
  problemStatement: string;
  techStack: string;
  scope: ProjectScope | '';
  inventory: string[];
  shortcutsTaken: string[];
  choiceLog: ChoiceLogEntry[];
  aiFixCount: number;
  readCodeCount: number;
  bugsSpawnedExtra: number;
  echoesFound: string[];
  flags: Record<string, boolean | string | number>;
  messages: DeliveredPhoneMessage[];
  triggeredNotifs: string[];
  bugResolution: Record<string, 'pending' | 'read' | 'ai'>;
  liveFailuresTriggered: number;
  liveRecoveries: number;
  forcedEnding: EndingId | null;
}
