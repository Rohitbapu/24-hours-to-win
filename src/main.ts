import './styles.css';
import * as THREE from 'three';
import type { ActContext, GameAct } from './acts/baseAct';
import { eventBus } from './core/eventBus';
import { gameState } from './core/state';
import type { QualityLevel } from './core/types';
import { CinematicCamera } from './engine/camera';
import { input } from './engine/input';
import { ensureRapier } from './engine/physics';
import { RenderPipeline } from './engine/renderer';
import { voiceAudio } from './game/audioController';
import { audio } from './systems/audio';
import { GameHUD } from './ui/hud';

class GameApp {
  private canvas: HTMLCanvasElement;
  private pipeline: RenderPipeline;
  private rawCamera: THREE.PerspectiveCamera;
  private camera: CinematicCamera;
  private hud: GameHUD;
  private activeAct: GameAct | null = null;
  private loading = false;
  private rafId = 0;
  private lastTime = performance.now();

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.pipeline = new RenderPipeline(this.canvas, gameState.settings.quality);
    this.rawCamera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.08, 180);
    this.camera = new CinematicCamera(this.rawCamera);
    input.attach(this.canvas);
    audio.setMuted(gameState.settings.muted, gameState.settings.volume);
    voiceAudio.setMuted(gameState.settings.muted, gameState.settings.volume);

    eventBus.on('settings:changed', () => {
      audio.setMuted(gameState.settings.muted, gameState.settings.volume);
      voiceAudio.setMuted(gameState.settings.muted, gameState.settings.volume);
    });

    this.hud = new GameHUD({
      onStartGame: () => void this.startStory(),
      onContinueGame: () => void this.continueSavedStory(),
      onRestartGame: () => void this.restartStory(),
      onJumpToAct: (id) => void this.loadAct(id),
      onChangeQuality: (q) => this.changeQuality(q),
      onSaveGame: () => this.saveCheckpoint(true),
      onLoadGame: () => void this.continueSavedStory(),
      onResumeGame: () => {},
    });

    window.addEventListener('resize', () => {
      this.rawCamera.aspect = window.innerWidth / window.innerHeight;
      this.rawCamera.updateProjectionMatrix();
      this.pipeline.resize(window.innerWidth, window.innerHeight);
    });

    void this.boot();
  }

  private async boot(): Promise<void> {
    await ensureRapier();
    await this.loadAct(1, true);
    this.hud.showTitleScreen();
    this.lastTime = performance.now();
    this.loop();
  }

  private saveCheckpoint(showFeedback = false): void {
    const ok = gameState.saveToLocalStorage();
    if (showFeedback) {
      this.hud.showToast(ok ? 'Checkpoint saved!' : 'Could not save checkpoint.', ok ? 'good' : 'bad');
    }
  }

  private makeContext(): ActContext {
    return {
      renderer: this.pipeline.renderer,
      camera: this.camera,
      rawCamera: this.rawCamera,
      quality: gameState.settings.quality,
      setColorGrade: (cfg) => this.pipeline.setColorGrade(cfg),
      setCutsceneDOF: (enabled, focus) => this.pipeline.setCutsceneDOF(enabled, focus),
      setLetterbox: (enabled) => this.hud.setLetterbox(enabled),
      goToAct: (actId) => void this.loadAct(actId),
      openDialogue: (nodeId, onComplete) => this.hud.openDialogue(nodeId, onComplete),
      openCustomDialogue: (node) => this.hud.openCustomDialogue(node),
      showFlashback: (clue, onDone) => this.hud.showFlashback(clue, onDone),
      openBugEncounter: (bugId, isMini, onReadSuccess, onAiPaste) =>
        this.hud.openBugEncounter(bugId, isMini, onReadSuccess, onAiPaste),
      openPhoneCallModal: (candidates, onDone) => this.hud.openPhoneCallModal(candidates, onDone),
      openTeamDraftModal: (candidates, onComplete) => this.hud.openTeamDraftModal(candidates, onComplete),
      openRegistrationModal: (onSubmit) => this.hud.openRegistrationModal(onSubmit),
      saveCheckpoint: () => this.saveCheckpoint(false),
      showEnding: (forcedId) => this.hud.showEnding(forcedId),
      showToast: (text, tone) => this.hud.showToast(text, tone),
      showSubtitle: (speaker, text, dur) => this.hud.showSubtitle(speaker, text, dur),
    };
  }

  private async importAct(actId: number): Promise<GameAct> {
    switch (actId) {
      case 1: {
        const mod = await import('./acts/act1Hostel');
        return new mod.Act1Hostel();
      }
      case 2: {
        const mod = await import('./acts/act2Morning');
        return new mod.Act2Morning();
      }
      case 3: {
        const mod = await import('./acts/act3Echoes');
        return new mod.Act3Echoes();
      }
      case 4: {
        const mod = await import('./acts/act4Machine');
        return new mod.Act4Machine();
      }
      default: {
        const mod = await import('./acts/act5Auditorium');
        return new mod.Act5Auditorium();
      }
    }
  }

  public async loadAct(actId: number, silent = false): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    voiceAudio.stopVoice();
    gameState.currentAct = actId;
    gameState.inModal = false;
    gameState.paused = false;
    this.hud.closePhone();
    this.hud.clearPauseOverlay();
    this.hud.setLetterbox(false);
    const modalHost = document.getElementById('modal-host');
    if (modalHost && !silent) modalHost.innerHTML = '';

    if (!silent) this.hud.showLoading(actId, 0.25);

    if (this.activeAct) {
      this.activeAct.dispose();
      this.activeAct = null;
    }

    try {
      const nextAct = await this.importAct(actId);
      if (!silent) this.hud.showLoading(actId, 0.62);
      await nextAct.init(this.makeContext());
      if (!silent) this.hud.showLoading(actId, 0.96);

      this.activeAct = nextAct;
      this.pipeline.attachScene(nextAct.scene, this.rawCamera);
      gameState.notify();

      if (!silent && gameState.started) {
        gameState.saveToLocalStorage();
      }

      if (!silent) {
        await new Promise((r) => setTimeout(r, 200));
        this.hud.hideLoading();
      }
      if (gameState.started && nextAct.onReady) {
        nextAct.onReady(this.makeContext());
      }
    } catch (err) {
      console.error('Failed loading act', actId, err);
      this.hud.hideLoading();
      this.hud.showToast(`Error loading Act ${actId}`, 'bad');
    } finally {
      this.loading = false;
    }
  }

  private async startStory(): Promise<void> {
    audio.unlock();
    gameState.resetAll();
    gameState.started = true;
    gameState.notify();
    this.hud.hideLoading();
    const ctx = this.makeContext();
    if (this.activeAct && this.activeAct.id === 1 && this.activeAct.onReady) {
      this.activeAct.onReady(ctx);
    } else {
      await this.loadAct(1);
    }
  }

  private async continueSavedStory(): Promise<void> {
    audio.unlock();
    if (!gameState.hasSavedGame()) {
      this.hud.showToast('No saved checkpoint found yet.', 'warn');
      return;
    }
    const loaded = gameState.loadFromLocalStorage();
    if (!loaded) {
      this.hud.showToast('Saved game could not be loaded.', 'bad');
      return;
    }
    gameState.started = true;
    this.hud.hideLoading();
    this.hud.showToast(`Resuming Act ${gameState.currentAct} checkpoint…`, 'good');
    await this.loadAct(gameState.currentAct);
  }

  private async restartStory(): Promise<void> {
    audio.unlock();
    gameState.resetAll();
    gameState.started = true;
    await this.loadAct(1);
  }

  private changeQuality(q: QualityLevel): void {
    gameState.setQuality(q);
    this.pipeline.setQuality(q, this.activeAct?.scene ?? null, this.rawCamera);
    this.hud.showToast(`Graphics preset: ${q.toUpperCase()}`, 'info');
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (input.consumePause() && gameState.started) {
      if (gameState.paused) {
        this.hud.closePause();
      } else if (!this.hud.closeModalIfOpen() && !gameState.inModal) {
        this.hud.openPause();
      }
    }
    if (input.consumePhone() && gameState.started && !gameState.paused) {
      this.hud.togglePhone();
    }
    if (input.consumeInventory() && gameState.started && !gameState.paused) {
      this.hud.openInventory();
    }
    if (
      input.consumeInteract() &&
      gameState.started &&
      !gameState.paused &&
      !gameState.inModal &&
      this.activeAct
    ) {
      this.activeAct.interactions.trigger();
    }

    if (this.activeAct && !gameState.paused) {
      this.activeAct.update(dt, this.makeContext());
      const snap = this.activeAct.getSnapshot();
      this.hud.updateFromAct(snap, this.activeAct.interactions.active?.label ?? null);
      this.pipeline.render(this.activeAct.scene, this.rawCamera, dt);
    } else if (this.activeAct) {
      this.pipeline.render(this.activeAct.scene, this.rawCamera, 0);
    }
  };
}

new GameApp();
