"use client";

export type SoundProfile = "fan" | "compressor" | "vacuum" | "disposer" | "blender";
export type MaskingTrack = "off" | "lullaby" | "voice";

/**
 * Pure Web Audio API relative appliance sound synthesizer, 11 PM bedroom masking lab
 * (synthesized gentle lullaby OR 2.5s local-RAM user voice loop — 0 bytes uploaded),
 * and optional local-only room level monitor.
 *
 * Scientific honesty rules built into the gain curve:
 * - Max mode is capped safely at 0.42 linear gain (ZERO dynamics compressor!) so clipping
 *   or automatic compression never shrinks the audible gap between quiet and loud modes.
 * - Quiet mode gain scales down by true relative amplitude ratio 10^((quietDb - loudDb) / 20),
 *   clamped to 0.014 minimum audible floor.
 * - Masking background track (lullaby / local user voice) stays at a fixed gentle reference
 *   gain (~0.085, mimicking ~35 dB quiet bedside conversation/lullaby) so switching from
 *   sleep mode (20~34 dB) to operating mode (49~72 dB) physically masks the soft track.
 */
export class AcousticPreviewEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private activeNodes: AudioNode[] = [];
  private isPlaying = false;

  // 11 PM masking layer (gentle lullaby OR local-RAM 2.5s recorded user voice)
  private maskingMode: MaskingTrack = "off";
  private maskingGain: GainNode | null = null;
  private maskingNodes: AudioNode[] = [];
  private maskingTimer: number | null = null;
  private recordedVoiceBuffer: AudioBuffer | null = null;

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

  public start(profile: SoundProfile, targetDb: number, maxRefDb: number, masking: MaskingTrack = "off"): void {
    this.stopSound();
    const ctx = this.ensureContext();
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    const targetGain = this.computeRelativeGain(targetDb, maxRefDb);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(targetGain, ctx.currentTime + 0.16);

    const nodes: AudioNode[] = [];
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = this.createNoiseBuffer(
      ctx,
      profile === "compressor" || profile === "disposer" ? "brown" : "pink"
    );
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
      filter.type = "lowpass";
      filter.frequency.value = targetDb >= 45 ? 560 : 260;
      filter.Q.value = 0.9;
    }

    noiseSource.connect(filter);
    filter.connect(gain);
    noiseSource.start();
    nodes.push(noiseSource, filter);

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
    this.setMaskingTrack(masking);
  }

  public setMaskingTrack(mode: MaskingTrack): void {
    this.stopMaskingLayer();
    this.maskingMode = mode;
    if (!this.isPlaying || !this.ctx || !this.analyser || mode === "off") return;

    const ctx = this.ctx;
    const mGain = ctx.createGain();
    mGain.gain.value = mode === "voice" ? 0.11 : 0.075;
    mGain.connect(this.analyser);
    this.maskingGain = mGain;

    if (mode === "voice" && this.recordedVoiceBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.recordedVoiceBuffer;
      src.loop = true;
      src.connect(mGain);
      src.start();
      this.maskingNodes = [src];
      return;
    }

    // Gentle synthesized 11 PM lullaby music-box cadence (no external files, zero copyright risk)
    const notes = [329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63, 261.63];
    let step = 0;
    const playNote = () => {
      if (!this.ctx || !this.maskingGain || this.maskingMode !== "lullaby") return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(notes[step % notes.length], now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.85, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      osc.connect(env);
      env.connect(this.maskingGain);
      osc.start(now);
      osc.stop(now + 0.76);
      step += 1;
    };
    playNote();
    this.maskingTimer = window.setInterval(playNote, 780);
  }

  private stopMaskingLayer(): void {
    if (this.maskingTimer !== null) {
      window.clearInterval(this.maskingTimer);
      this.maskingTimer = null;
    }
    for (const node of this.maskingNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.maskingNodes = [];
    try {
      this.maskingGain?.disconnect();
    } catch {
      // ignore
    }
    this.maskingGain = null;
  }

  /**
   * Records 2.5 seconds of the user's own quiet bedroom voice strictly into in-memory RAM AudioBuffer
   * (zero upload, zero persistence, discarded immediately on page close) to test real acoustic masking.
   */
  public async recordLocalVoiceSample(durationMs = 2500): Promise<boolean> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("이 브라우저에서는 마이크 녹음을 지원하지 않습니다. '밤 11시 자장가 얹기'로 바로 체험해 보세요.");
    }
    this.stopSound();
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    this.micStream = stream;
    const ctx = this.ensureContext();

    if (typeof MediaRecorder === "undefined") {
      this.stopMic();
      throw new Error("이 기기는 로컬 음성 캡처를 지원하지 않습니다. 자장가 배경음 모드를 사용해 주세요.");
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
      recorder.onerror = () => reject(new Error("음성 녹음 중 오류가 발생했습니다."));
    });

    recorder.start();
    await new Promise((r) => window.setTimeout(r, durationMs));
    if (recorder.state !== "inactive") recorder.stop();
    const blob = await done;
    this.stopMic();

    const arrBuf = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrBuf);
    // Normalize peak safely to 0.72 so voice volume stays realistic under appliance noise
    const ch = decoded.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
    if (peak > 0.01) {
      const scale = 0.72 / peak;
      for (let i = 0; i < ch.length; i++) ch[i] = Math.max(-0.9, Math.min(0.9, ch[i] * scale));
    }
    this.recordedVoiceBuffer = decoded;
    return true;
  }

  public hasRecordedVoice(): boolean {
    return this.recordedVoiceBuffer !== null;
  }

  public updateLevel(profile: SoundProfile, targetDb: number, maxRefDb: number): void {
    if (!this.isPlaying || !this.ctx || !this.masterGain) {
      this.start(profile, targetDb, maxRefDb, this.maskingMode);
      return;
    }
    const nextGain = this.computeRelativeGain(targetDb, maxRefDb);
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(nextGain, now, 0.08);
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
    this.stopMaskingLayer();
    if (this.ctx && this.masterGain) {
      try {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      } catch {
        // ignore
      }
    }
    for (const node of this.activeNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeNodes = [];
    this.masterGain = null;
    this.analyser = null;
    this.isPlaying = false;
  }

  public async sampleRoomRelativeLevel(durationMs = 2400): Promise<{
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
      agcOff && nsOff ? "AGC·노이즈억제 비활성 반영" : "OS/브라우저 기본 마이크 보정 가능";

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
        if (rms > 0) samples.push(20 * Math.log10(rms));
        if (performance.now() - started >= durationMs) resolve();
        else window.setTimeout(tick, 80);
      };
      tick();
    });

    this.stopMic();

    if (samples.length === 0) {
      return { estimatedRoomDb: 36, dbfs: -58, settingsApplied };
    }
    samples.sort((a, b) => a - b);
    const medianDbfs = samples[Math.floor(samples.length / 2)];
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
    this.recordedVoiceBuffer = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
