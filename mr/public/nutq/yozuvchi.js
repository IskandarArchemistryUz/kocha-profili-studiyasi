/** Mikrofondagi tovushni 64 ms lik boʻlaklarga yigʻib uzatadi (brauzer uni 8 ms dan beradi) */
registerProcessor('yozuvchi', class extends AudioWorkletProcessor {
  boʻlak = new Float32Array(1024); joy = 0;
  process([[kanal]]) {
    if (kanal) { this.boʻlak.set(kanal, this.joy); this.joy += kanal.length; if (this.joy === this.boʻlak.length) { this.port.postMessage(this.boʻlak.slice()); this.joy = 0; } }
    return true;
  }
});
