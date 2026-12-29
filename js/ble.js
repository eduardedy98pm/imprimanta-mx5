// Legătura Web Bluetooth cu imprimanta.
import { cmd, parseFrames, parseState, isWorking } from './protocol.js';
const uuid = s => `0000${s}-0000-1000-8000-00805f9b34fb`;
const SERVICES = ['ae30', 'af30', 'ff00', 'ae00'].map(uuid), TX = uuid('ae01'), RX = uuid('ae02');
const NAMES = ['MX', 'GB0', 'GT01', 'YT01', 'PD01', 'SC03', '_ZZ00', 'X5', 'X6'];
const LOST = 'Conexiunea cu imprimanta s-a întrerupt.';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const hex = a => [...a].map(b => b.toString(16).padStart(2, '0')).join(' ');
export class Cancelled extends Error { constructor() { super('Tipărire oprită'); } }

export class Printer extends EventTarget {
  state = 'off';            // off | connecting | ready | printing
  alerts = []; working = false; paused = false; device = null; tx = null; info = ''; log = []; cancelFlag = false;

  static supported() { return !!navigator.bluetooth; }
  get name() { return this.device?.name || 'Imprimantă'; }
  get connected() { return !!this.tx && !!this.device?.gatt.connected; }
  #emit() { this.dispatchEvent(new Event('change')); }
  #set(s) { this.state = s; this.#emit(); }
  #log(dir, msg) { this.log.push(`${new Date().toLocaleTimeString('ro-RO')} ${dir} ${msg}`); if (this.log.length > 300) this.log.shift(); this.dispatchEvent(new Event('log')); }

