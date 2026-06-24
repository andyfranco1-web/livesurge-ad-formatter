// Reel Studio rendering engine — shared draw/timeline helpers used by both the
// live preview (canvas + requestAnimationFrame) and the export pass
// (canvas.captureStream + MediaRecorder). Keeping the drawing logic here means
// what you preview is exactly what you export.

export const REEL = { W: 1080, H: 1920 }; // Instagram Reel canvas (9:16 @ 1080p)
export const PREVIEW = { W: 540, H: 960 }; // half-res for smooth preview

export const DEFAULT_IMAGE_DURATION = 3; // seconds per still

// ---- time / duration -------------------------------------------------------

export const formatTime = (s) => {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const tenths = Math.floor((s * 10) % 10);
  return `${m}:${sec.toString().padStart(2, '0')}.${tenths}`;
};

// Effective on-screen duration of a clip, honoring image duration and video trim.
export const clipDuration = (clip) => {
  if (clip.type === 'image') return Math.max(0.2, clip.duration || DEFAULT_IMAGE_DURATION);
  const start = clip.trimStart || 0;
  const end = clip.trimEnd != null ? clip.trimEnd : (clip.naturalDuration || 0);
  return Math.max(0.2, end - start);
};

// Build an ordered timeline of absolute [start, end] segments + total length.
export const buildTimeline = (clips) => {
  let t = 0;
  const segments = clips.map((clip) => {
    const dur = clipDuration(clip);
    const seg = { clip, start: t, end: t + dur, dur };
    t += dur;
    return seg;
  });
  return { segments, total: t };
};

export const segmentAt = (timeline, t) => {
  const { segments, total } = timeline;
  if (!segments.length) return null;
  if (t >= total) return segments[segments.length - 1];
  return segments.find((s) => t >= s.start && t < s.end) || segments[0];
};

// ---- drawing ---------------------------------------------------------------

const mediaSize = (m) => ({
  w: m.videoWidth || m.naturalWidth || m.width || 0,
  h: m.videoHeight || m.naturalHeight || m.height || 0,
});

const drawCover = (ctx, m, cw, ch, scaleBoost = 1) => {
  const { w, h } = mediaSize(m);
  if (!w || !h) return;
  const scale = Math.max(cw / w, ch / h) * scaleBoost;
  const dw = w * scale;
  const dh = h * scale;
  ctx.drawImage(m, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
};

const drawContain = (ctx, m, cw, ch) => {
  const { w, h } = mediaSize(m);
  if (!w || !h) return;
  const scale = Math.min(cw / w, ch / h);
  const dw = w * scale;
  const dh = h * scale;
  ctx.drawImage(m, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
};

// Render one media element (image or video frame) into the 9:16 frame.
// fit: 'cover' crops to fill; 'fit' letterboxes the full frame over a blurred fill.
export const drawMedia = (ctx, m, cw, ch, fit) => {
  if (!m) return;
  const { w, h } = mediaSize(m);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, cw, ch);
  if (!w || !h) return;
  if (fit === 'fit') {
    ctx.save();
    ctx.filter = 'blur(28px)';
    drawCover(ctx, m, cw, ch, 1.12);
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, 0, cw, ch);
    drawContain(ctx, m, cw, ch);
  } else {
    drawCover(ctx, m, cw, ch);
  }
};

const wrapText = (ctx, text, maxWidth) => {
  const lines = [];
  text.split('\n').forEach((paragraph) => {
    if (paragraph === '') { lines.push(''); return; }
    const words = paragraph.split(/\s+/);
    let line = '';
    words.forEach((word) => {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);
  });
  return lines;
};

// Draw the caption overlay with a legible shadow. position: top | center | bottom.
export const drawCaption = (ctx, caption, cw, ch) => {
  if (!caption || !caption.show || !caption.text.trim()) return;
  const fontSize = Math.round(ch * 0.042);
  const lineHeight = fontSize * 1.25;
  const pad = cw * 0.07;
  ctx.font = `700 ${fontSize}px Inter, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrapText(ctx, caption.text, cw - pad * 2);
  const blockH = lines.length * lineHeight;

  let top;
  if (caption.position === 'top') top = ch * 0.12;
  else if (caption.position === 'center') top = (ch - blockH) / 2;
  else top = ch * 0.80 - blockH; // bottom, above the IG action UI safe zone

  lines.forEach((ln, i) => {
    const y = top + i * lineHeight + lineHeight / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = fontSize * 0.35;
    ctx.shadowOffsetY = 2;
    ctx.lineWidth = fontSize * 0.14;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(ln, cw / 2, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(ln, cw / 2, y);
    ctx.restore();
  });
};

// Optional progress bar across the top, mimicking Reels' segment indicator.
export const drawProgress = (ctx, timeline, t, cw, ch) => {
  if (!timeline.total) return;
  const barY = ch * 0.018;
  const barH = Math.max(3, ch * 0.004);
  const gap = cw * 0.012;
  const segs = timeline.segments;
  const usable = cw - cw * 0.06 - gap * (segs.length - 1);
  let x = cw * 0.03;
  segs.forEach((s) => {
    const w = (s.dur / timeline.total) * usable;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, barY, w, barH);
    const filled = Math.min(1, Math.max(0, (t - s.start) / s.dur));
    if (filled > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, barY, w * filled, barH);
    }
    x += w + gap;
  });
};

// ---- recorder format -------------------------------------------------------

// Prefer MP4 (Instagram-ready, Safari) when the browser can record it, else WebM.
export const pickRecorderType = () => {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    { mimeType: 'video/mp4;codecs=h264,aac', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c.mimeType)) || null;
};

export const supportsExport = () =>
  typeof MediaRecorder !== 'undefined' &&
  typeof HTMLCanvasElement !== 'undefined' &&
  !!HTMLCanvasElement.prototype.captureStream &&
  !!pickRecorderType();
