import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Film, ImagePlus, Upload, Trash2, ArrowUp, ArrowDown, Play, Pause,
  Music, Download, Scissors, Crop, Maximize, Type, X, Loader2, AlertTriangle, Clock,
} from 'lucide-react';
import {
  REEL, PREVIEW, DEFAULT_IMAGE_DURATION, formatTime, clipDuration, buildTimeline,
  segmentAt, drawMedia, drawCaption, drawProgress, pickRecorderType, supportsExport,
} from './reelEngine';

let CLIP_SEQ = 0;
const newId = () => `clip_${++CLIP_SEQ}`;

const isVideo = (file) => file.type.startsWith('video/');
const isImage = (file) => file.type.startsWith('image/');

// Load a fresh <video> element for a clip url and resolve once metadata is ready.
const makeVideoEl = (url, muted = true) =>
  new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.src = url;
    v.muted = muted;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    v.onloadeddata = () => resolve(v);
    v.onerror = () => reject(new Error('video load failed'));
  });

const makeImageEl = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed'));
    img.src = url;
  });

export default function ReelStudio() {
  const [clips, setClips] = useState([]);
  const [fit, setFit] = useState('cover'); // 'cover' | 'fit'
  const [caption, setCaption] = useState({ text: '', position: 'bottom', show: true });
  const [music, setMusic] = useState(null); // { name, url, volume }
  const [muteClips, setMuteClips] = useState(true);
  const [showSegments, setShowSegments] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0); // throttled, for the scrubber UI
  const [dragOver, setDragOver] = useState(false);
  const [loadingCount, setLoadingCount] = useState(0);

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportResult, setExportResult] = useState(null); // { url, name }
  const [exportError, setExportError] = useState(null);

  const canvasRef = useRef(null);
  const mediaMap = useRef({}); // id -> HTMLImageElement | HTMLVideoElement (for preview)
  const playheadRef = useRef(0);
  const rafRef = useRef(null);
  const lastUiUpdate = useRef(0);
  const activeSegId = useRef(null);
  const fileInputRef = useRef(null);
  const musicInputRef = useRef(null);

  const timeline = buildTimeline(clips);
  const total = timeline.total;
  const canExport = supportsExport();

  // ---- media lifecycle -----------------------------------------------------

  const addFiles = useCallback(async (fileList) => {
    const files = Array.from(fileList).filter((f) => isVideo(f) || isImage(f));
    if (!files.length) return;
    setLoadingCount((c) => c + files.length);
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const id = newId();
      try {
        if (isVideo(file)) {
          const el = await makeVideoEl(url, true);
          mediaMap.current[id] = el;
          const dur = isFinite(el.duration) ? el.duration : 5;
          setClips((prev) => [...prev, {
            id, type: 'video', name: file.name, url,
            naturalDuration: dur, trimStart: 0, trimEnd: dur,
          }]);
        } else {
          const el = await makeImageEl(url);
          mediaMap.current[id] = el;
          setClips((prev) => [...prev, {
            id, type: 'image', name: file.name, url,
            duration: DEFAULT_IMAGE_DURATION,
          }]);
        }
      } catch {
        URL.revokeObjectURL(url);
      } finally {
        setLoadingCount((c) => Math.max(0, c - 1));
      }
    }
  }, []);

  const removeClip = (id) => {
    setClips((prev) => prev.filter((c) => c.id !== id));
    const el = mediaMap.current[id];
    if (el && el.src) URL.revokeObjectURL(el.src);
    delete mediaMap.current[id];
  };

  const clearAll = () => {
    if (clips.length && !confirm('Remove all clips from this reel?')) return;
    clips.forEach((c) => { if (c.url) URL.revokeObjectURL(c.url); });
    mediaMap.current = {};
    setClips([]);
    stopPlayback();
    seekTo(0);
  };

  const moveClip = (index, dir) => {
    setClips((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const updateClip = (id, patch) =>
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  useEffect(() => () => {
    // unmount cleanup
    Object.values(mediaMap.current).forEach((el) => { if (el && el.src) URL.revokeObjectURL(el.src); });
    if (music) URL.revokeObjectURL(music.url);
    cancelAnimationFrame(rafRef.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- music ---------------------------------------------------------------

  const addMusic = (file) => {
    if (!file || !file.type.startsWith('audio/')) return;
    if (music) URL.revokeObjectURL(music.url);
    setMusic({ name: file.name, url: URL.createObjectURL(file), volume: 0.8 });
  };
  const removeMusic = () => {
    if (music) URL.revokeObjectURL(music.url);
    setMusic(null);
  };

  // ---- preview rendering ---------------------------------------------------

  const drawAt = useCallback((t, live) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const cw = canvas.width, ch = canvas.height;
    const tl = buildTimeline(clips);
    const seg = segmentAt(tl, t);

    if (!seg) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, cw, ch);
      return;
    }

    const clip = seg.clip;
    // Pause any video that isn't the active one.
    clips.forEach((c) => {
      if (c.type === 'video' && c.id !== clip.id) {
        const el = mediaMap.current[c.id];
        if (el && !el.paused) el.pause();
      }
    });

    if (clip.type === 'video') {
      const el = mediaMap.current[clip.id];
      if (el) {
        const localT = (clip.trimStart || 0) + (t - seg.start);
        if (activeSegId.current !== clip.id) {
          activeSegId.current = clip.id;
          try { el.currentTime = localT; } catch { /* not seekable yet */ }
          if (live) el.play().catch(() => {});
        } else if (Math.abs(el.currentTime - localT) > 0.34) {
          try { el.currentTime = localT; } catch { /* ignore */ }
        }
        if (!live && !el.paused) el.pause();
        drawMedia(ctx, el, cw, ch, fit);
      }
    } else {
      activeSegId.current = clip.id;
      drawMedia(ctx, mediaMap.current[clip.id], cw, ch, fit);
    }

    if (showSegments) drawProgress(ctx, tl, t, cw, ch);
    drawCaption(ctx, caption, cw, ch);
  }, [clips, fit, caption, showSegments]);

  // Redraw the current frame whenever settings change while paused.
  useEffect(() => {
    if (!isPlaying) drawAt(playheadRef.current, false);
  }, [drawAt, isPlaying]);

  const stopPlayback = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    setIsPlaying(false);
    Object.values(mediaMap.current).forEach((el) => {
      if (el && typeof el.pause === 'function' && !el.paused) el.pause();
    });
  }, []);

  const seekTo = useCallback((t) => {
    const clamped = Math.max(0, Math.min(t, total || 0));
    playheadRef.current = clamped;
    setPlayhead(clamped);
    activeSegId.current = null; // force re-seek of the underlying video
    drawAt(clamped, false);
  }, [drawAt, total]);

  const play = useCallback(() => {
    if (!clips.length) return;
    if (playheadRef.current >= total - 0.05) playheadRef.current = 0;
    activeSegId.current = null;
    setIsPlaying(true);
    const startWall = performance.now() - playheadRef.current * 1000;
    const tick = (now) => {
      const t = (now - startWall) / 1000;
      if (t >= total) {
        playheadRef.current = total;
        setPlayhead(total);
        drawAt(total, true);
        stopPlayback();
        return;
      }
      playheadRef.current = t;
      drawAt(t, true);
      if (now - lastUiUpdate.current > 80) {
        lastUiUpdate.current = now;
        setPlayhead(t);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [clips.length, total, drawAt, stopPlayback]);

  const togglePlay = () => (isPlaying ? stopPlayback() : play());

  // ---- export --------------------------------------------------------------

  const handleExport = async () => {
    if (!clips.length || exporting) return;
    stopPlayback();
    if (exportResult) { URL.revokeObjectURL(exportResult.url); setExportResult(null); }
    setExportError(null);
    setExporting(true);
    setExportProgress(0);

    const recType = pickRecorderType();
    const cleanup = [];
    let audioCtx;
    try {
      const { W, H } = REEL;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      const fps = 30;
      const stream = canvas.captureStream(fps);

      // Build a fresh, isolated set of media elements for export so we never
      // entangle the preview elements with the WebAudio graph.
      const exMedia = {};
      const tl = buildTimeline(clips);
      const wantClipAudio = !muteClips && clips.some((c) => c.type === 'video');
      const needsAudio = !!music || wantClipAudio;

      let audioDest;
      if (needsAudio) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          audioCtx = new AC();
          audioDest = audioCtx.createMediaStreamAudioDestinationNode();
        }
      }

      for (const clip of clips) {
        if (clip.type === 'image') {
          exMedia[clip.id] = await makeImageEl(clip.url);
        } else {
          const routed = wantClipAudio && !!audioCtx;
          const el = await makeVideoEl(clip.url, !routed);
          exMedia[clip.id] = el;
          if (routed) {
            try {
              const src = audioCtx.createMediaElementSource(el);
              const g = audioCtx.createGain();
              g.gain.value = 1;
              src.connect(g).connect(audioDest);
            } catch { /* fall back to silent clip */ }
          }
        }
      }

      let musicEl;
      if (music && audioCtx) {
        musicEl = new Audio(music.url);
        musicEl.crossOrigin = 'anonymous';
        musicEl.loop = true;
        try {
          const src = audioCtx.createMediaElementSource(musicEl);
          const g = audioCtx.createGain();
          g.gain.value = music.volume;
          src.connect(g).connect(audioDest);
        } catch { musicEl = null; }
      }

      if (audioDest) {
        audioDest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
      }

      const rec = new MediaRecorder(stream, {
        mimeType: recType.mimeType,
        videoBitsPerSecond: 8_000_000,
      });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise((res) => { rec.onstop = res; });

      rec.start(100);
      if (audioCtx && audioCtx.state === 'suspended') { try { await audioCtx.resume(); } catch { /* ignore */ } }
      if (musicEl) { try { musicEl.currentTime = 0; await musicEl.play(); } catch { /* ignore */ } }

      // Drive the whole reel in real time while the recorder captures the canvas.
      await new Promise((resolve) => {
        const startWall = performance.now();
        let curId = null;
        const step = (now) => {
          const t = (now - startWall) / 1000;
          if (t >= tl.total) {
            const seg = tl.segments[tl.segments.length - 1];
            renderExportFrame(ctx, exMedia, seg, tl, tl.total - 0.001, W, H);
            setExportProgress(1);
            resolve();
            return;
          }
          const seg = segmentAt(tl, t);
          // Manage the active video element's playback for this segment.
          if (seg.clip.id !== curId) {
            curId = seg.clip.id;
            Object.entries(exMedia).forEach(([id, el]) => {
              if (el.pause && id !== curId && !el.paused) el.pause();
            });
            if (seg.clip.type === 'video') {
              const el = exMedia[seg.clip.id];
              try { el.currentTime = seg.clip.trimStart || 0; } catch { /* ignore */ }
              if (el.play) el.play().catch(() => {});
            }
          }
          renderExportFrame(ctx, exMedia, seg, tl, t, W, H);
          setExportProgress(Math.min(0.99, t / tl.total));
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      rec.stop();
      if (musicEl) musicEl.pause();
      await stopped;

      const blob = new Blob(chunks, { type: recType.mimeType });
      const url = URL.createObjectURL(blob);
      const stamp = new Date().toISOString().slice(0, 10);
      setExportResult({ url, name: `livesurge-reel-${stamp}.${recType.ext}`, ext: recType.ext, size: blob.size });
    } catch (err) {
      setExportError(err && err.message ? err.message : 'Export failed');
    } finally {
      cleanup.forEach((fn) => fn());
      if (audioCtx) { try { await audioCtx.close(); } catch { /* ignore */ } }
      setExporting(false);
    }
  };

  // Frame renderer used during export (mirrors drawAt but with export media map).
  const renderExportFrame = (ctx, media, seg, tl, t, cw, ch) => {
    drawMedia(ctx, media[seg.clip.id], cw, ch, fit);
    if (showSegments) drawProgress(ctx, tl, t, cw, ch);
    drawCaption(ctx, caption, cw, ch);
  };

  // ---- UI ------------------------------------------------------------------

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
  };

  const lengthHint = (() => {
    if (!total) return null;
    if (total < 3) return { tone: 'warn', msg: `${formatTime(total)} — Reels under 3s may be rejected. Add more.` };
    if (total > 90) return { tone: 'warn', msg: `${formatTime(total)} — over 90s. Trim clips or remove some.` };
    return { tone: 'ok', msg: `${formatTime(total)} — good Reel length (3–90s).` };
  })();

  return (
    <div className="reel-root">
      {/* LEFT: builder */}
      <div>
        <div
          className={`reel-drop ${dragOver ? 'over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef} type="file" accept="video/*,image/*" multiple
            style={{ display: 'none' }}
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
          />
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginBottom: '10px' }}>
            <Film size={22} /><ImagePlus size={22} />
          </div>
          <div style={{ fontWeight: 600, fontSize: '14px', color: '#e8e8e8' }}>
            Drop video clips & images here
          </div>
          <div style={{ fontSize: '12px', color: '#888', marginTop: '4px' }}>
            or click to browse · MP4, MOV, WebM, JPG, PNG
          </div>
          {loadingCount > 0 && (
            <div style={{ fontSize: '12px', color: '#d4ff00', marginTop: '10px', display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center' }}>
              <Loader2 size={13} className="spin" /> Loading {loadingCount}…
            </div>
          )}
        </div>

        {/* Clip list / timeline */}
        {clips.length > 0 && (
          <div style={{ marginTop: '18px' }}>
            <div className="field-label" style={{ marginBottom: '10px' }}>
              <span>Sequence · {clips.length} clip{clips.length > 1 ? 's' : ''}</span>
              <button className="reel-link danger" onClick={clearAll}><Trash2 size={12} /> Clear all</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {clips.map((clip, i) => (
                <div key={clip.id} className="reel-clip">
                  <div className="reel-clip-idx">{i + 1}</div>
                  <div className="reel-thumb">
                    {clip.type === 'video'
                      ? <video src={clip.url} muted playsInline preload="metadata" />
                      : <img src={clip.url} alt="" />}
                    <span className="reel-thumb-badge">
                      {clip.type === 'video' ? <Film size={10} /> : <ImagePlus size={10} />}
                    </span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="reel-clip-name" title={clip.name}>{clip.name}</div>
                    {clip.type === 'image' ? (
                      <label className="reel-mini">
                        <Clock size={11} /> Duration
                        <input
                          type="number" min="0.2" step="0.5" value={clip.duration}
                          onChange={(e) => updateClip(clip.id, { duration: parseFloat(e.target.value) || DEFAULT_IMAGE_DURATION })}
                        /> s
                      </label>
                    ) : (
                      <div className="reel-mini" style={{ flexWrap: 'wrap' }}>
                        <Scissors size={11} />
                        <span>Trim</span>
                        <input
                          type="number" min="0" step="0.5" value={Number(clip.trimStart.toFixed(2))}
                          onChange={(e) => {
                            const v = Math.max(0, Math.min(parseFloat(e.target.value) || 0, (clip.trimEnd ?? clip.naturalDuration) - 0.2));
                            updateClip(clip.id, { trimStart: v });
                          }}
                        />
                        <span>→</span>
                        <input
                          type="number" min="0" step="0.5" value={Number((clip.trimEnd ?? clip.naturalDuration).toFixed(2))}
                          onChange={(e) => {
                            const v = Math.min(clip.naturalDuration, Math.max(parseFloat(e.target.value) || 0, (clip.trimStart || 0) + 0.2));
                            updateClip(clip.id, { trimEnd: v });
                          }}
                        />
                        <span style={{ color: '#666' }}>/ {formatTime(clip.naturalDuration)}</span>
                      </div>
                    )}
                  </div>
                  <div className="reel-clip-dur">{formatTime(clipDuration(clip))}</div>
                  <div className="reel-clip-actions">
                    <button className="icon-btn" disabled={i === 0} onClick={() => moveClip(i, -1)} title="Move up"><ArrowUp size={13} /></button>
                    <button className="icon-btn" disabled={i === clips.length - 1} onClick={() => moveClip(i, 1)} title="Move down"><ArrowDown size={13} /></button>
                    <button className="icon-btn danger" onClick={() => removeClip(clip.id)} title="Remove"><X size={13} /></button>
                  </div>
                </div>
              ))}
            </div>

            {lengthHint && (
              <div className={`reel-hint ${lengthHint.tone}`}>
                {lengthHint.tone === 'warn' ? <AlertTriangle size={13} /> : <Clock size={13} />}
                {lengthHint.msg}
              </div>
            )}
          </div>
        )}

        {/* Options */}
        {clips.length > 0 && (
          <div className="reel-panel">
            <div className="reel-panel-title">Framing</div>
            <div className="reel-seg-toggle">
              <button className={fit === 'cover' ? 'active' : ''} onClick={() => setFit('cover')}><Crop size={13} /> Fill (crop)</button>
              <button className={fit === 'fit' ? 'active' : ''} onClick={() => setFit('fit')}><Maximize size={13} /> Fit (blur bars)</button>
            </div>
            <label className="reel-check">
              <input type="checkbox" checked={showSegments} onChange={(e) => setShowSegments(e.target.checked)} />
              Show segment progress bar
            </label>

            <div className="reel-panel-title" style={{ marginTop: '16px' }}><Type size={12} /> Caption</div>
            <textarea
              className="field-textarea"
              rows={2}
              placeholder="On-screen caption (optional)…"
              value={caption.text}
              onChange={(e) => setCaption((c) => ({ ...c, text: e.target.value }))}
            />
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="reel-seg-toggle small">
                {['top', 'center', 'bottom'].map((p) => (
                  <button key={p} className={caption.position === p ? 'active' : ''} onClick={() => setCaption((c) => ({ ...c, position: p }))}>{p}</button>
                ))}
              </div>
              <label className="reel-check" style={{ marginLeft: 'auto' }}>
                <input type="checkbox" checked={caption.show} onChange={(e) => setCaption((c) => ({ ...c, show: e.target.checked }))} />
                Show
              </label>
            </div>

            <div className="reel-panel-title" style={{ marginTop: '16px' }}><Music size={12} /> Music</div>
            <input ref={musicInputRef} type="file" accept="audio/*" style={{ display: 'none' }}
              onChange={(e) => { addMusic(e.target.files[0]); e.target.value = ''; }} />
            {music ? (
              <div className="reel-music">
                <Music size={13} />
                <span className="reel-clip-name" style={{ flex: 1 }} title={music.name}>{music.name}</span>
                <input type="range" min="0" max="1" step="0.05" value={music.volume}
                  onChange={(e) => setMusic((m) => ({ ...m, volume: parseFloat(e.target.value) }))}
                  title="Volume" style={{ width: '80px' }} />
                <button className="icon-btn danger" onClick={removeMusic}><X size={13} /></button>
              </div>
            ) : (
              <button className="toolbtn" onClick={() => musicInputRef.current?.click()}>
                <Upload size={13} /> Add background track
              </button>
            )}
            <label className="reel-check" style={{ marginTop: '10px' }}>
              <input type="checkbox" checked={muteClips} onChange={(e) => setMuteClips(e.target.checked)} />
              Mute clip audio {music ? '(recommended with music)' : ''}
            </label>
          </div>
        )}
      </div>

      {/* RIGHT: preview + export */}
      <div>
        <div className="field-label">Reel Preview · 1080 × 1920</div>
        <div className="reel-phone">
          <canvas ref={canvasRef} width={PREVIEW.W} height={PREVIEW.H} className="reel-canvas" />
          {!clips.length && (
            <div className="reel-empty">
              <Film size={30} />
              <div>Your reel preview<br />appears here</div>
            </div>
          )}
          {clips.length > 0 && (
            <button className="reel-play-overlay" onClick={togglePlay}>
              {isPlaying ? <Pause size={28} /> : <Play size={28} />}
            </button>
          )}
        </div>

        {clips.length > 0 && (
          <>
            <div className="reel-transport">
              <button className="icon-btn" onClick={togglePlay}>
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <input
                type="range" min="0" max={total || 0} step="0.05" value={playhead}
                onChange={(e) => { stopPlayback(); seekTo(parseFloat(e.target.value)); }}
                className="reel-scrub"
              />
              <span className="mono reel-time">{formatTime(playhead)} / {formatTime(total)}</span>
            </div>

            <button
              className="toolbtn primary reel-export-btn"
              onClick={handleExport}
              disabled={exporting || !canExport}
            >
              {exporting
                ? <><Loader2 size={15} className="spin" /> Compiling… {Math.round(exportProgress * 100)}%</>
                : <><Download size={15} /> Compile & Export Reel</>}
            </button>
            {exporting && (
              <div className="reel-progress"><div style={{ width: `${exportProgress * 100}%` }} /></div>
            )}
            {!canExport && (
              <div className="reel-hint warn" style={{ marginTop: '10px' }}>
                <AlertTriangle size={13} /> This browser can't record video. Preview works; for export use Chrome, Edge, or Safari.
              </div>
            )}
            {exportError && (
              <div className="reel-hint warn" style={{ marginTop: '10px' }}>
                <AlertTriangle size={13} /> {exportError}
              </div>
            )}
            {exportResult && (
              <div className="reel-result">
                <div style={{ fontSize: '12px', color: '#d4ff00', fontWeight: 600, marginBottom: '8px' }}>
                  ✓ Reel ready · {(exportResult.size / (1024 * 1024)).toFixed(1)} MB
                </div>
                <video src={exportResult.url} controls playsInline className="reel-result-video" />
                <a className="toolbtn primary" href={exportResult.url} download={exportResult.name} style={{ marginTop: '10px', textDecoration: 'none', justifyContent: 'center' }}>
                  <Download size={15} /> Download {exportResult.ext.toUpperCase()}
                </a>
                {exportResult.ext === 'webm' && (
                  <div style={{ fontSize: '11px', color: '#888', marginTop: '8px', lineHeight: 1.5 }}>
                    Saved as WebM (your browser couldn't record MP4). Instagram prefers MP4 — convert it, or
                    re-export in Chrome/Safari for a directly-uploadable file.
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
