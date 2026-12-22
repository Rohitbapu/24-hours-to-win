import cluesData from '../data/clues.json';
import dialoguesData from '../data/dialogues.json';
import puzzlesData from '../data/puzzles.json';
import storyData from '../data/story.json';
import { eventBus } from '../core/eventBus';
import { gameState } from '../core/state';
import type {
  ActMeta,
  ActSnapshot,
  BugPuzzleData,
  CandidateData,
  DialogueNode,
  EndingData,
  EndingId,
  GameStateSnapshot,
  HackathonTrack,
  QualityLevel,
} from '../core/types';
import { audio } from '../systems/audio';
import { formatCountdownMMSS } from '../utils/math';
import { MinimapRenderer } from './minimap';
import { getCharacterAvatarSVG } from './portraits';

const dialogues = dialoguesData as unknown as Record<string, DialogueNode>;
const bugs = puzzlesData.bugs as BugPuzzleData[];
const actsMeta = storyData.acts as ActMeta[];
const endingsMap = storyData.endings as Record<EndingId, EndingData>;
const problemStatements = (cluesData.problemStatements ?? []) as { id: string; title: string }[];

const TRACK_OPTIONS: { id: HackathonTrack; desc: string }[] = [
  { id: 'AI & Agents', desc: 'Autonomous workflows, LLM evals, tool-using agents' },
  { id: 'Smart Campus', desc: 'Student life, transit, hostel & classroom upgrades' },
  { id: 'FinTech', desc: 'UPI flows, micro-savings, campus wallets & fraud checks' },
  { id: 'Open Innovation', desc: 'Wildcard prototypes solving any real Chennai problem' },
];

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pickThreeCallCandidates(list: CandidateData[]): CandidateData[] {
  if (list.length <= 3) return list;
  const preferredOrder = ['priya', 'karthik', 'sam', 'nisha', 'divya', 'imran'];
  const picked: CandidateData[] = [];
  for (const id of preferredOrder) {
    const found = list.find((c) => c.id === id);
    if (found && !picked.includes(found)) picked.push(found);
    if (picked.length === 3) break;
  }
  for (const c of list) {
    if (picked.length === 3) break;
    if (!picked.includes(c)) picked.push(c);
  }
  return picked;
}

export interface UIActions {
  onStartGame: () => void;
  onRestartGame: () => void;
  onJumpToAct: (actId: number) => void;
  onChangeQuality: (q: QualityLevel) => void;
  onResumeGame: () => void;
  onContinueGame?: () => void;
  onSaveGame?: () => void;
  onLoadGame?: () => void;
}

export class GameHUD {
  private root: HTMLElement;
  private hudEl!: HTMLElement;
  private regBadgeEl!: HTMLElement;
  private regTimeEl!: HTMLElement;
  private toastStack!: HTMLElement;
  private interactEl!: HTMLElement;
  private subtitleEl!: HTMLElement;
  private modalHost!: HTMLElement;
  private pauseHost!: HTMLElement;
  private loadingHost!: HTMLElement;
  private minimap: MinimapRenderer | null = null;
  private objTitleEl!: HTMLElement;
  private objListEl!: HTMLElement;
  private actTagEl!: HTMLElement;
  private clockEl!: HTMLElement;
  private timeLeftSubEl!: HTMLElement;

  // Stat bars
  private staminaFill!: HTMLElement;
  private staminaVal!: HTMLElement;
  private moraleFill!: HTMLElement;
  private moraleVal!: HTMLElement;
  private stabilityFill!: HTMLElement;
  private stabilityVal!: HTMLElement;
  private innovationFill!: HTMLElement;
  private innovationVal!: HTMLElement;
  private presentationFill!: HTMLElement;
  private presentationVal!: HTMLElement;
  private coverageFill!: HTMLElement;
  private coverageVal!: HTMLElement;

  private phoneBadge!: HTMLElement;
  private minimapLoc!: HTMLElement;
  private phoneOpen = false;
  private phoneDrawer: HTMLElement | null = null;
  private subtitleTimer: number | null = null;
  private regModalTimer: number | null = null;
  private letterboxOn = false;
  private currentLineIdx = 0;
  private forceHideRegBadge = false;

