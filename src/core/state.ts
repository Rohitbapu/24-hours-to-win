import candidatesData from '../data/candidates.json';
import notificationsData from '../data/notifications.json';
import { clamp, computeSkillCoverageScore } from '../utils/math';
import { eventBus } from './eventBus';
import type {
  CandidateData,
  ChoiceEffect,
  ChoiceLogEntry,
  DeliveredPhoneMessage,
  EndingId,
  GameSettings,
  GameStateSnapshot,
  HackathonTrack,
  PhoneMessage,
  ProjectScope,
  QualityLevel,
  SavePayload,
  SkillCoverageBreakdown,
} from './types';

const STORAGE_KEY_SETTINGS = '24htw_settings_v1';
const STORAGE_KEY_SAVE = '24htw_save_v1';
const LEGACY_SETTINGS_KEY = 'womm_settings_v1';

export const REGISTRATION_WINDOW_SECONDS = 30 * 60; // 30 minutes (09:05 -> 09:35 AM)

const DEFAULT_SETTINGS: GameSettings = {
  quality: 'high',
  muted: false,
  volume: 0.55,
  subtitles: true,
  cameraSensitivity: 1.0,
};

const ALL_CANDIDATES = candidatesData.candidates as CandidateData[];

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS) ?? localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      quality:
        parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
          ? parsed.quality
          : 'high',
      muted: Boolean(parsed.muted),
      volume: typeof parsed.volume === 'number' ? clamp(parsed.volume, 0, 1) : 0.55,
      subtitles: parsed.subtitles !== undefined ? Boolean(parsed.subtitles) : true,
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number' ? clamp(parsed.cameraSensitivity, 0.4, 2.0) : 1.0,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export class GameState {
  public currentAct = 1;
  public started = false;
  public paused = false;
  public inCutscene = false;
  public inModal = false;

  // All 7 core stats
  public timeLeftMinutes = 90;
  public energy = 85; // Backwards-compatible alias via `stamina` getter/setter
  public morale = 75;
  public codeStability = 72;
  public innovation = 55;
  public presentation = 55;
  public skillCoverage = 40;

  // Act 1 live 30-min registration countdown
  public registrationSecondsLeft = REGISTRATION_WINDOW_SECONDS;
  public registered = false;

  // Team draft & hackathon decisions
  public selectedTeam: string[] = [];
  public reserve: string | null = null;
  public reserveCalledIn = false;
  public teamName = '';
  public track: HackathonTrack | '' = '';
  public problemStatement = '';
  public techStack = '';
  public scope: ProjectScope | '' = '';

  // Logs & tracking
  public inventory: string[] = ['Laptop (Low Battery)', 'College ID Card'];
  public shortcutsTaken: string[] = [];
  public choiceLog: ChoiceLogEntry[] = [];
  public aiFixCount = 0;
  public readCodeCount = 0;
  public bugsSpawnedExtra = 0;
  public echoesFound: string[] = [];
  public flags: Record<string, boolean | string | number> = {};
  public messages: DeliveredPhoneMessage[] = [];
  public bugResolution: Record<string, 'pending' | 'read' | 'ai'> = {
    bug_frontend: 'pending',
    bug_api: 'pending',
    bug_db: 'pending',
  };
  public liveFailuresTriggered = 0;
  public liveRecoveries = 0;
  public forcedEnding: EndingId | null = null;
  public settings: GameSettings = loadSettings();

  private triggeredNotifs = new Set<string>();
  private choiceSeq = 0;

  /** Legacy alias for `energy` (0..100). */
  public get stamina(): number {
    return this.energy;
  }
  public set stamina(value: number) {
    this.energy = clamp(value, 0, 100);
  }

  /** Alias for `registrationSecondsLeft` requested by acts-builder. */
  public get regCountdownSec(): number {
    return this.registrationSecondsLeft;
  }
  public set regCountdownSec(value: number) {
    this.registrationSecondsLeft = clamp(value, 0, REGISTRATION_WINDOW_SECONDS);
  }

  public get regCountdownActive(): boolean {
    return this.currentAct === 1 && !this.registered && this.started && this.forcedEnding === null;
  }

  public get unreadCount(): number {
    return this.messages.reduce((acc, m) => acc + (m.read ? 0 : 1), 0);
  }

  public resetAll(): void {
    this.currentAct = 1;
    this.paused = false;
    this.inCutscene = false;
    this.inModal = false;

    this.timeLeftMinutes = 90;
    this.energy = 85;
    this.morale = 75;
    this.codeStability = 72;
    this.innovation = 55;
    this.presentation = 55;
    this.skillCoverage = 40;

    this.registrationSecondsLeft = REGISTRATION_WINDOW_SECONDS;
    this.registered = false;

    this.selectedTeam = [];
    this.reserve = null;
    this.reserveCalledIn = false;
    this.teamName = '';
    this.track = '';
    this.problemStatement = '';
    this.techStack = '';
    this.scope = '';

    this.inventory = ['Laptop (Low Battery)', 'College ID Card'];
    this.shortcutsTaken = [];
    this.choiceLog = [];
    this.aiFixCount = 0;
    this.readCodeCount = 0;
    this.bugsSpawnedExtra = 0;
    this.echoesFound = [];
    this.flags = {};
    this.messages = [];
    this.triggeredNotifs.clear();
    this.bugResolution = {
      bug_frontend: 'pending',
      bug_api: 'pending',
      bug_db: 'pending',
    };
    this.liveFailuresTriggered = 0;
    this.liveRecoveries = 0;
    this.forcedEnding = null;
    this.choiceSeq = 0;
    this.notify();
  }

  public setQuality(q: QualityLevel): void {
    this.settings.quality = q;
    this.persistSettings();
    eventBus.emit('settings:changed', this.settings);
    this.notify();
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.persistSettings();
    eventBus.emit('settings:changed', this.settings);
    this.notify();
  }

  private persistSettings(): void {
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(this.settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getAllCandidates(): CandidateData[] {
    return ALL_CANDIDATES;
  }

  public getCandidateById(id: string): CandidateData | undefined {
    return ALL_CANDIDATES.find((c) => c.id === id);
  }

  public getTeamCandidates(): CandidateData[] {
    return this.selectedTeam
      .map((id) => this.getCandidateById(id))
      .filter((c): c is CandidateData => Boolean(c));
  }

  public getReserveCandidate(): CandidateData | null {
    return this.reserve ? (this.getCandidateById(this.reserve) ?? null) : null;
  }

  public getCandidateDisplayName(slot: 'priya' | 'karthik' | 'sam' | string, fallback?: string): string {
    const team = this.getTeamCandidates();
    if (slot === 'priya' && team[0]) return team[0].name;
    if (slot === 'karthik' && team[1]) return team[1].name;
    if (slot === 'sam' && team[2]) return team[2].name;
    const direct = this.getCandidateById(slot);
    if (direct) return direct.name;
    return fallback ?? slot;
  }

  public computeCoverageBreakdown(teamIds: string[], reserveId: string | null = null): SkillCoverageBreakdown {
    const teamSkills = teamIds
      .map((id) => this.getCandidateById(id)?.skills)
      .filter((s): s is CandidateData['skills'] => Boolean(s));
    const reserveSkills = reserveId ? (this.getCandidateById(reserveId)?.skills ?? null) : null;
    return computeSkillCoverageScore(teamSkills, reserveSkills);
  }

  public setTeam(teamIds: string[], reserveId: string | null): void {
    const cleanTeam = Array.from(new Set(teamIds)).filter((id) => Boolean(this.getCandidateById(id))).slice(0, 3);
    const cleanReserve =
      reserveId && !cleanTeam.includes(reserveId) && this.getCandidateById(reserveId) ? reserveId : null;

    this.selectedTeam = cleanTeam;
    this.reserve = cleanReserve;
    const coverage = this.computeCoverageBreakdown(cleanTeam, cleanReserve);
    this.skillCoverage = coverage.total;

    // Reward high coverage and reliability gently at draft time
    this.morale = clamp(this.morale + (cleanReserve ? 6 : 0), 0, 100);
    this.innovation = clamp(this.innovation + Math.round((coverage.code - 65) * 0.2), 0, 100);
    this.presentation = clamp(this.presentation + Math.round((coverage.pitch - 60) * 0.25), 0, 100);
    this.flags.team_drafted = true;

    const names = this.getTeamCandidates().map((c) => c.name).join(', ');
    const reserveName = this.getReserveCandidate()?.name ?? 'None';
    this.logChoice({
      act: this.currentAct,
      speaker: 'Arjun',
      label: `Drafted Squad: ${names || 'Unassigned'} (Reserve: ${reserveName})`,
      tag: coverage.total >= 78 ? 'CLEAN' : 'RISKY',
      impactSummary: `Skill Coverage ${coverage.total}% (Code ${coverage.code} · Design ${coverage.design} · Pitch ${coverage.pitch} · Reliability ${coverage.reliability})`,
    });
    this.notify();
  }

  public registerTeam(teamName: string, track: HackathonTrack): void {
    this.teamName = teamName.trim() || 'Team ZeroSleep';
    this.track = track;
    this.registered = true;
    this.flags.registered = true;
    this.morale = clamp(this.morale + 8, 0, 100);
    this.triggerNotification('reg_done');
    this.logChoice({
      act: this.currentAct,
      speaker: 'Larpathon Desk',
      label: `Registered "${this.teamName}" · ${track}`,
      tag: 'CLEAN',
      impactSummary: `Confirmed with ${Math.ceil(this.registrationSecondsLeft / 60)}m to spare`,
    });
    this.saveToLocalStorage();
    this.notify();
  }

  /**
   * Advances the Act 1 live 30-minute registration timer.
   * Returns true on the exact tick when registration closes (00:00).
   */
  public tickRegistrationTimer(dtSeconds: number): boolean {
    if (!this.regCountdownActive || this.paused || this.inCutscene) return false;
    const prev = this.registrationSecondsLeft;
    this.registrationSecondsLeft = Math.max(0, prev - Math.max(0, dtSeconds));
    if (prev > 600 && this.registrationSecondsLeft <= 600) {
      this.triggerNotification('reg_warning_10m');
    }
    if (this.registrationSecondsLeft <= 0 && !this.registered) {
      this.forcedEnding = 'missed_reg';
      this.triggerNotification('missed_reg');
      this.logChoice({
        act: 1,
        speaker: 'Larpathon Desk',
        label: 'Missed 09:35 AM registration cutoff',
        tag: 'SHORTCUT',
        impactSummary: 'Countdown reached 00:00 before submitting team registration',
        costNote: 'Immediate elimination — missed registration window.',
      });
      this.notify();
      return true;
    }
    return false;
  }

  public setProblemStatement(idOrTitle: string): void {
    this.problemStatement = idOrTitle;
    this.flags.problem_selected = true;
    this.triggerNotification('problem_selected');
    this.notify();
  }

  public setScope(scope: ProjectScope): void {
    this.scope = scope;
    if (scope === 'mvp') this.triggerNotification('scope_mvp');
    if (scope === 'ambitious') this.triggerNotification('scope_ambitious');
    this.notify();
  }

  public setTechStack(stack: string): void {
    this.techStack = stack;
    this.notify();
  }

  public callInReserve(): boolean {
    if (this.reserveCalledIn || !this.reserve) return false;
    this.reserveCalledIn = true;
    this.flags.reserve_called = true;
    this.energy = clamp(this.energy + 20, 0, 100);
    this.morale = clamp(this.morale + 12, 0, 100);
    this.codeStability = clamp(this.codeStability + 8, 0, 100);
    this.skillCoverage = clamp(this.skillCoverage + 6, 0, 100);
    this.triggerNotification('reserve_called');
    const rName = this.getReserveCandidate()?.name ?? 'Reserve';
    this.logChoice({
      act: this.currentAct,
      speaker: rName,
      label: `Called in Reserve (${rName})`,
      tag: 'CLEAN',
      impactSummary: '+20 Energy · +12 Morale · +8 Stability',
    });
    this.notify();
    return true;
  }

  public logChoice(entry: Omit<ChoiceLogEntry, 'id' | 'timeStr'>): void {
    this.choiceSeq += 1;
    this.choiceLog.push({
      id: `ch_${this.choiceSeq}_${Date.now().toString(36)}`,
      timeStr: this.getClockString(),
      ...entry,
    });
    eventBus.emit('choice:logged', this.choiceLog[this.choiceLog.length - 1]);
  }

  public triggerEnding(endingId: EndingId): void {
    this.forcedEnding = endingId;
    this.notify();
  }

  public applyEffect(
    effect?: ChoiceEffect,
    meta?: { label?: string; speaker?: string; tag?: 'CLEAN' | 'RISKY' | 'SHORTCUT'; costNote?: string }
  ): void {
    if (!effect) return;
    const deltas: string[] = [];

    if (effect.timeDelta) {
      this.timeLeftMinutes = clamp(this.timeLeftMinutes + effect.timeDelta, 0, 90);
      deltas.push(`${effect.timeDelta > 0 ? '+' : ''}${effect.timeDelta}m`);
    }
    const eDelta = (effect.energyDelta ?? 0) + (effect.staminaDelta ?? 0);
    if (eDelta) {
      this.energy = clamp(this.energy + eDelta, 0, 100);
      deltas.push(`${eDelta > 0 ? '+' : ''}${eDelta} Energy`);
    }
    if (effect.moraleDelta) {
      this.morale = clamp(this.morale + effect.moraleDelta, 0, 100);
      deltas.push(`${effect.moraleDelta > 0 ? '+' : ''}${effect.moraleDelta} Morale`);
    }
    if (effect.stabilityDelta) {
      this.codeStability = clamp(this.codeStability + effect.stabilityDelta, 0, 100);
      deltas.push(`${effect.stabilityDelta > 0 ? '+' : ''}${effect.stabilityDelta} Stability`);
    }
    if (effect.innovationDelta) {
      this.innovation = clamp(this.innovation + effect.innovationDelta, 0, 100);
      deltas.push(`${effect.innovationDelta > 0 ? '+' : ''}${effect.innovationDelta} Innovation`);
    }
    if (effect.presentationDelta) {
      this.presentation = clamp(this.presentation + effect.presentationDelta, 0, 100);
      deltas.push(`${effect.presentationDelta > 0 ? '+' : ''}${effect.presentationDelta} Presentation`);
    }
    if (effect.skillCoverageDelta) {
      this.skillCoverage = clamp(this.skillCoverage + effect.skillCoverageDelta, 0, 100);
      deltas.push(`${effect.skillCoverageDelta > 0 ? '+' : ''}${effect.skillCoverageDelta} Coverage`);
    }
    if (effect.setProblemStatement) {
      this.problemStatement = effect.setProblemStatement;
      this.triggerNotification('problem_selected');
    }
    if (effect.setTechStack) {
      this.techStack = effect.setTechStack;
    }
    if (effect.setScope) {
      this.scope = effect.setScope;
      if (effect.setScope === 'mvp') this.triggerNotification('scope_mvp');
      if (effect.setScope === 'ambitious') this.triggerNotification('scope_ambitious');
    }
    if (effect.callReserve && !this.reserveCalledIn) {
      this.reserveCalledIn = true;
      this.triggerNotification('reserve_called');
      deltas.push('Reserve Activated');
    }
    if (effect.addItem && !this.inventory.includes(effect.addItem)) {
      this.inventory.push(effect.addItem);
    }
    if (effect.addShortcut && !this.shortcutsTaken.includes(effect.addShortcut)) {
      this.shortcutsTaken.push(effect.addShortcut);
    }
    if (effect.setFlags) {
      for (const [k, v] of Object.entries(effect.setFlags)) {
        if (v !== undefined) this.flags[k] = v;
      }
      for (const [k, v] of Object.entries(effect.setFlags)) {
        if (v === true) this.triggerNotification(k);
        if (typeof v === 'string') {
          this.triggerNotification(`${k.replace('_method', '')}_${v}`);
        }
      }
    }

    if (meta?.label) {
      this.logChoice({
        act: this.currentAct,
        speaker: meta.speaker ?? 'Arjun',
        label: meta.label,
        tag: meta.tag,
        impactSummary: deltas.join(' · ') || 'Story progressed',
        costNote: meta.costNote ?? effect.costNote,
      });
    }
    this.notify();
  }

  public triggerNotification(trigger: string): void {
    if (this.triggeredNotifs.has(trigger)) return;
    this.triggeredNotifs.add(trigger);
    const msgs = (notificationsData.messages as PhoneMessage[]).filter((m) => m.trigger === trigger);
    for (const msg of msgs) {
      const delivered: DeliveredPhoneMessage = { ...msg, read: false };
      this.messages.push(delivered);
      eventBus.emit('phone:notify', delivered);
    }
    if (msgs.length > 0) this.notify();
  }

  public markAllMessagesRead(): void {
    for (const m of this.messages) m.read = true;
    this.notify();
  }

  public getClockString(): string {
    if (this.currentAct === 1) {
      const elapsedSec = clamp(REGISTRATION_WINDOW_SECONDS - this.registrationSecondsLeft, 0, REGISTRATION_WINDOW_SECONDS);
      const total = 9 * 60 + 5 + Math.floor(elapsedSec / 60);
      const h = Math.floor(total / 60);
      const m = total % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} AM`;
    }
    if (this.currentAct === 2) {
      const elapsed = clamp(90 - this.timeLeftMinutes, 0, 40);
      const total = 9 * 60 + 20 + Math.round(elapsed);
      const h = Math.floor(total / 60);
      const m = total % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} AM`;
    }
    if (this.currentAct === 3) {
      const elapsed = clamp(45 - this.timeLeftMinutes, 0, 45);
      const total = 10 * 60 + Math.round(elapsed);
      const h = Math.floor(total / 60);
      const m = total % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} AM`;
    }
    if (this.currentAct === 4) {
      const elapsed = clamp(90 - this.timeLeftMinutes, 0, 90);
      const total = 2 * 60 + Math.round(elapsed * 0.8);
      const h = Math.floor(total / 60);
      const m = total % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} AM`;
    }
    return '10:00 AM';
  }

  /**
   * Computes strictly one of the 5 endings from the 7 core stats,
   * registration window state, and shortcut/bug discipline counters.
   */
  public computeEnding(): EndingId {
    if (
      this.forcedEnding === 'missed_reg' ||
      (this.currentAct === 1 && !this.registered && this.registrationSecondsLeft <= 0)
    ) {
      return 'missed_reg';
    }
    if (this.forcedEnding) {
      return this.forcedEnding;
    }

    const timeScore = clamp((this.timeLeftMinutes / 90) * 100, 0, 100);
    const weighted =
      this.codeStability * 0.27 +
      this.innovation * 0.17 +
      this.presentation * 0.17 +
      this.morale * 0.12 +
      this.energy * 0.09 +
      this.skillCoverage * 0.14 +
      timeScore * 0.04;

    const cleanAdjust =
      this.readCodeCount * 4 +
      this.liveRecoveries * 4 -
      this.aiFixCount * 5 -
      this.shortcutsTaken.length * 4 -
      this.liveFailuresTriggered * 5;

    const finalScore = weighted + cleanAdjust;

    if (
      this.codeStability >= 76 &&
      this.aiFixCount === 0 &&
      this.shortcutsTaken.length === 0 &&
      this.liveFailuresTriggered === 0
    ) {
      return 'win';
    }
    if (
      this.codeStability >= 70 &&
      this.presentation >= 60 &&
      finalScore >= 72 &&
      this.liveFailuresTriggered <= 1 &&
      this.aiFixCount <= 1
    ) {
      return 'win';
    }
    if (this.codeStability >= 46 && finalScore >= 50 && this.energy >= 12) {
      return 'lucky';
    }
    if (
      this.codeStability < 24 ||
      this.morale < 20 ||
      finalScore < 28 ||
      (this.liveFailuresTriggered >= 3 && this.liveRecoveries === 0)
    ) {
      return 'lose';
    }
    return 'machine';
  }

  public saveToLocalStorage(slotKey: string = STORAGE_KEY_SAVE): boolean {
    try {
      const payload: SavePayload = {
        version: 1,
        savedAt: new Date().toISOString(),
        currentAct: this.currentAct,
        timeLeftMinutes: this.timeLeftMinutes,
        energy: this.energy,
        morale: this.morale,
        codeStability: this.codeStability,
        innovation: this.innovation,
        presentation: this.presentation,
        skillCoverage: this.skillCoverage,
        registrationSecondsLeft: this.registrationSecondsLeft,
        registered: this.registered,
        selectedTeam: [...this.selectedTeam],
        reserve: this.reserve,
        reserveCalledIn: this.reserveCalledIn,
        teamName: this.teamName,
        track: this.track,
        problemStatement: this.problemStatement,
        techStack: this.techStack,
        scope: this.scope,
        inventory: [...this.inventory],
        shortcutsTaken: [...this.shortcutsTaken],
        choiceLog: this.choiceLog.map((c) => ({ ...c })),
        aiFixCount: this.aiFixCount,
        readCodeCount: this.readCodeCount,
        bugsSpawnedExtra: this.bugsSpawnedExtra,
        echoesFound: [...this.echoesFound],
        flags: { ...this.flags },
        messages: this.messages.map((m) => ({ ...m })),
        triggeredNotifs: Array.from(this.triggeredNotifs),
        bugResolution: { ...this.bugResolution },
        liveFailuresTriggered: this.liveFailuresTriggered,
        liveRecoveries: this.liveRecoveries,
        forcedEnding: this.forcedEnding,
      };
      localStorage.setItem(slotKey, JSON.stringify(payload));
      eventBus.emit('state:saved', payload.savedAt);
      return true;
    } catch {
      return false;
    }
  }

  public loadFromLocalStorage(slotKey: string = STORAGE_KEY_SAVE): boolean {
    try {
      const raw = localStorage.getItem(slotKey);
      if (!raw) return false;
      const p = JSON.parse(raw) as Partial<SavePayload>;
      if (!p || typeof p.currentAct !== 'number') return false;

      this.currentAct = clamp(Math.round(p.currentAct), 1, 5);
      this.timeLeftMinutes = typeof p.timeLeftMinutes === 'number' ? clamp(p.timeLeftMinutes, 0, 90) : 90;
      this.energy = typeof p.energy === 'number' ? clamp(p.energy, 0, 100) : 85;
      this.morale = typeof p.morale === 'number' ? clamp(p.morale, 0, 100) : 75;
      this.codeStability = typeof p.codeStability === 'number' ? clamp(p.codeStability, 0, 100) : 72;
      this.innovation = typeof p.innovation === 'number' ? clamp(p.innovation, 0, 100) : 55;
      this.presentation = typeof p.presentation === 'number' ? clamp(p.presentation, 0, 100) : 55;
      this.skillCoverage = typeof p.skillCoverage === 'number' ? clamp(p.skillCoverage, 0, 100) : 40;

      this.registrationSecondsLeft =
        typeof p.registrationSecondsLeft === 'number'
          ? clamp(p.registrationSecondsLeft, 0, REGISTRATION_WINDOW_SECONDS)
          : REGISTRATION_WINDOW_SECONDS;
      this.registered = Boolean(p.registered);

      this.selectedTeam = Array.isArray(p.selectedTeam) ? [...p.selectedTeam] : [];
      this.reserve = typeof p.reserve === 'string' ? p.reserve : null;
      this.reserveCalledIn = Boolean(p.reserveCalledIn);
      this.teamName = typeof p.teamName === 'string' ? p.teamName : '';
      this.track = (typeof p.track === 'string' ? p.track : '') as HackathonTrack | '';
      this.problemStatement = typeof p.problemStatement === 'string' ? p.problemStatement : '';
      this.techStack = typeof p.techStack === 'string' ? p.techStack : '';
      this.scope = (typeof p.scope === 'string' ? p.scope : '') as ProjectScope | '';

      this.inventory = Array.isArray(p.inventory) ? [...p.inventory] : ['Laptop (Low Battery)', 'College ID Card'];
      this.shortcutsTaken = Array.isArray(p.shortcutsTaken) ? [...p.shortcutsTaken] : [];
      this.choiceLog = Array.isArray(p.choiceLog) ? p.choiceLog.map((c) => ({ ...c })) : [];
      this.aiFixCount = typeof p.aiFixCount === 'number' ? p.aiFixCount : 0;
      this.readCodeCount = typeof p.readCodeCount === 'number' ? p.readCodeCount : 0;
      this.bugsSpawnedExtra = typeof p.bugsSpawnedExtra === 'number' ? p.bugsSpawnedExtra : 0;
      this.echoesFound = Array.isArray(p.echoesFound) ? [...p.echoesFound] : [];
      this.flags = p.flags && typeof p.flags === 'object' ? { ...p.flags } : {};
      this.messages = Array.isArray(p.messages) ? p.messages.map((m) => ({ ...m })) : [];
      this.triggeredNotifs = new Set(Array.isArray(p.triggeredNotifs) ? p.triggeredNotifs : []);
      this.bugResolution =
        p.bugResolution && typeof p.bugResolution === 'object'
          ? { ...p.bugResolution }
          : { bug_frontend: 'pending', bug_api: 'pending', bug_db: 'pending' };
      this.liveFailuresTriggered = typeof p.liveFailuresTriggered === 'number' ? p.liveFailuresTriggered : 0;
      this.liveRecoveries = typeof p.liveRecoveries === 'number' ? p.liveRecoveries : 0;
      this.forcedEnding = p.forcedEnding ?? null;

      this.choiceSeq = this.choiceLog.length;
      this.paused = false;
      this.inModal = false;
      this.inCutscene = false;
      this.notify();
      eventBus.emit('state:loaded', this.snapshot());
      return true;
    } catch {
      return false;
    }
  }

  public hasSavedGame(slotKey: string = STORAGE_KEY_SAVE): boolean {
    try {
      return Boolean(localStorage.getItem(slotKey));
    } catch {
      return false;
    }
  }

  /** Alias for `hasSavedGame`. */
  public hasSave(slotKey: string = STORAGE_KEY_SAVE): boolean {
    return this.hasSavedGame(slotKey);
  }

  public clearSavedGame(slotKey: string = STORAGE_KEY_SAVE): void {
    try {
      localStorage.removeItem(slotKey);
    } catch {
      // Ignore storage errors
    }
  }

  public snapshot(): GameStateSnapshot {
    return {
      currentAct: this.currentAct,
      started: this.started,
      paused: this.paused,
      inCutscene: this.inCutscene,
      inModal: this.inModal,

      timeLeftMinutes: this.timeLeftMinutes,
      energy: this.energy,
      stamina: this.energy,
      morale: this.morale,
      codeStability: this.codeStability,
      innovation: this.innovation,
      presentation: this.presentation,
      skillCoverage: this.skillCoverage,

      registrationSecondsLeft: this.registrationSecondsLeft,
      registered: this.registered,

      selectedTeam: [...this.selectedTeam],
      reserve: this.reserve,
      reserveCalledIn: this.reserveCalledIn,
      teamName: this.teamName,
      track: this.track,
      problemStatement: this.problemStatement,
      techStack: this.techStack,
      scope: this.scope,

      inventory: [...this.inventory],
      shortcutsTaken: [...this.shortcutsTaken],
      choiceLog: this.choiceLog.map((c) => ({ ...c })),
      aiFixCount: this.aiFixCount,
      readCodeCount: this.readCodeCount,
      bugsSpawnedExtra: this.bugsSpawnedExtra,
      echoesFound: [...this.echoesFound],
      flags: { ...this.flags },
      messages: [...this.messages],
      unreadCount: this.unreadCount,
      bugResolution: { ...this.bugResolution },
      liveFailuresTriggered: this.liveFailuresTriggered,
      liveRecoveries: this.liveRecoveries,
      forcedEnding: this.forcedEnding,
      settings: { ...this.settings },
    };
  }

  public notify(): void {
    eventBus.emit('state:changed', this.snapshot());
  }
}

export const gameState = new GameState();