  async connect({ all = false, pick = false } = {}) {
    if (this.connected && !pick) return;
    if (!Printer.supported()) throw new Error('Browserul acesta nu are Web Bluetooth. Folosește Chrome sau Edge pe Android, Windows, Mac ori Linux.');
    const before = this.state;
    try {
      if (!this.device || pick) {
        const dev = await navigator.bluetooth.requestDevice(all
          ? { acceptAllDevices: true, optionalServices: SERVICES }
          : { filters: [...NAMES.map(namePrefix => ({ namePrefix })), { services: [SERVICES[0]] }, { services: [SERVICES[1]] }], optionalServices: SERVICES });
        if (this.device && this.device !== dev) this.disconnect();
        if (this.device !== dev) dev.addEventListener('gattserverdisconnected', () => { if (dev === this.device) this.#lost(); });
        this.device = dev;
      }
      this.#set('connecting');
      let err;
      for (let i = 0; i < 3; i++) {
        try { await this.#open(); err = null; break; } catch (e) { err = e; this.#log('!', e.message); if (/AE01/.test(e.message)) break; await sleep(500); }
      }
      if (err) { this.device.gatt.disconnect(); throw err; }
      this.#log('·', 'conectat la ' + this.name);
      this.#set('ready');
      await this.query();
    } catch (e) {
      if (e.name === 'NotFoundError') { this.#set(this.connected ? before : 'off'); return Promise.reject(Object.assign(new Error('Nu ai ales nicio imprimantă.'), { quiet: true })); }
      this.tx = null; this.#set('off'); throw e;
    }
  }
  async #open() {
    const gatt = await this.device.gatt.connect();
    let tx, rx;
    for (const s of await gatt.getPrimaryServices()) for (const c of await s.getCharacteristics()) { if (c.uuid === TX) tx = c; if (c.uuid === RX) rx = c; }
    if (!tx) throw new Error('Dispozitivul nu are canalul AE01, deci nu pare o imprimantă din familia MX06.');
    if (rx) { rx.addEventListener('characteristicvaluechanged', this.#onNotify); await rx.startNotifications(); }
    this.tx = tx; this.paused = false; this.chunk = null;
  }
  #lost() { this.tx = null; this.paused = false; this.alerts = []; this.#log('·', 'deconectat'); this.#set('off'); }
  disconnect() { this.device?.gatt.disconnect(); if (this.tx) this.#lost(); }

  #onNotify = e => {
    const v = e.target.value, bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    this.#log('←', hex(bytes));
    for (const f of parseFrames(bytes)) {
      if (f.cmd === 0xae) this.paused = f.data[0] === 0x10;
      if (f.cmd === 0xa3 && f.data.length) { this.alerts = parseState(f.data[0]); this.working = isWorking(f.data[0]); this.dispatchEvent(new Event('state')); }
      if (f.cmd === 0xa8) this.info = String.fromCharCode(...f.data).replace(/[^\x20-\x7e]/g, ' ').trim();
    }
    this.#emit();
  };

  async #write(bytes) {
    for (let i = 0, fails = 0; i < bytes.length;) {
      while (this.paused && !this.cancelFlag) { if (!this.connected) throw new Error(LOST); await sleep(40); }
      const part = bytes.slice(i, i + this.chunk);
      try {
        if (!this.tx) throw new Error(LOST);
        await (this.tx.properties?.writeWithoutResponse === false ? this.tx.writeValueWithResponse(part) : this.tx.writeValueWithoutResponse(part));
        i += part.length; fails = 0; await sleep(this.delay);
      } catch (e) {
        if (!this.connected || ++fails > 6) throw e;
        // pachet prea mare pentru MTU sau coadă plină: micșorăm și reluăm
        this.chunk = Math.max(20, this.chunk >> 1); this.#log('!', `${e.message}; pachete de ${this.chunk} octeți`); await sleep(120);
      }
    }
  }

  /** Trimite cadrele, respectând pauzele cerute de imprimantă. */
  async send(packets, { chunk = 180, delay = 20, onProgress, job = false, onCancel = [] } = {}) {
    if (this.busy) throw new Error('Imprimanta lucrează deja.');
    if (!this.connected) await this.connect();
    this.busy = true; this.cancelFlag = false; this.chunk = Math.min(this.chunk ?? chunk, chunk); this.delay = delay;
    if (job) this.#set('printing');
    const total = packets.reduce((s, p) => s + p.length, 0); let sent = 0, buf = [], size = 0;
    this.#log('→', job ? `lucrare: ${packets.length} cadre, ${total} octeți` : packets.map(hex).join(' | ').slice(0, 400));
    const flush = async () => {
      if (!size) return;
      const all = new Uint8Array(size); let o = 0; for (const p of buf) { all.set(p, o); o += p.length; }
      buf = []; await this.#write(all); sent += size; size = 0; onProgress?.(sent / total);
    };
    try {
      for (const p of packets) {
        if (this.cancelFlag) break;
        buf.push(p); size += p.length;
        if (size >= this.chunk * 4) await flush();
      }
      await flush();
      if (this.cancelFlag) { await this.#write(onCancel.reduce((a, p) => { const r = new Uint8Array(a.length + p.length); r.set(a); r.set(p, a.length); return r; }, new Uint8Array(0))); throw new Cancelled(); }
    } finally { this.busy = false; if (job) this.#set(this.connected ? 'ready' : 'off'); }
  }
  cancel() { this.cancelFlag = true; }
  /** Întreabă starea și așteaptă răspunsul. false dacă imprimanta nu răspunde la timp. */
  async status(ms = 900) {
    let done, timer; const got = new Promise(ok => { done = () => ok(true); timer = setTimeout(() => ok(false), ms); });
    this.addEventListener('state', done, { once: true });
    try { await this.send([cmd.state()]); return await got; } finally { clearTimeout(timer); this.removeEventListener('state', done); }
  }
  /** După trimitere, așteaptă cât imprimanta spune că lucrează. false dacă nu se știe cum s-a terminat. */
  async settle(max = 20000) {
    const end = Date.now() + max;
    while (this.connected && Date.now() < end) { await sleep(500); if (this.busy) return false; if (!await this.status()) return false; if (!this.working) return true; }
    return false;
  }
  query() { return this.send([cmd.state(), cmd.info()]); }
}