  constructor(private actions: UIActions) {
    this.root = document.getElementById('ui-root')!;
    this.buildShell();
    this.bindEvents();
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="letterbox-bar letterbox-top"></div>
      <div class="letterbox-bar letterbox-bottom"></div>

      <div class="hud" id="hud-container" style="opacity:0; pointer-events:none;">
        <div class="hud-top-left">
          <div class="hud-act-tag" id="hud-act-tag">ACT I</div>
          <div class="hud-obj-title" id="hud-obj-title">Loading...</div>
          <ul class="hud-obj-steps" id="hud-obj-steps"></ul>
        </div>

        <div class="reg-countdown-badge" id="reg-countdown-badge" style="display:none;">
          <span class="reg-countdown-dot"></span>
          <span>REG CLOSES</span>
          <span class="reg-countdown-time" id="reg-countdown-time">30:00</span>
        </div>

        <div class="hud-top-right">
          <div class="meters-card">
            <div class="clock-row">
              <span class="clock-val" id="hud-clock">09:05 AM</span>
              <span class="clock-sub" id="hud-time-sub">90m LEFT</span>
            </div>
            <div class="meters-grid">
              <div class="meter-item">
                <div class="meter-label"><span>ENERGY</span><span id="hud-stamina-val">85%</span></div>
                <div class="meter-track"><div class="meter-fill" id="hud-stamina-fill" style="width:85%;background:#38bdf8;"></div></div>
              </div>
              <div class="meter-item">
                <div class="meter-label"><span>MORALE</span><span id="hud-morale-val">75%</span></div>
                <div class="meter-track"><div class="meter-fill" id="hud-morale-fill" style="width:75%;background:#a78bfa;"></div></div>
              </div>
              <div class="meter-item">
                <div class="meter-label"><span>STABILITY</span><span id="hud-stability-val">72%</span></div>
                <div class="meter-track"><div class="meter-fill" id="hud-stability-fill" style="width:72%;background:#10b981;"></div></div>
              </div>
              <div class="meter-item">
                <div class="meter-label"><span>INNOVATE</span><span id="hud-innov-val">55%</span></div>
                <div class="meter-track"><div class="meter-fill" id="hud-innov-fill" style="width:55%;background:#f59e0b;"></div></div>
              </div>
              <div class="meter-item">
                <div class="meter-label"><span>PITCH</span><span id="hud-pres-val">55%</span></div>
                <div class="meter-track"><div class="meter-fill" id="hud-pres-fill" style="width:55%;background:#ec4899;"></div></div>
              </div>
              <div class="meter-item">
                <div class="meter-label"><span>SQUAD</span><span id="hud-cov-val">40%</span></div>
                <div class="meter-track"><div class="meter-fill" id="hud-cov-fill" style="width:40%;background:#22d3ee;"></div></div>
              </div>
            </div>
          </div>
          <div class="hud-quick-btns">
            <button class="icon-btn" id="btn-phone" title="Phone (Tab / P)">📱 Phone<span class="badge-dot" id="phone-badge" style="display:none;">0</span></button>
            <button class="icon-btn" id="btn-inv" title="Inventory (I)">🎒 Bag</button>
            <button class="icon-btn" id="btn-pause" title="Pause (Esc)">⏸ Menu</button>
          </div>
        </div>

        <div class="minimap-wrap">
          <canvas id="minimap-canvas" class="minimap-canvas" width="142" height="142"></canvas>
          <div class="minimap-loc" id="minimap-loc">Hostel Room 204</div>
        </div>
      </div>

      <div class="interact-prompt" id="interact-prompt" style="display:none;"></div>
      <div class="subtitle-bar" id="subtitle-bar" style="display:none;"></div>
      <div class="toast-stack" id="toast-stack"></div>
      <div id="modal-host"></div>
      <div id="pause-host"></div>
      <div id="loading-host"></div>
    `;

    this.hudEl = document.getElementById('hud-container')!;
    this.regBadgeEl = document.getElementById('reg-countdown-badge')!;
    this.regTimeEl = document.getElementById('reg-countdown-time')!;
    this.toastStack = document.getElementById('toast-stack')!;
    this.interactEl = document.getElementById('interact-prompt')!;
    this.subtitleEl = document.getElementById('subtitle-bar')!;
    this.modalHost = document.getElementById('modal-host')!;
    this.pauseHost = document.getElementById('pause-host')!;
    this.loadingHost = document.getElementById('loading-host')!;
    this.objTitleEl = document.getElementById('hud-obj-title')!;
    this.objListEl = document.getElementById('hud-obj-steps')!;
    this.actTagEl = document.getElementById('hud-act-tag')!;
    this.clockEl = document.getElementById('hud-clock')!;
    this.timeLeftSubEl = document.getElementById('hud-time-sub')!;

    this.staminaFill = document.getElementById('hud-stamina-fill')!;
    this.staminaVal = document.getElementById('hud-stamina-val')!;
    this.moraleFill = document.getElementById('hud-morale-fill')!;
    this.moraleVal = document.getElementById('hud-morale-val')!;
    this.stabilityFill = document.getElementById('hud-stability-fill')!;
    this.stabilityVal = document.getElementById('hud-stability-val')!;
    this.innovationFill = document.getElementById('hud-innov-fill')!;
    this.innovationVal = document.getElementById('hud-innov-val')!;
    this.presentationFill = document.getElementById('hud-pres-fill')!;
    this.presentationVal = document.getElementById('hud-pres-val')!;
    this.coverageFill = document.getElementById('hud-cov-fill')!;
    this.coverageVal = document.getElementById('hud-cov-val')!;

    this.phoneBadge = document.getElementById('phone-badge')!;
    this.minimapLoc = document.getElementById('minimap-loc')!;
    this.minimap = new MinimapRenderer(document.getElementById('minimap-canvas') as HTMLCanvasElement);

    document.getElementById('btn-phone')!.addEventListener('click', () => this.togglePhone());
    document.getElementById('btn-inv')!.addEventListener('click', () => this.openInventory());
    document.getElementById('btn-pause')!.addEventListener('click', () => this.openPause());
  }

  private bindEvents(): void {
    eventBus.on<GameStateSnapshot>('state:changed', (snap) => this.syncMeters(snap));
    eventBus.on('phone:notify', (msg) => {
      const m = msg as { sender: string; text: string };
      audio.playNotification();
      this.showToast(`📱 ${m.sender}: ${m.text.slice(0, 52)}${m.text.length > 52 ? '…' : ''}`, 'info');
      if (this.phoneOpen) this.renderPhoneDrawer();
    });
  }

  private clearModal(): void {
    if (this.regModalTimer !== null) {
      window.clearInterval(this.regModalTimer);
      this.regModalTimer = null;
    }
    this.modalHost.innerHTML = '';
  }

  public setRegistrationCountdownVisible(visible: boolean): void {
    this.forceHideRegBadge = !visible;
    this.syncMeters(gameState.snapshot());
  }

  public clearPauseOverlay(): void {
    this.pauseHost.innerHTML = '';
  }

  public showTitleScreen(): void {
    this.hudEl.style.opacity = '0';
    this.regBadgeEl.style.display = 'none';
    this.setLetterbox(false);
    this.closePhone();
    this.clearPauseOverlay();
    this.clearModal();
    const q = gameState.settings.quality;
    const hasSave = gameState.hasSavedGame();

    this.modalHost.innerHTML = `
      <div class="title-screen">
        <div class="title-kicker">LARPATHON 2026 · 3D CHENNAI HACKATHON STORY</div>
        <h1 class="title-logo">24 HOURS<br/><span>TO WIN</span></h1>
        <p class="title-tagline">${escapeHtml(storyData.tagline)} Call your friends, draft 3 teammates + 1 reserve from 10 candidates, register before 00:00, survive the sprint, and ace the live judge demo.</p>
        <div class="title-actions">
          <button class="btn-primary" id="start-game-btn">▶ PLAY STORY</button>
          ${hasSave ? '<button class="btn-continue" id="continue-game-btn">⏭ Continue Saved</button>' : ''}
          <div class="quality-pills" role="group" aria-label="Graphics Quality">
            ${(['low', 'medium', 'high'] as QualityLevel[])
              .map((lvl) => `<button class="quality-pill ${q === lvl ? 'active' : ''}" data-q="${lvl}">${lvl}</button>`)
              .join('')}
          </div>
          <button class="btn-secondary" id="toggle-audio-title">${gameState.settings.muted ? '🔇 Sound Off' : '🔊 Sound On'}</button>
        </div>
        <div class="controls-hint-row">
          <span><span class="kbd">WASD</span> Move</span>
          <span><span class="kbd">Shift</span> Run</span>
          <span><span class="kbd">Drag Mouse</span> Look</span>
          <span><span class="kbd">E</span> Interact</span>
          <span><span class="kbd">Tab</span> Phone</span>
          <span><span class="kbd">I</span> Bag</span>
          <span><span class="kbd">Esc</span> Menu</span>
        </div>
      </div>
    `;

    document.getElementById('start-game-btn')!.addEventListener('click', () => {
      audio.unlock();
      audio.playChoice();
      this.clearModal();
      this.actions.onStartGame();
    });

    const contBtn = document.getElementById('continue-game-btn');
    if (contBtn) {
      contBtn.addEventListener('click', () => {
        audio.unlock();
        audio.playChoice();
        this.clearModal();
        if (this.actions.onContinueGame) {
          this.actions.onContinueGame();
        } else if (gameState.loadFromLocalStorage()) {
          gameState.started = true;
          this.actions.onJumpToAct(gameState.currentAct);
        }
      });
    }

    this.modalHost.querySelectorAll<HTMLButtonElement>('[data-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvl = btn.dataset.q as QualityLevel;
        this.actions.onChangeQuality(lvl);
        this.modalHost.querySelectorAll('[data-q]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });

    const audioBtn = document.getElementById('toggle-audio-title')!;
    audioBtn.addEventListener('click', () => {
      audio.unlock();
      const next = !gameState.settings.muted;
      gameState.updateSettings({ muted: next });
      audio.setMuted(next, gameState.settings.volume);
      audioBtn.textContent = next ? '🔇 Sound Off' : '🔊 Sound On';
    });
  }

  public showLoading(actId: number, progress: number): void {
    const meta = actsMeta.find((a) => a.id === actId) ?? actsMeta[0];
    this.hudEl.style.opacity = '0';
    // Strictly writes ONLY to #loading-host so #modal-host opening dialogues are never clobbered
    this.loadingHost.innerHTML = `
      <div class="loading-screen">
        <div class="loading-code">${escapeHtml(meta.code)}</div>
        <div class="loading-title">${escapeHtml(meta.title)}</div>
        <div class="loading-loc">${escapeHtml(meta.location)}</div>
        <div class="loading-bar-wrap"><div class="loading-bar-fill" style="width:${Math.round(progress * 100)}%"></div></div>
        <div class="loading-tip">${escapeHtml(meta.loadingTip)}</div>
      </div>
    `;
  }

  public hideLoading(): void {
    // Strictly clears ONLY #loading-host
    this.loadingHost.innerHTML = '';
    if (gameState.started) {
      this.hudEl.style.opacity = this.letterboxOn ? '0.18' : '1';
    }
  }

  public setLetterbox(enabled: boolean): void {
    this.letterboxOn = enabled;
    this.root.classList.toggle('letterbox-active', enabled);
    if (this.hudEl && gameState.started) {
      this.hudEl.style.opacity = enabled ? '0' : '1';
    }
  }

  private setBar(fill: HTMLElement, valEl: HTMLElement, value: number, color: string): void {
    const v = Math.round(Math.max(0, Math.min(100, value)));
    valEl.textContent = `${v}%`;
    fill.style.width = `${v}%`;
    fill.style.background = color;
  }

  public syncMeters(snap: GameStateSnapshot): void {
    this.clockEl.textContent = gameState.getClockString();
    this.timeLeftSubEl.textContent =
      snap.currentAct === 1 && !snap.registered
        ? `REG ${formatCountdownMMSS(snap.registrationSecondsLeft)}`
        : `${Math.max(0, Math.round(snap.timeLeftMinutes))}m LEFT`;

    const e = snap.energy ?? snap.stamina;
    this.setBar(this.staminaFill, this.staminaVal, e, e > 40 ? '#38bdf8' : e > 20 ? '#f59e0b' : '#f43f5e');
    this.setBar(this.moraleFill, this.moraleVal, snap.morale, snap.morale >= 55 ? '#a78bfa' : '#f59e0b');
    this.setBar(
      this.stabilityFill,
      this.stabilityVal,
      snap.codeStability,
      snap.codeStability >= 65 ? '#10b981' : snap.codeStability >= 40 ? '#f59e0b' : '#f43f5e'
    );
    this.setBar(this.innovationFill, this.innovationVal, snap.innovation, '#f59e0b');
    this.setBar(this.presentationFill, this.presentationVal, snap.presentation, '#ec4899');
    this.setBar(this.coverageFill, this.coverageVal, snap.skillCoverage, '#22d3ee');

    const showReg =
      !this.forceHideRegBadge &&
      snap.started &&
      snap.currentAct === 1 &&
      !snap.registered &&
      snap.forcedEnding === null;
    if (showReg) {
      this.regBadgeEl.style.display = 'flex';
      this.regTimeEl.textContent = formatCountdownMMSS(snap.registrationSecondsLeft);
      this.regBadgeEl.classList.toggle('urgent', snap.registrationSecondsLeft <= 300);
    } else {
      this.regBadgeEl.style.display = 'none';
    }

    if (snap.unreadCount > 0) {
      this.phoneBadge.style.display = 'inline-flex';
      this.phoneBadge.textContent = String(snap.unreadCount);
    } else {
      this.phoneBadge.style.display = 'none';
    }
  }

  public updateFromAct(snap: ActSnapshot, interactLabel: string | null): void {
    const meta = actsMeta.find((a) => a.id === snap.actId);
    this.actTagEl.textContent = meta ? `${meta.code} · ${meta.title}` : `ACT ${snap.actId}`;
    this.objTitleEl.textContent = snap.objectiveTitle;
    this.minimapLoc.textContent = meta ? meta.location.split('·')[0].trim() : '';

    this.objListEl.innerHTML = snap.objectiveSteps
      .map((s) => `<li class="${s.done ? 'done' : ''}"><span class="step-dot"></span><span>${escapeHtml(s.label)}</span></li>`)
      .join('');

    this.minimap?.draw(snap);

    if (gameState.regCountdownActive) {
      const regText = formatCountdownMMSS(gameState.registrationSecondsLeft);
      this.regTimeEl.textContent = regText;
      this.timeLeftSubEl.textContent = `REG ${regText}`;
      this.clockEl.textContent = gameState.getClockString();
      this.regBadgeEl.classList.toggle('urgent', gameState.registrationSecondsLeft <= 300);
    }

    if (interactLabel && !gameState.inCutscene && !gameState.inModal && !gameState.paused && !this.letterboxOn) {
      this.interactEl.style.display = 'flex';
      this.interactEl.innerHTML = `<span class="kbd">E</span> <span>${escapeHtml(interactLabel)}</span>`;
    } else {
      this.interactEl.style.display = 'none';
    }
  }

  public showToast(text: string, tone: 'info' | 'warn' | 'good' | 'bad' = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = text;
    this.toastStack.appendChild(el);
    window.setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      window.setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  public showSubtitle(speaker: string, text: string, duration = 4200): void {
    if (!gameState.settings.subtitles) return;
    this.subtitleEl.style.display = 'block';
    this.subtitleEl.innerHTML = `<strong>${escapeHtml(speaker)}:</strong> ${escapeHtml(text)}`;
    if (this.subtitleTimer) window.clearTimeout(this.subtitleTimer);
    this.subtitleTimer = window.setTimeout(() => {
      this.subtitleEl.style.display = 'none';
    }, duration);
  }

  public openDialogue(nodeId: string, onComplete?: () => void): void {
    const node = dialogues[nodeId];
    if (!node) {
      onComplete?.();
      return;
    }
    this.currentLineIdx = 0;
    gameState.inModal = true;
    gameState.notify();

    const renderStep = () => {
      const isLast = this.currentLineIdx >= node.lines.length - 1;
      const choices = node.choices ?? [{ label: 'Continue', next: null }];
      const choicesHtml = isLast
        ? choices
            .map(
              (c, i) =>
                `<button class="choice-btn" data-idx="${i}">
                  <span>${escapeHtml(c.label)}</span>
                  ${c.tag ? `<span class="choice-tag ${c.tag}">${c.tag}</span>` : ''}
                </button>`
            )
            .join('')
        : `<button class="choice-btn" id="dlg-next"><span>Next ▸</span></button>`;

      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="dialogue-overlay" role="dialog" aria-label="${escapeHtml(node.speaker)}">
          <div class="dialogue-avatar">${getCharacterAvatarSVG(node.speaker)}</div>
          <div class="dialogue-body">
            <div class="dialogue-header">
              <span class="dialogue-speaker">${escapeHtml(node.speaker)}</span>
              <span class="dialogue-role">${escapeHtml(node.role)}</span>
            </div>
            <div class="dialogue-text">${escapeHtml(node.lines[this.currentLineIdx])}</div>
            <div class="dialogue-choices">${choicesHtml}</div>
          </div>
        </div>
      `;

      if (gameState.settings.subtitles) {
        this.subtitleEl.style.display = 'none';
      }

      if (!isLast) {
        document.getElementById('dlg-next')!.addEventListener('click', () => {
          audio.playInteract();
          this.currentLineIdx++;
          renderStep();
        });
      } else {
        this.modalHost.querySelectorAll<HTMLButtonElement>('[data-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            audio.playChoice();
            const c = choices[Number(btn.dataset.idx)];
            if (c.effects) {
              gameState.applyEffect(c.effects, {
                label: c.label,
                speaker: node.speaker,
                tag: c.tag,
                costNote: c.costNote,
              });
            }
            this.clearModal();
            gameState.inModal = false;
            gameState.notify();
            if (c.next) {
              this.openDialogue(c.next, onComplete);
            } else {
              onComplete?.();
            }
          });
        });
      }
    };

    renderStep();
  }

  public openCustomDialogue(node: {
    speaker: string;
    role: string;
    lines: string[];
    choices: { label: string; tag?: 'CLEAN' | 'RISKY' | 'SHORTCUT'; onPick: () => void }[];
  }): void {
    gameState.inModal = true;
    gameState.notify();
    let idx = 0;

    const renderStep = () => {
      const isLast = idx >= node.lines.length - 1;
      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="dialogue-overlay" role="dialog" aria-label="${escapeHtml(node.speaker)}">
          <div class="dialogue-avatar">${getCharacterAvatarSVG(node.speaker)}</div>
          <div class="dialogue-body">
            <div class="dialogue-header">
              <span class="dialogue-speaker">${escapeHtml(node.speaker)}</span>
              <span class="dialogue-role">${escapeHtml(node.role)}</span>
            </div>
            <div class="dialogue-text">${escapeHtml(node.lines[idx])}</div>
            <div class="dialogue-choices">
              ${
                isLast
                  ? node.choices
                      .map(
                        (c, i) => `<button class="choice-btn" data-c="${i}">
                          <span>${escapeHtml(c.label)}</span>
                          ${c.tag ? `<span class="choice-tag ${c.tag}">${c.tag}</span>` : ''}
                        </button>`
                      )
                      .join('')
                  : `<button class="choice-btn" id="cdlg-next"><span>Next ▸</span></button>`
              }
            </div>
          </div>
        </div>
      `;
      if (!isLast) {
        document.getElementById('cdlg-next')!.addEventListener('click', () => {
          audio.playInteract();
          idx++;
          renderStep();
        });
      } else {
        this.modalHost.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((btn) => {
          btn.addEventListener('click', () => {
            audio.playChoice();
            const choice = node.choices[Number(btn.dataset.c)];
            this.clearModal();
            gameState.inModal = false;
            gameState.notify();
            choice.onPick();
          });
        });
      }
    };
    renderStep();
  }

  public showFlashback(
    clue: { title: string; timestamp: string; speaker: string; caption: string; color: string; rootCause: string },
    onDone: () => void
  ): void {
    gameState.inModal = true;
    gameState.notify();
    this.clearModal();
    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card flashback-sepia">
          <div class="modal-kicker" style="color:${clue.color};">${escapeHtml(clue.timestamp)}</div>
          <h2 class="modal-title">${escapeHtml(clue.title)}</h2>
          <p class="modal-body" style="font-size:1.03rem;">${escapeHtml(clue.caption)}</p>
          <div class="code-box" style="border-color:${clue.color};">
            <span style="color:${clue.color};font-weight:700;">ROOT CAUSE LOGGED:</span> ${escapeHtml(clue.rootCause)}
          </div>
          <div style="margin-top:20px;display:flex;justify-content:flex-end;">
            <button class="btn-primary" id="fb-done">Return to Present</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('fb-done')!.addEventListener('click', () => {
      audio.playChoice();
      this.clearModal();
      gameState.inModal = false;
      gameState.notify();
      onDone();
    });
  }

  public openBugEncounter(
    bugId: string,
    isMini: boolean,
    onReadSuccess: () => void,
    onAiPaste: () => void
  ): void {
    const bug = bugs.find((b) => b.id === bugId) ?? bugs[0];
    gameState.inModal = true;
    gameState.notify();

    const showChooser = () => {
      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card" style="border-color:${bug.color};">
            <div class="modal-kicker" style="color:${bug.color};">${escapeHtml(bug.district)}${isMini ? ' · SPAWNED MINI-BUG' : ''}</div>
            <h2 class="modal-title">🐛 ${escapeHtml(bug.name)}</h2>
            <div class="code-box" style="border-color:${bug.color};color:#fb7185;">${escapeHtml(bug.errorCode)}</div>
            <p class="modal-body">Choose how to fix this crisis. Instant AI patches carry hidden technical debt!</p>
            <div class="bug-choice-split">
              <button class="danger-btn" id="btn-ai-paste">
                <span>⚡ Paste AI Fix</span>
                <span class="btn-sub">Instant kill · -${bug.aiFixStabilityCost} Stability · May spawn 2 mini-bugs!</span>
              </button>
              <button class="success-btn" id="btn-read-code">
                <span>🔍 Read the Code</span>
                <span class="btn-sub">Quick puzzle · +${bug.readCodeReward} Stability · Kills permanently</span>
              </button>
            </div>
            <div style="margin-top:12px;text-align:right;">
              <button class="btn-secondary" id="btn-bug-cancel">Back Away</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('btn-bug-cancel')!.addEventListener('click', () => {
        this.clearModal();
        gameState.inModal = false;
        gameState.notify();
      });
      document.getElementById('btn-ai-paste')!.addEventListener('click', () => {
        audio.playSpawnBug();
        this.clearModal();
        gameState.inModal = false;
        gameState.notify();
        onAiPaste();
      });
      document.getElementById('btn-read-code')!.addEventListener('click', () => {
        audio.playInteract();
        showPuzzle();
      });
    };

    const showPuzzle = () => {
      const codeHtml = bug.codeLines
        .map((l) => `<div class="code-line"><span class="code-num">${l.num}</span><span>${escapeHtml(l.code)}</span></div>`)
        .join('');
      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card" style="border-color:${bug.color};">
            <div class="modal-kicker" style="color:${bug.color};">READ THE CODE · ${escapeHtml(bug.district)}</div>
            <h2 class="modal-title">${escapeHtml(bug.name)}</h2>
            <p class="modal-body">${escapeHtml(bug.prompt)}</p>
            <div class="code-box">${codeHtml}</div>
            <p class="modal-body" style="color:#f8fafc;font-weight:600;">${escapeHtml(bug.question)}</p>
            <div id="pz-feedback" style="margin-top:8px;font-size:0.86rem;min-height:20px;"></div>
            <div class="dialogue-choices">
              ${bug.options
                .map((opt, i) => `<button class="choice-btn" data-opt="${i}"><span>${escapeHtml(opt.label)}</span></button>`)
                .join('')}
            </div>
            <div style="margin-top:12px;display:flex;justify-content:space-between;">
              <button class="btn-secondary" id="pz-back">← Back</button>
            </div>
          </div>
        </div>
      `;
      document.getElementById('pz-back')!.addEventListener('click', showChooser);
      this.modalHost.querySelectorAll<HTMLButtonElement>('[data-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const opt = bug.options[Number(btn.dataset.opt)];
          const fb = document.getElementById('pz-feedback')!;
          if (opt.correct) {
            audio.playSuccess();
            fb.style.color = '#34d399';
            fb.textContent = `✓ ${opt.feedback}`;
            window.setTimeout(() => {
              this.clearModal();
              gameState.inModal = false;
              gameState.notify();
              onReadSuccess();
            }, 900);
          } else {
            audio.playError();
            fb.style.color = '#fb7185';
            fb.textContent = `✗ ${opt.feedback}`;
          }
        });
      });
    };

    showChooser();
  }

  /**
   * Call 3 friends one at a time showing free / busy / unsure / no_answer status + Tanglish replies.
   */
  public openPhoneCallModal(
    candidates: CandidateData[],
    onDone: (called: CandidateData[]) => void
  ): void {
    const trio = pickThreeCallCandidates(candidates);
    if (trio.length === 0) {
      onDone([]);
      return;
    }

    gameState.inModal = true;
    gameState.notify();
    let idx = 0;
    let ringing = true;

    const statusText = (s: CandidateData['phoneStatus']): string => {
      if (s === 'free') return 'FREE';
      if (s === 'busy') return 'BUSY';
      if (s === 'unsure') return 'UNSURE';
      return 'NO ANSWER';
    };

    const renderCall = () => {
      const c = trio[idx];
      const avatar = getCharacterAvatarSVG(c.name, {
        bg: c.secondaryColor,
        shirt: c.color,
        initials: c.initials,
        portrait: c.portrait ?? undefined,
      });

      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="modal-backdrop">
          <div class="phone-call-card" role="dialog" aria-label="Calling ${escapeHtml(c.name)}">
            <div class="modal-kicker" style="margin-bottom:8px;">MORNING RUSH · QUICK CALLS (${idx + 1}/${trio.length})</div>
            <div class="call-progress-row">
              ${trio
                .map(
                  (p, i) =>
                    `<span class="call-chip ${i < idx ? 'done' : i === idx ? 'active' : ''}">${i < idx ? '✓ ' : ''}${escapeHtml(p.name)}</span>`
                )
                .join('')}
            </div>
            <div class="caller-avatar ${ringing ? 'ringing' : ''}">${avatar}</div>
            <div class="caller-name">${escapeHtml(c.name)}</div>
            <div class="caller-role">${escapeHtml(c.role)} · ${escapeHtml(c.year)}</div>
            ${
              ringing
                ? `<div class="status-pill unsure">Dialing…</div>
                   <div class="call-bubble" style="text-align:center;color:#94a3b8;">Ring… ring… pick up machan!</div>`
                : `<div class="status-pill ${c.phoneStatus}">${statusText(c.phoneStatus)} · ${escapeHtml(c.availabilityLabel)}</div>
                   <div class="call-bubble">"${escapeHtml(c.callReply)}"</div>`
            }
            <div class="call-actions">
              ${
                ringing
                  ? `<button class="btn-primary" id="call-answer-btn">📞 Answer / Listen</button>`
                  : idx < trio.length - 1
                    ? `<button class="btn-primary" id="call-next-btn">Next Call (${idx + 2}/${trio.length}) ▸</button>`
                    : `<button class="btn-primary" id="call-done-btn">✓ Draft Squad Now</button>`
              }
            </div>
          </div>
        </div>
      `;

      if (ringing) {
        audio.playRing();
        document.getElementById('call-answer-btn')!.addEventListener('click', () => {
          audio.playInteract();
          ringing = false;
          renderCall();
        });
      } else if (idx < trio.length - 1) {
        document.getElementById('call-next-btn')!.addEventListener('click', () => {
          audio.playChoice();
          idx++;
          ringing = true;
          renderCall();
        });
      } else {
        document.getElementById('call-done-btn')!.addEventListener('click', () => {
          audio.playSuccess();
          this.clearModal();
          gameState.inModal = false;
          gameState.notify();
          onDone(trio);
        });
      }
    };

    renderCall();
  }

  /**
   * Pick 3 teammates + 1 reserve from the 10 candidates.
   * Strictly hides `hiddenTrait` / `hiddenTraitTitle` during draft!
   */
  public openTeamDraftModal(
    candidates: CandidateData[],
    onComplete: (team: CandidateData[], reserve: CandidateData | null) => void
  ): void {
    gameState.inModal = true;
    gameState.notify();

    const selectedTeamIds: string[] = gameState.selectedTeam.slice(0, 3);
    let reserveId: string | null = gameState.reserve;

    const statusBadge = (s: CandidateData['phoneStatus']): string => {
      if (s === 'free') return '<span style="color:#34d399;">● FREE</span>';
      if (s === 'busy') return '<span style="color:#fb7185;">● BUSY</span>';
      if (s === 'unsure') return '<span style="color:#fbbf24;">● UNSURE</span>';
      return '<span style="color:#94a3b8;">● MISSED</span>';
    };

    const renderDraft = () => {
      const cov = gameState.computeCoverageBreakdown(selectedTeamIds, reserveId);
      const ready = selectedTeamIds.length === 3 && reserveId !== null;
      const covTone = cov.total >= 78 ? '#34d399' : cov.total >= 62 ? '#fbbf24' : '#fb7185';
      const covLabel = cov.total >= 78 ? 'STRONG SQUAD' : cov.total >= 62 ? 'BALANCED' : 'NEEDS BALANCE';

      const slotNames = [0, 1, 2].map((i) => {
        const c = candidates.find((x) => x.id === selectedTeamIds[i]);
        return `<span class="slot-pill ${c ? 'filled' : ''}">${c ? `✓ ${escapeHtml(c.name)}` : `Teammate ${i + 1}`}</span>`;
      });
      const resCand = candidates.find((x) => x.id === reserveId);
      slotNames.push(
        `<span class="slot-pill reserve ${resCand ? 'filled' : ''}">${resCand ? `★ Reserve: ${escapeHtml(resCand.name)}` : '★ Reserve Slot'}</span>`
      );

      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card modal-card-wide" role="dialog" aria-label="Squad Draft">
            <div class="draft-header">
              <div>
                <div class="modal-kicker">SQUAD DRAFT · ${candidates.length} CANDIDATES</div>
                <h2 class="modal-title" style="font-size:1.45rem;">Pick 3 Teammates + 1 Reserve</h2>
                <div style="font-size:0.78rem;color:#94a3b8;margin-top:3px;">Hidden habits only reveal under hackathon pressure. Check stats & past events!</div>
              </div>
              <div class="draft-coverage-box">
                <div class="coverage-title">
                  <span>LIVE SKILL COVERAGE</span>
                  <span style="color:${covTone};">${cov.total}% · ${covLabel}</span>
                </div>
                <div class="coverage-bars">
                  <div>
                    <div class="cov-bar-lbl"><span>CODE</span><span>${cov.code}</span></div>
                    <div class="skill-track"><div class="skill-fill" style="width:${cov.code}%;background:#38bdf8;"></div></div>
                  </div>
                  <div>
                    <div class="cov-bar-lbl"><span>DSGN</span><span>${cov.design}</span></div>
                    <div class="skill-track"><div class="skill-fill" style="width:${cov.design}%;background:#ec4899;"></div></div>
                  </div>
                  <div>
                    <div class="cov-bar-lbl"><span>PITCH</span><span>${cov.pitch}</span></div>
                    <div class="skill-track"><div class="skill-fill" style="width:${cov.pitch}%;background:#f59e0b;"></div></div>
                  </div>
                  <div>
                    <div class="cov-bar-lbl"><span>RELY</span><span>${cov.reliability}</span></div>
                    <div class="skill-track"><div class="skill-fill" style="width:${cov.reliability}%;background:#10b981;"></div></div>
                  </div>
                </div>
              </div>
            </div>

            <div class="draft-slots">${slotNames.join('')}</div>

            <div class="candidate-grid">
              ${candidates
                .map((c) => {
                  const isTeam = selectedTeamIds.includes(c.id);
                  const isRes = reserveId === c.id;
                  const avatar = getCharacterAvatarSVG(c.name, {
                    bg: c.secondaryColor,
                    shirt: c.color,
                    initials: c.initials,
                    portrait: c.portrait ?? undefined,
                  });
                  return `
                    <div class="cand-card ${isTeam ? 'selected-team' : isRes ? 'selected-reserve' : ''}">
                      <div class="cand-top">
                        <div class="cand-avatar">${avatar}</div>
                        <div style="min-width:0;">
                          <div class="cand-name">${escapeHtml(c.name)}</div>
                          <div class="cand-strength">${escapeHtml(c.strength)}</div>
                          <div style="font-family:var(--font-mono);font-size:0.58rem;margin-top:2px;">${statusBadge(c.phoneStatus)} · ${escapeHtml(c.year)}</div>
                        </div>
                      </div>
                      <div class="cand-skills">
                        <div class="skill-row">
                          <div class="skill-row-lbl"><span>CODE</span><span>${c.skills.code}/10</span></div>
                          <div class="skill-track"><div class="skill-fill" style="width:${c.skills.code * 10}%;background:#38bdf8;"></div></div>
                        </div>
                        <div class="skill-row">
                          <div class="skill-row-lbl"><span>DSGN</span><span>${c.skills.design}/10</span></div>
                          <div class="skill-track"><div class="skill-fill" style="width:${c.skills.design * 10}%;background:#ec4899;"></div></div>
                        </div>
                        <div class="skill-row">
                          <div class="skill-row-lbl"><span>PITCH</span><span>${c.skills.pitch}/10</span></div>
                          <div class="skill-track"><div class="skill-fill" style="width:${c.skills.pitch * 10}%;background:#f59e0b;"></div></div>
                        </div>
                        <div class="skill-row">
                          <div class="skill-row-lbl"><span>RELY</span><span>${c.skills.reliability}/10</span></div>
                          <div class="skill-track"><div class="skill-fill" style="width:${c.skills.reliability * 10}%;background:#10b981;"></div></div>
                        </div>
                      </div>
                      <div class="cand-events">${escapeHtml(c.pastEvents[0] ?? c.role)}</div>
                      <div class="cand-btns">
                        <button class="cand-btn ${isTeam ? 'active-team' : ''}" data-pick-team="${c.id}">${isTeam ? '✓ In Team' : '+ Team'}</button>
                        <button class="cand-btn ${isRes ? 'active-res' : ''}" data-pick-res="${c.id}">${isRes ? '★ Reserve' : 'Reserve'}</button>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div class="draft-footer">
              <div style="font-size:0.8rem;color:#cbd5e1;">
                Selected: <strong>${selectedTeamIds.length}/3</strong> teammates · <strong>${reserveId ? '1/1' : '0/1'}</strong> reserve
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn-secondary" id="draft-auto-btn">⚡ Quick Balanced Fill</button>
                <button class="btn-primary" id="draft-confirm-btn" ${ready ? '' : 'disabled'}>✓ Lock Squad</button>
              </div>
            </div>
          </div>
        </div>
      `;

      this.modalHost.querySelectorAll<HTMLButtonElement>('[data-pick-team]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.pickTeam!;
          audio.playInteract();
          const existing = selectedTeamIds.indexOf(id);
          if (existing >= 0) {
            selectedTeamIds.splice(existing, 1);
          } else if (selectedTeamIds.length < 3) {
            if (reserveId === id) reserveId = null;
            selectedTeamIds.push(id);
          } else {
            this.showToast('Squad full (3/3). Remove someone first or pick Reserve.', 'warn');
            return;
          }
          renderDraft();
        });
      });

      this.modalHost.querySelectorAll<HTMLButtonElement>('[data-pick-res]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.pickRes!;
          audio.playInteract();
          if (reserveId === id) {
            reserveId = null;
          } else {
            const idx = selectedTeamIds.indexOf(id);
            if (idx >= 0) selectedTeamIds.splice(idx, 1);
            reserveId = id;
          }
          renderDraft();
        });
      });

      document.getElementById('draft-auto-btn')!.addEventListener('click', () => {
        audio.playChoice();
        selectedTeamIds.length = 0;
        const preferred = ['priya', 'aisha', 'divya'];
        for (const id of preferred) {
          if (candidates.some((c) => c.id === id)) selectedTeamIds.push(id);
        }
        for (const c of candidates) {
          if (selectedTeamIds.length === 3) break;
          if (!selectedTeamIds.includes(c.id)) selectedTeamIds.push(c.id);
        }
        const res = candidates.find((c) => c.id === 'imran' && !selectedTeamIds.includes(c.id))
          ?? candidates.find((c) => !selectedTeamIds.includes(c.id));
        reserveId = res?.id ?? null;
        renderDraft();
      });

      document.getElementById('draft-confirm-btn')!.addEventListener('click', () => {
        if (!ready) return;
        audio.playSuccess();
        const team = selectedTeamIds
          .map((id) => candidates.find((c) => c.id === id))
          .filter((c): c is CandidateData => Boolean(c));
        const res = reserveId ? (candidates.find((c) => c.id === reserveId) ?? null) : null;
        this.clearModal();
        gameState.inModal = false;
        gameState.notify();
        onComplete(team, res);
      });
    };

    renderDraft();
  }

  /**
   * Registration form: enter team name + pick track before live countdown hits 00:00.
   */
  public openRegistrationModal(
    onSubmit: (data: { teamName: string; track: HackathonTrack }) => void
  ): void {
    gameState.inModal = true;
    gameState.notify();

    let selectedTrack: HackathonTrack = 'AI & Agents';
    let currentTeamName = gameState.teamName || 'Team MadrasByte';

    const renderForm = () => {
      const teamPills = gameState
        .getTeamCandidates()
        .map((c) => `<span class="slot-pill filled">${escapeHtml(c.name)}</span>`)
        .join('');
      const res = gameState.getReserveCandidate();
      const resPill = res ? `<span class="slot-pill reserve filled">★ ${escapeHtml(res.name)}</span>` : '';

      this.clearModal();
      this.modalHost.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card" role="dialog" aria-label="Team Registration">
            <div class="reg-header-row">
              <div>
                <div class="modal-kicker">LARPATHON PORTAL · XYZ COLLEGE CHENNAI</div>
                <h2 class="modal-title">Lock In Team Registration</h2>
              </div>
              <div class="reg-timer-pill" id="reg-modal-timer">${formatCountdownMMSS(gameState.registrationSecondsLeft)}</div>
            </div>

            <div class="draft-slots" style="margin-top:12px;">
              ${teamPills || '<span class="slot-pill">Arjun (Solo)</span>'}
              ${resPill}
            </div>

            <label for="reg-team-input" style="display:block;font-family:var(--font-mono);font-size:0.72rem;color:#cbd5e1;margin-top:12px;">TEAM NAME</label>
            <input id="reg-team-input" class="reg-input" type="text" maxlength="32" value="${escapeHtml(currentTeamName)}" placeholder="e.g. Chai & Compilers" autocomplete="off" />

            <div style="font-family:var(--font-mono);font-size:0.72rem;color:#cbd5e1;margin-top:16px;">PICK YOUR TRACK</div>
            <div class="track-grid">
              ${TRACK_OPTIONS.map(
                (t) => `
                  <button type="button" class="track-card ${selectedTrack === t.id ? 'selected' : ''}" data-track="${escapeHtml(t.id)}">
                    <div class="track-name">${escapeHtml(t.id)}</div>
                    <div class="track-desc">${escapeHtml(t.desc)}</div>
                  </button>
                `
              ).join('')}
            </div>

            <div id="reg-error" style="min-height:18px;font-size:0.8rem;color:#fb7185;margin-top:10px;"></div>

            <div style="margin-top:14px;display:flex;justify-content:flex-end;gap:10px;">
              <button class="btn-primary" id="reg-submit-btn">🚀 SUBMIT REGISTRATION</button>
            </div>
          </div>
        </div>
      `;

      const inputEl = document.getElementById('reg-team-input') as HTMLInputElement;
      inputEl.addEventListener('input', () => {
        currentTeamName = inputEl.value;
      });

      this.modalHost.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
        btn.addEventListener('click', () => {
          audio.playInteract();
          selectedTrack = btn.dataset.track as HackathonTrack;
          this.modalHost.querySelectorAll('[data-track]').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });

      document.getElementById('reg-submit-btn')!.addEventListener('click', () => {
        const trimmed = (inputEl.value || '').trim();
        const err = document.getElementById('reg-error')!;
        if (trimmed.length < 2) {
          err.textContent = 'Enter a team name (at least 2 characters) before submitting!';
          audio.playError();
          inputEl.focus();
          return;
        }
        audio.playSuccess();
        this.clearModal();
        gameState.inModal = false;
        gameState.notify();
        onSubmit({ teamName: trimmed, track: selectedTrack });
      });

      // Keep countdown ticking smoothly inside modal
      this.regModalTimer = window.setInterval(() => {
        const el = document.getElementById('reg-modal-timer');
        if (!el) {
          if (this.regModalTimer !== null) window.clearInterval(this.regModalTimer);
          this.regModalTimer = null;
          return;
        }
        el.textContent = formatCountdownMMSS(gameState.registrationSecondsLeft);
        if (gameState.registrationSecondsLeft <= 0 && !gameState.registered) {
          this.clearModal();
          gameState.inModal = false;
        }
      }, 250);
    };

    renderForm();
  }

  public togglePhone(): void {
    if (!gameState.started) return;
    if (this.phoneOpen) {
      this.closePhone();
      return;
    }
    this.phoneOpen = true;
    gameState.markAllMessagesRead();
    this.renderPhoneDrawer();
  }

  private renderPhoneDrawer(): void {
    if (!this.phoneDrawer) {
      this.phoneDrawer = document.createElement('div');
      this.phoneDrawer.className = 'phone-drawer';
      this.root.appendChild(this.phoneDrawer);
    }
    const msgs = gameState.messages;
    this.phoneDrawer.innerHTML = `
      <div class="phone-header">
        <div>
          <div class="phone-title">${escapeHtml(gameState.teamName || 'Larpathon Squad')}</div>
          <div class="phone-sub">● ${msgs.length} notifications</div>
        </div>
        <button class="icon-btn" id="close-phone">✕</button>
      </div>
      <div class="phone-msgs">
        ${
          msgs.length === 0
            ? '<div style="color:#64748b;text-align:center;margin-top:40px;">No new pings yet.</div>'
            : msgs
                .map(
                  (m) => `<div class="phone-bubble">
                    <div class="phone-bubble-meta"><span>${escapeHtml(m.sender)}</span><span>${escapeHtml(m.time)}</span></div>
                    <div>${escapeHtml(m.text)}</div>
                  </div>`
                )
                .join('')
        }
      </div>
    `;
    const body = this.phoneDrawer.querySelector('.phone-msgs')!;
    body.scrollTop = body.scrollHeight;
    document.getElementById('close-phone')!.addEventListener('click', () => this.closePhone());
  }

  public closePhone(): void {
    this.phoneOpen = false;
    this.phoneDrawer?.remove();
    this.phoneDrawer = null;
  }

  public closeModalIfOpen(): boolean {
    if (this.modalHost.querySelector('#inv-close')) {
      this.clearModal();
      gameState.inModal = false;
      gameState.notify();
      return true;
    }
    return false;
  }

  public openInventory(): void {
    if (!gameState.started) return;
    if (this.modalHost.querySelector('#inv-close')) {
      this.closeModalIfOpen();
      return;
    }
    if (gameState.inModal) return;
    gameState.inModal = true;
    gameState.notify();
    this.clearModal();
    const squad = gameState.getTeamCandidates();
    const reserve = gameState.getReserveCandidate();

    this.modalHost.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-kicker">ARJUN'S BACKPACK & SQUAD</div>
          <h2 class="modal-title">${escapeHtml(gameState.teamName || 'Inventory & Clues')}</h2>
          ${
            squad.length > 0
              ? `<div class="draft-slots" style="margin-top:10px;">
                   ${squad.map((c) => `<span class="slot-pill filled">${escapeHtml(c.name)} (${escapeHtml(c.role)})</span>`).join('')}
                   ${reserve ? `<span class="slot-pill reserve filled">★ ${escapeHtml(reserve.name)}</span>` : ''}
                 </div>`
              : ''
          }
          <div class="inventory-grid">
            ${gameState.inventory.map((it) => `<div class="inv-item">📦 ${escapeHtml(it)}</div>`).join('')}
          </div>
          ${
            gameState.shortcutsTaken.length > 0
              ? `<div class="shortcut-list"><strong>Shortcuts Logged (Demo Risks):</strong><ul>${gameState.shortcutsTaken
                  .map((s) => `<li>${escapeHtml(s)}</li>`)
                  .join('')}</ul></div>`
              : `<div class="code-box" style="border-color:#10b981;color:#34d399;margin-top:16px;">✓ Zero risky shortcuts logged so far!</div>`
          }
          <div style="margin-top:18px;text-align:right;">
            <button class="btn-primary" id="inv-close">Close</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('inv-close')!.addEventListener('click', () => {
      this.clearModal();
      gameState.inModal = false;
      gameState.notify();
    });
  }

  public openPause(): void {
    if (!gameState.started) return;
    if (gameState.paused) {
      this.closePause();
      return;
    }
    gameState.paused = true;
    gameState.notify();
    const s = gameState.settings;
    const hasSave = gameState.hasSavedGame();

    // Strictly renders into #pause-host so active dialogues/modals in #modal-host and their callbacks stay intact!
    this.pauseHost.innerHTML = `
      <div class="modal-backdrop pause-backdrop">
        <div class="modal-card">
          <div class="modal-kicker">PAUSED · ACT ${gameState.currentAct}</div>
          <h2 class="modal-title">Game Menu</h2>

          <div class="setting-row">
            <span>Graphics Quality</span>
            <div class="quality-pills">
              ${(['low', 'medium', 'high'] as QualityLevel[])
                .map((q) => `<button class="quality-pill ${s.quality === q ? 'active' : ''}" data-pq="${q}">${q}</button>`)
                .join('')}
            </div>
          </div>

          <div class="setting-row">
            <span>Audio Volume</span>
            <div class="volume-control">
              <button class="btn-secondary" style="padding:6px 10px;font-size:0.78rem;" id="p-mute">${s.muted ? 'MUTED' : 'ON'}</button>
              <input class="volume-slider" id="p-vol" type="range" min="0" max="100" value="${Math.round(s.volume * 100)}" aria-label="Volume" />
              <span class="volume-pct" id="p-vol-pct">${Math.round(s.volume * 100)}%</span>
            </div>
          </div>

          <div class="setting-row">
            <span>Subtitles</span>
            <button class="btn-secondary" id="p-sub">${s.subtitles ? 'ON' : 'OFF'}</button>
          </div>

          <div class="setting-row">
            <span>Checkpoint</span>
            <div style="display:flex;gap:8px;">
              <button class="btn-secondary" id="p-save">💾 Save</button>
              <button class="btn-secondary" id="p-load" ${hasSave ? '' : 'disabled'}>📂 Load</button>
            </div>
          </div>

          <div class="setting-row">
            <span>Chapter Jump</span>
            <div style="display:flex;gap:6px;">
              ${[1, 2, 3, 4, 5]
                .map((n) => `<button class="quality-pill ${gameState.currentAct === n ? 'active' : ''}" data-act="${n}">A${n}</button>`)
                .join('')}
            </div>
          </div>

          <div style="margin-top:20px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
            <button class="btn-secondary" id="p-restart">↺ Restart Story</button>
            <button class="btn-primary" id="p-resume">▶ Resume</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('p-resume')!.addEventListener('click', () => this.closePause());
    document.getElementById('p-restart')!.addEventListener('click', () => {
      gameState.paused = false;
      gameState.inModal = false;
      this.clearPauseOverlay();
      this.clearModal();
      this.actions.onRestartGame();
    });
    document.getElementById('p-sub')!.addEventListener('click', (e) => {
      const next = !gameState.settings.subtitles;
      gameState.updateSettings({ subtitles: next });
      (e.currentTarget as HTMLButtonElement).textContent = next ? 'ON' : 'OFF';
    });
    document.getElementById('p-mute')!.addEventListener('click', (e) => {
      const next = !gameState.settings.muted;
      gameState.updateSettings({ muted: next });
      audio.setMuted(next, gameState.settings.volume);
      (e.currentTarget as HTMLButtonElement).textContent = next ? 'MUTED' : 'ON';
    });
    const volSlider = document.getElementById('p-vol') as HTMLInputElement;
    const volPct = document.getElementById('p-vol-pct')!;
    volSlider.addEventListener('input', () => {
      const v = Number(volSlider.value) / 100;
      volPct.textContent = `${Math.round(v * 100)}%`;
      gameState.updateSettings({ volume: v, muted: v === 0 ? true : false });
      audio.setMuted(v === 0 ? true : false, v);
      const muteBtn = document.getElementById('p-mute');
      if (muteBtn) muteBtn.textContent = v === 0 ? 'MUTED' : 'ON';
    });
    document.getElementById('p-save')!.addEventListener('click', () => {
      if (this.actions.onSaveGame) {
        this.actions.onSaveGame();
      } else if (gameState.saveToLocalStorage()) {
        this.showToast(`Checkpoint saved (Act ${gameState.currentAct})`, 'good');
      } else {
        this.showToast('Unable to save checkpoint', 'bad');
      }
      const loadBtn = document.getElementById('p-load') as HTMLButtonElement | null;
      if (loadBtn) loadBtn.disabled = !gameState.hasSavedGame();
    });
    document.getElementById('p-load')!.addEventListener('click', () => {
      if (this.actions.onLoadGame) {
        gameState.paused = false;
        gameState.inModal = false;
        this.clearPauseOverlay();
        this.clearModal();
        this.actions.onLoadGame();
      } else if (gameState.loadFromLocalStorage()) {
        gameState.paused = false;
        gameState.inModal = false;
        this.clearPauseOverlay();
        this.clearModal();
        this.showToast(`Loaded Act ${gameState.currentAct} checkpoint`, 'good');
        this.actions.onJumpToAct(gameState.currentAct);
      } else {
        this.showToast('No saved checkpoint found', 'warn');
      }
    });
    this.pauseHost.querySelectorAll<HTMLButtonElement>('[data-pq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.pq as QualityLevel;
        this.actions.onChangeQuality(q);
        this.pauseHost.querySelectorAll('[data-pq]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    this.pauseHost.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const actId = Number(btn.dataset.act);
        gameState.paused = false;
        gameState.inModal = false;
        this.clearPauseOverlay();
        this.clearModal();
        this.actions.onJumpToAct(actId);
      });
    });
  }

  public closePause(): void {
    gameState.paused = false;
    this.clearPauseOverlay();
    gameState.notify();
    this.actions.onResumeGame();
  }

  private buildConfettiHTML(): string {
    const colors = ['#fbbf24', '#38bdf8', '#10b981', '#ec4899', '#a78bfa', '#fb7185', '#f8fafc'];
    const pieces: string[] = [];
    for (let i = 0; i < 42; i++) {
      const left = ((i * 23.7) % 100).toFixed(1);
      const delay = ((i * 0.17) % 2.6).toFixed(2);
      const dur = (2.8 + (i % 5) * 0.45).toFixed(2);
      const color = colors[i % colors.length];
      pieces.push(
        `<span class="confetti-piece" style="left:${left}%;background:${color};animation-delay:${delay}s;animation-duration:${dur}s;"></span>`
      );
    }
    return `<div class="confetti-layer" aria-hidden="true">${pieces.join('')}</div>`;
  }

  public showEnding(forcedId?: EndingId): void {
    const endingId: EndingId = forcedId ?? gameState.computeEnding();
    const end = endingsMap[endingId] ?? endingsMap.machine;
    gameState.inModal = true;
    gameState.notify();
    this.setLetterbox(true);
    this.hudEl.style.opacity = '0';
    this.regBadgeEl.style.display = 'none';

    if (endingId === 'win') audio.playSuccess();
    else if (endingId === 'lucky') audio.playChoice();
    else audio.playError();

    const showReport =
      endingId === 'lose' ||
      endingId === 'machine' ||
      endingId === 'missed_reg' ||
      gameState.shortcutsTaken.length > 0;

    const costRows = gameState.choiceLog
      .slice(-12)
      .map(
        (c) => `
          <div class="cost-row">
            <div>
              <strong style="color:#f8fafc;">A${c.act} ·</strong> ${escapeHtml(c.label)}
              ${c.costNote ? `<div style="font-size:0.72rem;color:#fb7185;margin-top:2px;">${escapeHtml(c.costNote)}</div>` : ''}
            </div>
            <div class="cost-impact">${escapeHtml(c.impactSummary)}</div>
          </div>
        `
      )
      .join('');

    const subtitleColor =
      endingId === 'win' ? '#34d399' : endingId === 'lucky' ? '#38bdf8' : endingId === 'machine' ? '#c084fc' : '#fb7185';

    this.clearModal();
    this.modalHost.innerHTML = `
      ${endingId === 'win' ? this.buildConfettiHTML() : ''}
      <div class="modal-backdrop">
        <div class="modal-card ending-card ending-${endingId}">
          <div class="modal-kicker" style="color:${subtitleColor};">${escapeHtml(end.badge)}</div>
          <h2 class="modal-title" style="font-size:2rem;">${escapeHtml(end.title)}</h2>
          <p style="color:${subtitleColor};font-weight:600;margin-top:4px;">${escapeHtml(end.subtitle)}</p>
          <p class="modal-body">${escapeHtml(end.body)}</p>

          ${
            gameState.teamName
              ? `<div class="draft-slots" style="margin-top:12px;">
                   <span class="slot-pill filled">Team: ${escapeHtml(gameState.teamName)}</span>
                   ${gameState.track ? `<span class="slot-pill filled">Track: ${escapeHtml(gameState.track)}</span>` : ''}
                   ${gameState.problemStatement ? `<span class="slot-pill filled">${escapeHtml(problemStatements.find((p) => p.id === gameState.problemStatement)?.title ?? gameState.problemStatement)}</span>` : ''}
                 </div>`
              : ''
          }

          <div class="stats-grid">
            <div class="stat-box"><div class="stat-val">${Math.round(gameState.codeStability)}%</div><div class="stat-lbl">Stability</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(gameState.energy)}%</div><div class="stat-lbl">Energy</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(gameState.morale)}%</div><div class="stat-lbl">Morale</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(gameState.innovation)}%</div><div class="stat-lbl">Innovation</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(gameState.presentation)}%</div><div class="stat-lbl">Presentation</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(gameState.skillCoverage)}%</div><div class="stat-lbl">Squad Coverage</div></div>
          </div>

          ${
            showReport
              ? `<div class="cost-report">
                   <div class="cost-report-title">${endingId === 'lose' ? 'Choice-Cost Report (What Drained the Run)' : 'Run Choice & Shortcut Log'}</div>
                   ${
                     gameState.shortcutsTaken.length > 0
                       ? `<div class="shortcut-list" style="margin-top:0;margin-bottom:10px;"><strong>Shortcuts Taken (${gameState.shortcutsTaken.length}):</strong><ul>${gameState.shortcutsTaken
                           .map((s) => `<li>${escapeHtml(s)}</li>`)
                           .join('')}</ul></div>`
                       : ''
                   }
                   ${costRows || '<div style="color:#94a3b8;">No risky choices recorded.</div>'}
                 </div>`
              : ''
          }

          <div style="margin-top:20px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;">
            ${
              endingId === 'missed_reg'
                ? `<button class="btn-secondary" id="end-replay-ctx">↺ Retry Act 1</button>`
                : `<button class="btn-secondary" id="end-replay-ctx">↺ Replay Act 5</button>`
            }
            <button class="btn-primary" id="end-restart">↺ Play Again</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('end-restart')!.addEventListener('click', () => {
      this.clearModal();
      this.setLetterbox(false);
      this.actions.onRestartGame();
    });
    document.getElementById('end-replay-ctx')!.addEventListener('click', () => {
      this.clearModal();
      this.setLetterbox(false);
      if (endingId === 'missed_reg') {
        gameState.resetAll();
        gameState.started = true;
        this.actions.onJumpToAct(1);
      } else {
        this.actions.onJumpToAct(5);
      }
    });
  }
}
