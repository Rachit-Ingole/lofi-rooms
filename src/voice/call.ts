const ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.cloudflare.com:3478" }]; // Free and unlimited. Only helps browsers find each other.
const GATHER_MS = 120;
const RETRY_MS = 8000;
const SPEAKING_LEVEL = 0.012;
const SPEAKING_HOLD_MS = 350;

interface Signal {
  description?: RTCSessionDescriptionInit;
  candidates?: RTCIceCandidateInit[];
}

/** Tells when a sound is loud enough to be somebody talking. */
export class Meter {
  private readonly analyser: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private heardAt = -Infinity;

  constructor(context: AudioContext, source: AudioNode) {
    this.analyser = new AnalyserNode(context, { fftSize: 1024 });
    this.samples = new Float32Array(this.analyser.fftSize);
    source.connect(this.analyser);
  }

  speaking(): boolean {
    this.analyser.getFloatTimeDomainData(this.samples);
    const loudness = Math.sqrt(this.samples.reduce((sum, v) => sum + v * v, 0) / this.samples.length);
    const now = performance.now();
    if (loudness > SPEAKING_LEVEL) this.heardAt = now;
    return now - this.heardAt < SPEAKING_HOLD_MS;
  }
}

/** A direct call with one other browser. One side starts it and also repairs it, so the two never talk over each other. */
export class Call {
  /** Set while the other side can't be reached. */
  trouble = false;
  private readonly pc = new RTCPeerConnection({ iceServers: ICE_SERVERS, bundlePolicy: "max-bundle" });
  private readonly gain: GainNode;
  private readonly player = new Audio();
  private sender: RTCRtpSender | null = null;
  private meter: Meter | null = null;
  private waiting: RTCIceCandidateInit[] = [];
  private early: RTCIceCandidateInit[] = [];
  private gathering?: number;
  private retry?: number;
  private attempts = 0;
  private work: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly context: AudioContext,
    output: AudioNode,
    private microphone: MediaStreamTrack | null,
    private readonly starts: boolean,
    private readonly send: (data: string) => void,
    private readonly onChange: () => void,
  ) {
    this.gain = new GainNode(context);
    this.gain.connect(output);
    const pc = this.pc;
    pc.ontrack = ({ track }) => this.play(new MediaStream([track]));
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate) return;
      this.waiting.push(candidate.toJSON());
      this.gathering ??= window.setTimeout(() => this.sendCandidates(), GATHER_MS); // Several in one message
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        this.attempts = 0;
        this.trouble = false;
        clearTimeout(this.retry);
        this.onChange();
      } else if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        this.watch();
      }
    };
    if (starts) {
      this.sender = pc.addTransceiver("audio", { direction: "sendrecv" }).sender;
      this.next(() => this.sender!.replaceTrack(this.microphone));
      this.offer(false);
    }
    this.watch();
  }

  /** 0 is silent, 1 is as sent, 2 is twice as loud. */
  setVolume(volume: number): void {
    this.gain.gain.setTargetAtTime(volume, this.context.currentTime, 0.02);
  }

  setMicrophone(track: MediaStreamTrack | null): void {
    this.microphone = track;
    this.next(() => this.sender?.replaceTrack(track));
  }

  speaking(): boolean {
    return this.pc.connectionState === "connected" && (this.meter?.speaking() ?? false);
  }

  receive(data: string): void {
    const signal = JSON.parse(data) as Signal;
    this.next(async () => {
      if (signal.description) {
        await this.pc.setRemoteDescription(signal.description);
        await Promise.all(this.early.splice(0).map((c) => this.pc.addIceCandidate(c)));
        if (signal.description.type === "offer") {
          const line = this.pc.getTransceivers()[0];
          if (line && !this.sender) {
            line.direction = "sendrecv";
            this.sender = line.sender;
            await this.sender.replaceTrack(this.microphone);
          }
          await this.pc.setLocalDescription();
          this.send(JSON.stringify({ description: this.pc.localDescription! } satisfies Signal));
        }
      }
      for (const candidate of signal.candidates ?? []) {
        if (this.pc.remoteDescription) await this.pc.addIceCandidate(candidate);
        else this.early.push(candidate);
      }
    });
  }

  close(): void {
    clearTimeout(this.retry);
    clearTimeout(this.gathering);
    this.pc.onconnectionstatechange = this.pc.onicecandidate = this.pc.ontrack = null;
    this.pc.close();
    this.player.srcObject = null;
    this.gain.disconnect();
  }

  /** Runs steps one after another, because the browser refuses overlapping changes to a call. */
  private next(step: () => unknown): void {
    this.work = this.work.then(() => (this.pc.connectionState === "closed" ? undefined : step())).catch((error) => {
      if (this.pc.connectionState !== "closed") console.warn("Voice call step failed", error);
    });
  }

  private offer(iceRestart: boolean): void {
    this.next(async () => {
      await this.pc.setLocalDescription(await this.pc.createOffer({ iceRestart }));
      this.send(JSON.stringify({ description: this.pc.localDescription! } satisfies Signal));
    });
  }

  private sendCandidates(): void {
    this.gathering = undefined;
    this.send(JSON.stringify({ candidates: this.waiting.splice(0) } satisfies Signal));
  }

  /** Checks back soon, and tries again if the call still isn't working. */
  private watch(): void {
    clearTimeout(this.retry);
    this.retry = window.setTimeout(() => {
      if (this.pc.connectionState === "connected") return;
      this.attempts++;
      this.trouble = true;
      this.onChange();
      if (this.starts) this.offer(true);
      this.watch();
    }, Math.min(60_000, RETRY_MS * 1.6 ** this.attempts));
  }

  private play(stream: MediaStream): void {
    // Chrome only lets a call through to Web Audio while an audio element is also playing it.
    this.player.muted = true;
    this.player.srcObject = stream;
    void this.player.play().catch(() => {});
    const source = this.context.createMediaStreamSource(stream);
    source.connect(this.gain);
    this.meter = new Meter(this.context, source);
  }
}
