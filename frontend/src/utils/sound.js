/**
 * Phát âm thanh thông báo nhẹ bằng Web Audio API khi có tin nhắn mới.
 * Tự bỏ qua an toàn nếu trình duyệt chưa cho phép phát âm thanh.
 */
export function playMessagePing() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // Ignore audio context restrictions
  }
}
