// 브라우저 음성 API 대역(mock). 실제 기기 검증을 대체하지 않습니다.
// window.__spoken: TTS로 말한 문장 기록 / window.__sttQueue: 다음 인식 결과로 돌려줄 문장들
(() => {
  window.__spoken = [];
  window.__sttQueue = [];
  window.__sttStarts = 0;
  window.__sttActive = false;
  window.__ttsSpeakingDuringStt = 0;
  const speakDelay = () => (window.__ttsDelay ?? 20);
  class Utt { constructor(t) { this.text = t; this.lang = 'ko-KR'; this.onend = null; this.onerror = null; } }
  const synth = {
    speaking: false, pending: false, _cur: null, _t: 0,
    getVoices: () => [{ name: 'Mock Korean', lang: 'ko-KR', voiceURI: 'mock-ko', localService: true }],
    addEventListener() {}, removeEventListener() {},
    speak(u) {
      if (window.__sttActive) window.__ttsSpeakingDuringStt++;
      if (u.text.trim()) window.__spoken.push(u.text);
      this.speaking = true; this._cur = u;
      this._t = setTimeout(() => { this.speaking = false; this._cur = null; u.onend && u.onend({}); }, speakDelay());
    },
    cancel() { clearTimeout(this._t); const u = this._cur; this.speaking = false; this._cur = null; if (u && u.onerror) u.onerror({ error: 'interrupted' }); },
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.SpeechSynthesisUtterance = Utt;
  if (window.__noSTT) { delete window.webkitSpeechRecognition; delete window.SpeechRecognition; return; }
  class Rec {
    constructor() { this.lang = 'ko-KR'; this._ended = false; }
    start() {
      window.__sttStarts++; window.__sttActive = true;
      if (window.speechSynthesis.speaking) window.__ttsSpeakingDuringStt++;
      setTimeout(() => {
        this.onstart && this.onstart();
        setTimeout(() => {
          if (this._ended) return;
          if (window.__sttDeny) { this.onerror && this.onerror({ error: 'not-allowed' }); return this._end(); }
          const t = window.__sttQueue.shift();
          if (t === undefined) { this.onerror && this.onerror({ error: 'no-speech' }); return this._end(); }
          const alt = [{ transcript: t, confidence: 0.85 }];
          const res = [alt]; res[0].length = 1; res.length = 1;
          this.onresult && this.onresult({ results: [Object.assign([alt[0]], { isFinal: true })] });
          this._end();
        }, 60);
      }, 10);
    }
    _end() { if (this._ended) return; this._ended = true; window.__sttActive = false; this.onend && this.onend(); }
    stop() { this._end(); }
    abort() { if (!this._ended) { this.onerror && this.onerror({ error: 'aborted' }); this._end(); } }
  }
  window.SpeechRecognition = Rec;
  window.webkitSpeechRecognition = Rec;
})();
