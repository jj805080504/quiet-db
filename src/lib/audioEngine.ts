"use client";

export type SoundProfile = "fan" | "compressor" | "vacuum" | "disposer" | "blender";

/**
 * Pure Web Audio API relative appliance sound synthesizer & local-only room level monitor.
 *
 * Scientific honesty rules built into the gain curve:
 * - Max mode is capped safely at 0.42 linear gain (zero dynamics compressor!) so clipping
 *   or automatic compression never shrinks the audible gap between quiet and loud modes.
 * - Quiet mode gain is scaled down by true relative amplitude ratio 10^((quietDb - loudDb) / 20),
 *   clamped to a minimum audible floor of 0.012 so listeners can hear the step jump even on
 *   laptop/phone speakers while preserving accurate relative loudness contrast.
 * - Mic monitor requests { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
 *   and reports relative room RMS offset only — never calibrated SPL dB, 0 bytes uploaded.
 */
export class AcousticPreviewEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private activeNodes: AudioNode[] = [];
  private isPlaying = false;

  // Mic monitor nodes (100% local, never uploaded)
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micAnalyser: AnalyserNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, type: "pink" | "brown", seconds = 3): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (type === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }
    }
    return buffer;
  }

  public computeRelativeGain(targetDb: number, maxRefDb: number): number {
    const safeMaxGain = 0.42;
    const clampedDiff = Math.min(0, targetDb - Math.max(targetDb, maxRefDb));
    const ratio = Math.pow(10, clampedDiff / 20);
    return Math.max(0.014, Math.min(safeMaxGain, safeMaxGain * ratio));
  }

  public start(profile: SoundProfile, targetDb: number, maxRefDb: number): void {
    this.stopSound();
    const ctx = this.ensureContext();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    const targetGain = this.computeRelativeGain(targetDb, maxRefDb);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(targetGain, ctx.currentTime + 0.18);

    const nodes: AudioNode[] = [];

    // Primary broadband airflow / mechanical noise
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.createNoiseBuffer(ctx, profile === "compressor" || profile === "disposer" ? "brown" : "pink");
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    if (profile === "fan") {
      filter.type = "bandpass";
      filter.frequency.value = targetDb >= 48 ? 620 : 280;
      filter.Q.value = 0.65;
    } else if (profile === "compressor") {
      filter.type = "lowpass";
      filter.frequency.value = targetDb >= 48 ? 480 : 220;
      filter.Q.value = 1.2;
    } else if (profile === "vacuum") {
      filter.type = "bandpass";
      filter.frequency.value = targetDb >= 62 ? 1280 : 620;
      filter.Q.value = 0.9;
    } else if (profile === "blender") {
      filter.type = "bandpass";
      filter.frequency.value = targetDb >= 70 ? 1850 : 900;
      filter.Q.value = 0.75;
    } else {
      // disposer / dishwasher hum + airflow
      filter.type = "lowpass";
      filter.frequency.value = targetDb >= 45 ? 560 : 260;
      filter.Q.value = 0.9;
    }

    noiseSource.connect(filter);
    filter.connect(gain);
    noiseSource.start();
    nodes.push(noiseSource, filter);

    // Subtle motor harmonic oscillator for compressor/vacuum/blender realism
    if (profile === "compressor" || profile === "vacuum" || profile === "blender" || profile === "disposer") {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = profile === "blender" ? "sawtooth" : "triangle";
      osc.frequency.value =
        profile === "compressor" ? 120 : profile === "vacuum" ? 310 : profile === "blender" ? 440 : 145;
      oscGain.gain.value = profile === "compressor" ? 0.16 : profile === "blender" ? 0.11 : 0.08;
      osc.connect(oscGain);
      oscGain.connect(gain);
      osc.start();
      nodes.push(osc, oscGain);
    }

    gain.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = gain;
    this.analyser = analyser;
    this.activeNodes = nodes;
    this.isPlaying = true;
  }

  public updateLevel(profile: SoundProfile, targetDb: number, maxRefDb: number): void {
    if (!this.isPlaying || !this.ctx || !this.masterGain) {
      this.start(profile, targetDb, maxRefDb);
      return;
    }
    const nextGain = this.computeRelativeGain(targetDb, maxRefDb);
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(nextGain, now, 0.08);
    // Re-shape spectral filter smoothly when jumping between sleep & max
    const filter = this.activeNodes[1];
    if (filter && filter instanceof BiquadFilterNode) {
      const freq =
        profile === "fan"
          ? targetDb >= 48 ? 640 : 280
          : profile === "compressor"
            ? targetDb >= 48 ? 480 : 220
            : profile === "vacuum"
              ? targetDb >= 62 ? 1280 : 620
              : profile === "blender"
                ? targetDb >= 70 ? 1850 : 900
                : targetDb >= 45 ? 560 : 260;
      filter.frequency.setTargetAtTime(freq, now, 0.08);
    }
  }

  public getWaveform(out: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.isPlaying) return false;
    this.analyser.getByteTimeDomainData(out);
    return true;
  }

  public stopSound(): void {
    if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      } catch {
        // ignore closed audio context
      }
    }
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeNodes = [];
    this.masterGain = null;
    this.analyser = null;
    this.isPlaying = false;
  }

  public playing(): boolean {
    return this.isPlaying;
  }

  /**
   * Measures 3 seconds of local room relative RMS level using getUserMedia.
   * Returns an uncalibrated relative baseline estimate (30..75 scale) + raw dBFS,
   * never calibrated SPL dB. Zero audio leaves the browser.
   */
  public async sampleRoomRelativeLevel(durationMs = 2600): Promise<{
    estimatedRoomDb: number;
    dbfs: number;
    settingsApplied: string;
  }> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("이 브라우저에서는 마이크 측정을 지원하지 않습니다. 아래 방 기준 버튼을 선택해 주세요.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });
    this.micStream = stream;
    const ctx = this.ensureContext();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    this.micSource = source;
    this.micAnalyser = analyser;

    const trackSettings = stream.getAudioTracks()[0]?.getSettings?.();
    const agcOff = trackSettings?.autoGainControl === false;
    const nsOff = trackSettings?.noiseSuppression === false;
    const settingsApplied =
      agcOff && nsOff ? "AGC·노이즈억제 비활성 요청 반영" : "OS/브라우저 기본 마이크 보정 적용 가능";

    const buf = new Float32Array(analyser.fftSize);
    const samples: number[] = [];
    const started = performance.now();

    await new Promise<void>((resolve) => {
      const tick = () => {
        if (!this.micAnalyser) {
          resolve();
          return;
        }
        this.micAnalyser.getFloatTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) sumSq += buf[i] * buf[i];
        const rms = Math.sqrt(sumSq / buf.length);
        if (rms > 0) {
          samples.push(20 * Math.log10(rms));
        }
        if (performance.now() - started >= durationMs) {
          resolve();
        } else {
          window.setTimeout(tick, 80);
        }
      };
      tick();
    });

    this.stopMic();

    if (samples.length === 0) {
      return { estimatedRoomDb: 36, dbfs: -58, settingsApplied };
    }
    samples.sort((a, b) => a - b);
    const medianDbfs = samples[Math.floor(samples.length / 2)];
    // Map typical consumer mic dBFS (-68..-18) into relative room reference (28..72)
    const estimated = Math.round(Math.max(26, Math.min(72, medianDbfs + 94)));
    return {
      estimatedRoomDb: estimated,
      dbfs: Number(medianDbfs.toFixed(1)),
      settingsApplied,
    };
  }

  public stopMic(): void {
    try {
      this.micSource?.disconnect();
    } catch {
      // ignore
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) track.stop();
    }
    this.micSource = null;
    this.micAnalyser = null;
    this.micStream = null;
  }

  public dispose(): void {
    this.stopSound();
    this.stopMic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
