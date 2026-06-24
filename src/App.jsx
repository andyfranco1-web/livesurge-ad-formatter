import { useState, useRef, useEffect } from 'react';
import { Bold, Italic, Strikethrough, Underline, List, Minus, Copy, Check, Sparkles, AlertTriangle, Eraser, RotateCcw, Smile, Type, ChevronDown, FileText, Film } from 'lucide-react';
import ReelStudio from './ReelStudio';
// Unicode character maps
const MAPS = {
  bold: {
    'A':'𝗔','B':'𝗕','C':'𝗖','D':'𝗗','E':'𝗘','F':'𝗙','G':'𝗚','H':'𝗛','I':'𝗜','J':'𝗝','K':'𝗞','L':'𝗟','M':'𝗠','N':'𝗡','O':'𝗢','P':'𝗣','Q':'𝗤','R':'𝗥','S':'𝗦','T':'𝗧','U':'𝗨','V':'𝗩','W':'𝗪','X':'𝗫','Y':'𝗬','Z':'𝗭',
    'a':'𝗮','b':'𝗯','c':'𝗰','d':'𝗱','e':'𝗲','f':'𝗳','g':'𝗴','h':'𝗵','i':'𝗶','j':'𝗷','k':'𝗸','l':'𝗹','m':'𝗺','n':'𝗻','o':'𝗼','p':'𝗽','q':'𝗾','r':'𝗿','s':'𝘀','t':'𝘁','u':'𝘂','v':'𝘃','w':'𝘄','x':'𝘅','y':'𝘆','z':'𝘇',
    '0':'𝟬','1':'𝟭','2':'𝟮','3':'𝟯','4':'𝟰','5':'𝟱','6':'𝟲','7':'𝟳','8':'𝟴','9':'𝟵'
  },
  italic: {
    'A':'𝘈','B':'𝘉','C':'𝘊','D':'𝘋','E':'𝘌','F':'𝘍','G':'𝘎','H':'𝘏','I':'𝘐','J':'𝘑','K':'𝘒','L':'𝘓','M':'𝘔','N':'𝘕','O':'𝘖','P':'𝘗','Q':'𝘘','R':'𝘙','S':'𝘚','T':'𝘛','U':'𝘜','V':'𝘝','W':'𝘞','X':'𝘟','Y':'𝘠','Z':'𝘡',
    'a':'𝘢','b':'𝘣','c':'𝘤','d':'𝘥','e':'𝘦','f':'𝘧','g':'𝘨','h':'𝘩','i':'𝘪','j':'𝘫','k':'𝘬','l':'𝘭','m':'𝘮','n':'𝘯','o':'𝘰','p':'𝘱','q':'𝘲','r':'𝘳','s':'𝘴','t':'𝘵','u':'𝘶','v':'𝘷','w':'𝘸','x':'𝘹','y':'𝘺','z':'𝘻'
  },
  boldItalic: {
    'A':'𝘼','B':'𝘽','C':'𝘾','D':'𝘿','E':'𝙀','F':'𝙁','G':'𝙂','H':'𝙃','I':'𝙄','J':'𝙅','K':'𝙆','L':'𝙇','M':'𝙈','N':'𝙉','O':'𝙊','P':'𝙋','Q':'𝙌','R':'𝙍','S':'𝙎','T':'𝙏','U':'𝙐','V':'𝙑','W':'𝙒','X':'𝙓','Y':'𝙔','Z':'𝙕',
    'a':'𝙖','b':'𝙗','c':'𝙘','d':'𝙙','e':'𝙚','f':'𝙛','g':'𝙜','h':'𝙝','i':'𝙞','j':'𝙟','k':'𝙠','l':'𝙡','m':'𝙢','n':'𝙣','o':'𝙤','p':'𝙥','q':'𝙦','r':'𝙧','s':'𝙨','t':'𝙩','u':'𝙪','v':'𝙫','w':'𝙬','x':'𝙭','y':'𝙮','z':'𝙯'
  },
  smallCaps: {
    'a':'ᴀ','b':'ʙ','c':'ᴄ','d':'ᴅ','e':'ᴇ','f':'ꜰ','g':'ɢ','h':'ʜ','i':'ɪ','j':'ᴊ','k':'ᴋ','l':'ʟ','m':'ᴍ','n':'ɴ','o':'ᴏ','p':'ᴘ','q':'ǫ','r':'ʀ','s':'s','t':'ᴛ','u':'ᴜ','v':'ᴠ','w':'ᴡ','x':'x','y':'ʏ','z':'ᴢ'
  }
};
const convertText = (text, style) => {
  const map = MAPS[style];
  if (!map) return text;
  return text.split('').map(c => map[c] || c).join('');
};
const stripUnicode = (text) => {
  let result = text;
  // Strip all known unicode style maps
  Object.entries(MAPS).forEach(([_, map]) => {
    Object.entries(map).forEach(([plain, unicode]) => {
      result = result.split(unicode).join(plain);
    });
  });
  // Strip combining strikethrough and underline characters
  result = result.replace(/[̶̲]/g, '');
  return result;
};
const applyStrike = (text) => text.split('').map(c => c.match(/\S/) ? c + '̶' : c).join('');
const applyUnderline = (text) => text.split('').map(c => c.match(/\S/) ? c + '̲' : c).join('');
const EMOJI_GROUPS = {
  'Attention': ['👉','👇','👆','➡️','⬅️','🚨','⚡','🔥','💥','✨','⭐','🎯'],
  'Proof': ['✅','☑️','✔️','💯','🏆','🥇','📊','📈'],
  'Negative': ['❌','🚫','⛔','❗','❓','⚠️'],
  'Money': ['💰','💵','💸','💳','🤑'],
  'Emotion': ['❤️','💕','😍','🙌','👏','😱','🤯','😎'],
  'Other': ['🎁','🎉','🚀','💡','🔑','⏰','📱','💪','🌟']
};
const DIVIDERS = [
  { label: 'Heavy line', char: '━━━━━━━━━━━━━━━' },
  { label: 'Thick block', char: '▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬' },
  { label: 'Light line', char: '─────────────────' },
  { label: 'Dotted', char: '· · · · · · · · ·' },
  { label: 'Stars', char: '✦ ✦ ✦ ✦ ✦' },
  { label: 'Diamonds', char: '◆ ◆ ◆' }
];
const POLICY_FLAGS = [
  { word: 'guaranteed', reason: 'Guarantee claims often trigger Meta review' },
  { word: 'guarantee', reason: 'Guarantee claims often trigger Meta review' },
  { word: 'lose weight', reason: 'Personal health claim — high risk' },
  { word: 'belly fat', reason: 'Body part references — high risk' },
  { word: 'cure', reason: 'Health/cure claims violate Meta policy' },
  { word: 'miracle', reason: 'Sensational claim language' },
  { word: 'overnight', reason: 'Unrealistic timeline claim' },
  { word: 'get rich', reason: 'Income/wealth claim' },
  { word: 'make money fast', reason: 'Income claim — high risk' },
  { word: 'free money', reason: 'Misleading financial claim' },
  { word: 'you suffer', reason: 'Asserting personal attribute (Meta restriction)' },
  { word: 'are you fat', reason: 'Asserting personal attribute (Meta restriction)' },
  { word: 'are you broke', reason: 'Asserting personal attribute (Meta restriction)' },
  { word: 'click here', reason: 'Discouraged CTA phrasing on Meta' }
];
const PLATFORMS = {
  facebook: { name: 'Facebook', primaryLimit: 125, fullLimit: 63206, headlineLimit: 27, descLimit: 27 },
  instagram: { name: 'Instagram', primaryLimit: 125, fullLimit: 2200, headlineLimit: 0, descLimit: 0 },
  linkedin: { name: 'LinkedIn', primaryLimit: 150, fullLimit: 3000, headlineLimit: 70, descLimit: 0 },
  twitter: { name: 'X / Twitter', primaryLimit: 280, fullLimit: 280, headlineLimit: 0, descLimit: 0 }
};
const preserveLineBreaks = (text) => {
  return text.split('\n').map(line => line.trim() === '' ? '​' : line).join('\n');
};
const smartFormat = (text) => {
  if (!text.trim()) return { result: text, changes: [] };
  const lines = text.split('\n');
  const changes = [];

  const isListCandidate = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (trimmed.length > 80) return false;
    if (/^[-*•✅✔️☑️➡️👉🔥]/.test(trimmed)) return true;
    if (/^(you'll|you get|you'll get|includes|plus|get)/i.test(trimmed)) return true;
    return false;
  };

  const listRanges = [];
  let runStart = -1, runCount = 0;
  for (let i = 0; i < lines.length; i++) {
    if (isListCandidate(lines[i])) {
      if (runStart === -1) runStart = i;
      runCount++;
    } else {
      if (runCount >= 3) listRanges.push([runStart, runStart + runCount - 1]);
      runStart = -1; runCount = 0;
    }
  }
  if (runCount >= 3) listRanges.push([runStart, runStart + runCount - 1]);
  const isInListRange = (idx) => listRanges.some(([s, e]) => idx >= s && idx <= e);

  const firstNonEmptyIdx = lines.findIndex(l => l.trim() !== '');
  const lastNonEmptyIdx = lines.length - 1 - [...lines].reverse().findIndex(l => l.trim() !== '');

  const processed = lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return line;

    if (idx === firstNonEmptyIdx) {
      changes.push({ type: 'hook', text: trimmed });
      return convertText(line, 'bold');
    }

    if (isInListRange(idx)) {
      const clean = trimmed.replace(/^[-*•✅✔️☑️➡️👉🔥]\s*/, '');
      changes.push({ type: 'bullet', text: clean });
      return '✅ ' + clean;
    }

    if (idx === lastNonEmptyIdx && idx !== firstNonEmptyIdx) {
      const ctaPatterns = /^(click|tap|visit|learn|get|grab|join|sign|start|claim|book|download|reserve|try|shop|buy|order)/i;
      if (ctaPatterns.test(trimmed) || trimmed.endsWith('→') || trimmed.endsWith(':')) {
        changes.push({ type: 'cta', text: trimmed });
        return '👇 ' + trimmed + ' 👇';
      }
    }

    return line;
  });

  return { result: processed.join('\n'), changes };
};
const markdownToUnicode = (text) => {
  let result = text;
  result = result.replace(/\*\*\*([^\*]+)\*\*\*/g, (_, m) => convertText(m, 'boldItalic'));
  result = result.replace(/\*\*([^\*]+)\*\*/g, (_, m) => convertText(m, 'bold'));
  result = result.replace(/(?<!\*)\*([^\*\n]+)\*(?!\*)/g, (_, m) => convertText(m, 'italic'));
  result = result.replace(/_([^_\n]+)_/g, (_, m) => convertText(m, 'italic'));
  result = result.replace(/~~([^~]+)~~/g, (_, m) => applyStrike(m));
  result = result.split('\n').map(line => {
    if (/^\s*[-*]\s+/.test(line)) return line.replace(/^\s*[-*]\s+/, '✅ ');
    return line;
  }).join('\n');
  return result;
};
const findPolicyFlags = (text) => {
  const lower = text.toLowerCase();
  return POLICY_FLAGS.filter(f => lower.includes(f.word));
};
// History hook for proper undo support
const useHistory = (initial) => {
  const [value, setValue] = useState(initial);
  const [history, setHistory] = useState([initial]);
  const [index, setIndex] = useState(0);

  const set = (newValue, addToHistory = true) => {
    setValue(newValue);
    if (addToHistory) {
      const newHistory = history.slice(0, index + 1);
      newHistory.push(newValue);
      // Cap history at 50 entries
      if (newHistory.length > 50) newHistory.shift();
      setHistory(newHistory);
      setIndex(newHistory.length - 1);
    }
  };

  const undo = () => {
    if (index > 0) {
      setIndex(index - 1);
      setValue(history[index - 1]);
    }
  };

  const redo = () => {
    if (index < history.length - 1) {
      setIndex(index + 1);
      setValue(history[index + 1]);
    }
  };

  const canUndo = index > 0;
  const canRedo = index < history.length - 1;

  return { value, set, undo, redo, canUndo, canRedo };
};
export default function AdFormatter() {
  const [mode, setMode] = useState('copy'); // 'copy' (ad text) | 'reel' (Reel Studio)
  const [platform, setPlatform] = useState('facebook');
  const primaryH = useHistory('');
  const headlineH = useHistory('');
  const descriptionH = useHistory('');

  const [activeField, setActiveField] = useState('primary');
  const [copiedField, setCopiedField] = useState(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showDividers, setShowDividers] = useState(false);
  const [lastChanges, setLastChanges] = useState([]);
  const [showHelp, setShowHelp] = useState(true);

  const primaryRef = useRef(null);
  const headlineRef = useRef(null);
  const descRef = useRef(null);

  const refs = { primary: primaryRef, headline: headlineRef, description: descRef };
  const histories = { primary: primaryH, headline: headlineH, description: descriptionH };

  const config = PLATFORMS[platform];

  // Global keyboard shortcut for undo/redo
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        histories[activeField].undo();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        histories[activeField].redo();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeField, primaryH.value, headlineH.value, descriptionH.value]);

  const applyStyle = (style) => {
    const ref = refs[activeField];
    const history = histories[activeField];
    if (!ref.current) return;

    const start = ref.current.selectionStart;
    const end = ref.current.selectionEnd;
    if (start === end) {
      // Visual feedback that nothing was selected
      ref.current.style.outline = '2px solid #ff5577';
      setTimeout(() => { if (ref.current) ref.current.style.outline = ''; }, 400);
      return;
    }

    const value = history.value;
    const selected = value.substring(start, end);
    let transformed;

    if (style === 'strike') transformed = applyStrike(selected);
    else if (style === 'underline') transformed = applyUnderline(selected);
    else if (style === 'upper') transformed = selected.toUpperCase();
    else if (style === 'plain') transformed = stripUnicode(selected);
    else transformed = convertText(selected, style);

    const newValue = value.substring(0, start) + transformed + value.substring(end);
    history.set(newValue);

    setTimeout(() => {
      ref.current.focus();
      ref.current.setSelectionRange(start, start + transformed.length);
    }, 0);
  };

  const insertAtCursor = (text) => {
    const ref = refs[activeField];
    const history = histories[activeField];
    if (!ref.current) return;

    const start = ref.current.selectionStart;
    const newValue = history.value.substring(0, start) + text + history.value.substring(start);
    history.set(newValue);

    setTimeout(() => {
      ref.current.focus();
      ref.current.setSelectionRange(start + text.length, start + text.length);
    }, 0);
  };

  const handleSmartFormat = () => {
    const history = histories[activeField];
    const { result, changes } = smartFormat(history.value);
    history.set(result);
    setLastChanges(changes);
  };

  // Toggle bullet on the line containing the cursor (no selection required)
  const handleBulletToggle = () => {
    const ref = refs[activeField];
    const history = histories[activeField];
    if (!ref.current) return;

    const value = history.value;
    const cursorPos = ref.current.selectionStart;

    // Find line bounds
    const beforeCursor = value.substring(0, cursorPos);
    const lineStart = beforeCursor.lastIndexOf('\n') + 1;
    const afterStart = value.substring(lineStart);
    const nextNewline = afterStart.indexOf('\n');
    const lineEnd = nextNewline === -1 ? value.length : lineStart + nextNewline;

    const line = value.substring(lineStart, lineEnd);
    let newLine;

    // Toggle: if already has ✅, remove it. If not, add it.
    if (/^✅\s/.test(line)) {
      newLine = line.replace(/^✅\s/, '');
    } else {
      const cleaned = line.replace(/^[-*•☑️✔️➡️👉🔥]\s*/, '');
      newLine = '✅ ' + cleaned;
    }

    const newValue = value.substring(0, lineStart) + newLine + value.substring(lineEnd);
    history.set(newValue);

    setTimeout(() => {
      ref.current.focus();
      const newCursorPos = lineStart + newLine.length;
      ref.current.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  const insertDivider = (char) => {
    insertAtCursor('\n' + char + '\n');
    setShowDividers(false);
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text');
    if (/\*\*|__|~~|^\s*[-*]\s+/m.test(pasted)) {
      e.preventDefault();
      const converted = markdownToUnicode(pasted);
      const ref = refs[activeField];
      const history = histories[activeField];
      const start = ref.current.selectionStart;
      const end = ref.current.selectionEnd;
      const newValue = history.value.substring(0, start) + converted + history.value.substring(end);
      history.set(newValue);
      setTimeout(() => {
        ref.current.setSelectionRange(start + converted.length, start + converted.length);
      }, 0);
    }
  };

  const resetField = (field) => {
    if (!confirm('Strip all formatting from this field and restore plain text?')) return;
    const history = histories[field];
    history.set(stripUnicode(history.value));
  };

  const copyField = async (field) => {
    const text = preserveLineBreaks(histories[field].value);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    } catch (e) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    }
  };

  const policyFlags = findPolicyFlags(primaryH.value + ' ' + headlineH.value + ' ' + descriptionH.value);

  const charCount = (text, limit) => {
    const len = stripUnicode(text).length;
    return { len, over: limit > 0 && len > limit, near: limit > 0 && len > limit * 0.85 };
  };

  const primaryCount = charCount(primaryH.value, config.fullLimit);
  const primaryPreviewCount = charCount(primaryH.value, config.primaryLimit);
  const headlineCount = charCount(headlineH.value, config.headlineLimit);
  const descCount = charCount(descriptionH.value, config.descLimit);

  const previewPrimary = stripUnicode(primaryH.value).length > config.primaryLimit
    ? primaryH.value.substring(0, primaryH.value.length - (stripUnicode(primaryH.value).length - config.primaryLimit)) + '... See more'
    : primaryH.value;

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', color: '#e8e8e8', fontFamily: '"Inter", -apple-system, sans-serif', padding: '24px' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Fraunces:wght@400;600;900&display=swap');
        * { box-sizing: border-box; }
        .mono { font-family: 'JetBrains Mono', monospace; }
        .display { font-family: 'Fraunces', serif; }
        button { font-family: inherit; cursor: pointer; transition: all 0.15s ease; }
        button:hover:not(:disabled) { transform: translateY(-1px); }
        button:active:not(:disabled) { transform: translateY(0); }
        button:disabled { opacity: 0.4; cursor: not-allowed; }
        textarea, input { font-family: inherit; }
        textarea:focus, input:focus { outline: none; }
        .field-textarea { width: 100%; background: #141414; border: 1px solid #2a2a2a; color: #f5f5f5; padding: 14px; border-radius: 8px; resize: vertical; font-size: 15px; line-height: 1.5; transition: all 0.2s; }
        .field-textarea.active { border-color: #d4ff00; box-shadow: 0 0 0 3px rgba(212, 255, 0, 0.1); }
        .toolbtn { background: #1a1a1a; border: 1px solid #2a2a2a; color: #e8e8e8; padding: 8px 12px; border-radius: 6px; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; position: relative; }
        .toolbtn:hover:not(:disabled) { background: #222; border-color: #444; }
        .toolbtn.primary { background: #d4ff00; color: #0a0a0a; border-color: #d4ff00; font-weight: 600; }
        .toolbtn.primary:hover { background: #b8e000; }
        .toolbtn.danger:hover { background: #2a1010; border-color: #ff5577; color: #ff5577; }
        .platform-tab { background: transparent; border: 1px solid #2a2a2a; color: #888; padding: 6px 14px; border-radius: 20px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 600; }
        .platform-tab.active { background: #d4ff00; color: #0a0a0a; border-color: #d4ff00; }
        .platform-tab:hover:not(.active) { border-color: #555; color: #ccc; }
        .field-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #777; font-weight: 600; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
        .count { font-size: 11px; color: #777; }
        .count.near { color: #f4a261; }
        .count.over { color: #ff5577; }
        .popover { position: absolute; top: 100%; left: 0; margin-top: 8px; background: #141414; border: 1px solid #2a2a2a; border-radius: 8px; padding: 12px; z-index: 10; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
        .emoji-cat { font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; color: #777; margin: 8px 0 4px; font-weight: 600; }
        .emoji-row { display: flex; flex-wrap: wrap; gap: 4px; }
        .emoji-btn { background: transparent; border: 1px solid transparent; padding: 4px 6px; border-radius: 4px; font-size: 18px; cursor: pointer; }
        .emoji-btn:hover { background: #222; border-color: #444; }
        .divider-opt { background: transparent; border: 1px solid transparent; padding: 8px 12px; border-radius: 4px; font-size: 13px; color: #ccc; cursor: pointer; display: block; width: 100%; text-align: left; font-family: 'JetBrains Mono', monospace; }
        .divider-opt:hover { background: #222; border-color: #444; }
        .divider-opt-label { font-size: 10px; color: #777; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 2px; font-family: 'Inter', sans-serif; }
        .help-strip { background: #0f1a0a; border: 1px solid #2a4a0a; color: #d4ff00; padding: 10px 14px; border-radius: 6px; font-size: 12px; margin-bottom: 12px; display: flex; align-items: center; gap: 10px; }
        .help-strip-close { background: transparent; border: none; color: #d4ff00; cursor: pointer; margin-left: auto; opacity: 0.6; }
        .help-strip-close:hover { opacity: 1; }
        .field-meta { display: flex; justify-content: space-between; align-items: center; margin-top: 6px; }
        .field-actions { display: flex; gap: 6px; }
        .icon-btn { background: transparent; border: 1px solid #2a2a2a; color: #888; padding: 6px; border-radius: 4px; display: inline-flex; }
        .icon-btn:hover { background: #1a1a1a; color: #e8e8e8; border-color: #444; }
        .tooltip { position: absolute; bottom: 100%; left: 50%; transform: translateX(-50%); background: #000; color: #fff; padding: 6px 10px; border-radius: 4px; font-size: 11px; white-space: nowrap; margin-bottom: 6px; opacity: 0; pointer-events: none; transition: opacity 0.15s; border: 1px solid #2a2a2a; }
        .toolbtn:hover .tooltip { opacity: 1; }
        /* ---- mode switch ---- */
        .mode-switch { display: inline-flex; background: #141414; border: 1px solid #2a2a2a; border-radius: 8px; padding: 3px; gap: 3px; }
        .mode-tab { background: transparent; border: none; color: #888; padding: 7px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; display: inline-flex; align-items: center; gap: 6px; }
        .mode-tab.active { background: #d4ff00; color: #0a0a0a; }
        .mode-tab:hover:not(.active) { color: #ccc; }
        /* ---- reel studio ---- */
        .reel-root { display: grid; grid-template-columns: 1fr 420px; gap: 32px; align-items: start; }
        @media (max-width: 980px) { .reel-root { grid-template-columns: 1fr; } }
        .spin { animation: spin 0.9s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .reel-drop { border: 2px dashed #2a2a2a; border-radius: 12px; padding: 32px 20px; text-align: center; cursor: pointer; transition: all 0.15s; background: #0f0f0f; }
        .reel-drop:hover { border-color: #444; background: #131313; }
        .reel-drop.over { border-color: #d4ff00; background: #0f1a0a; }
        .reel-link { background: transparent; border: none; color: #888; font-size: 11px; display: inline-flex; align-items: center; gap: 4px; }
        .reel-link:hover { color: #ccc; }
        .reel-link.danger:hover { color: #ff5577; }
        .reel-clip { display: flex; align-items: center; gap: 10px; background: #141414; border: 1px solid #2a2a2a; border-radius: 8px; padding: 8px; }
        .reel-clip-idx { width: 20px; text-align: center; font-size: 12px; color: #d4ff00; font-weight: 700; font-family: 'JetBrains Mono', monospace; flex-shrink: 0; }
        .reel-thumb { position: relative; width: 46px; height: 60px; border-radius: 5px; overflow: hidden; background: #000; flex-shrink: 0; }
        .reel-thumb img, .reel-thumb video { width: 100%; height: 100%; object-fit: cover; }
        .reel-thumb-badge { position: absolute; bottom: 2px; right: 2px; background: rgba(0,0,0,0.7); border-radius: 3px; padding: 1px 2px; color: #fff; display: inline-flex; }
        .reel-clip-name { font-size: 12px; color: #e8e8e8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px; }
        .reel-mini { display: flex; align-items: center; gap: 5px; font-size: 11px; color: #888; margin-top: 5px; }
        .reel-mini input { width: 52px; background: #0a0a0a; border: 1px solid #2a2a2a; color: #e8e8e8; border-radius: 4px; padding: 2px 5px; font-size: 11px; }
        .reel-clip-dur { font-size: 11px; color: #999; font-family: 'JetBrains Mono', monospace; flex-shrink: 0; min-width: 42px; text-align: right; }
        .reel-clip-actions { display: flex; flex-direction: column; gap: 3px; flex-shrink: 0; }
        .reel-clip-actions .icon-btn { padding: 3px; }
        .icon-btn.danger:hover { color: #ff5577; border-color: #ff5577; }
        .reel-hint { display: flex; align-items: center; gap: 8px; font-size: 12px; border-radius: 6px; padding: 10px 12px; margin-top: 12px; }
        .reel-hint.ok { background: #0f1a0a; border: 1px solid #2a4a0a; color: #b8e000; }
        .reel-hint.warn { background: #2a1a0a; border: 1px solid #f4a261; color: #f4a261; }
        .reel-panel { background: #0f0f0f; border: 1px solid #2a2a2a; border-radius: 10px; padding: 16px; margin-top: 18px; }
        .reel-panel-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #777; font-weight: 600; margin-bottom: 10px; display: flex; align-items: center; gap: 6px; }
        .reel-seg-toggle { display: inline-flex; background: #141414; border: 1px solid #2a2a2a; border-radius: 7px; padding: 3px; gap: 3px; }
        .reel-seg-toggle button { background: transparent; border: none; color: #888; padding: 7px 12px; border-radius: 5px; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 5px; text-transform: capitalize; }
        .reel-seg-toggle.small button { padding: 5px 10px; }
        .reel-seg-toggle button.active { background: #d4ff00; color: #0a0a0a; }
        .reel-check { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #aaa; margin-top: 12px; cursor: pointer; }
        .reel-check input { accent-color: #d4ff00; }
        .reel-music { display: flex; align-items: center; gap: 8px; background: #141414; border: 1px solid #2a2a2a; border-radius: 7px; padding: 8px 10px; }
        .reel-music input[type=range], .reel-scrub { accent-color: #d4ff00; }
        .reel-phone { position: relative; width: 100%; max-width: 300px; aspect-ratio: 9 / 16; margin: 0 auto; border-radius: 16px; overflow: hidden; background: #000; border: 1px solid #2a2a2a; }
        .reel-canvas { width: 100%; height: 100%; display: block; }
        .reel-empty { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: #444; font-size: 13px; text-align: center; }
        .reel-play-overlay { position: absolute; inset: 0; background: transparent; border: none; display: flex; align-items: center; justify-content: center; color: rgba(255,255,255,0.9); }
        .reel-play-overlay:hover { background: rgba(0,0,0,0.15); }
        .reel-play-overlay svg { filter: drop-shadow(0 2px 6px rgba(0,0,0,0.6)); opacity: 0; transition: opacity 0.15s; }
        .reel-phone:hover .reel-play-overlay svg { opacity: 1; }
        .reel-transport { display: flex; align-items: center; gap: 10px; margin-top: 14px; }
        .reel-scrub { flex: 1; }
        .reel-time { font-size: 11px; color: #999; white-space: nowrap; }
        .reel-export-btn { width: 100%; justify-content: center; margin-top: 14px; padding: 12px; font-size: 14px; }
        .reel-progress { height: 4px; background: #1a1a1a; border-radius: 2px; margin-top: 8px; overflow: hidden; }
        .reel-progress div { height: 100%; background: #d4ff00; transition: width 0.1s linear; }
        .reel-result { margin-top: 16px; background: #0f1a0a; border: 1px solid #2a4a0a; border-radius: 10px; padding: 14px; }
        .reel-result-video { width: 100%; border-radius: 8px; background: #000; display: block; }
      `}</style>

      <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '32px', borderBottom: '1px solid #2a2a2a', paddingBottom: '20px' }}>
          <div>
            <div className="mono" style={{ fontSize: '11px', color: '#d4ff00', letterSpacing: '0.2em', marginBottom: '4px' }}>LIVESURGE / AD LAB</div>
            <h1 className="display" style={{ fontSize: '36px', fontWeight: 900, margin: 0, lineHeight: 1 }}>{mode === 'reel' ? 'Reel Studio' : 'Ad Formatter'}</h1>
            <div style={{ fontSize: '13px', color: '#888', marginTop: '6px' }}>
              {mode === 'reel'
                ? 'Compile clips & images into an Instagram-ready 9:16 Reel.'
                : 'The last mile between your copy and Facebook Ads Manager.'}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '12px' }}>
            <div className="mode-switch">
              <button className={`mode-tab ${mode === 'copy' ? 'active' : ''}`} onClick={() => setMode('copy')}>
                <FileText size={14} /> Ad Copy
              </button>
              <button className={`mode-tab ${mode === 'reel' ? 'active' : ''}`} onClick={() => setMode('reel')}>
                <Film size={14} /> Reel Studio
              </button>
            </div>
            {mode === 'copy' && (
              <div style={{ display: 'flex', gap: '6px' }}>
                {Object.entries(PLATFORMS).map(([key, p]) => (
                  <button key={key} className={`platform-tab ${platform === key ? 'active' : ''}`} onClick={() => setPlatform(key)}>
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {mode === 'reel' && <ReelStudio />}

        {mode === 'copy' && (<>
        {/* How-to strip */}
        {showHelp && (
          <div className="help-strip">
            <Sparkles size={14} />
            <span><strong>Paste your ad copy below</strong> → highlight any text → click a style button to format. Or hit <strong>Smart Format</strong> for one-click magic.</span>
            <button className="help-strip-close" onClick={() => setShowHelp(false)}>✕</button>
          </div>
        )}

        {/* Toolbar */}
        <div style={{ display: 'flex', gap: '6px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center', position: 'relative' }}>
          <button className="toolbtn primary" onClick={handleSmartFormat}>
            <Sparkles size={14} /> Smart Format
            <span className="tooltip">One-click: bold the hook, bullet the list, emoji the CTA</span>
          </button>
          <div style={{ width: '1px', height: '20px', background: '#2a2a2a', margin: '0 4px' }} />

          <button className="toolbtn" onClick={() => applyStyle('bold')}>
            <Bold size={14} /> Bold
            <span className="tooltip">Select text first, then click</span>
          </button>
          <button className="toolbtn" onClick={() => applyStyle('italic')}>
            <Italic size={14} /> Italic
            <span className="tooltip">Select text first, then click</span>
          </button>
          <button className="toolbtn" onClick={() => applyStyle('boldItalic')}>
            <Bold size={14} />+<Italic size={14} />
            <span className="tooltip">Bold + Italic combined</span>
          </button>
          <button className="toolbtn" onClick={() => applyStyle('underline')}>
            <Underline size={14} />
            <span className="tooltip">Underline selected text</span>
          </button>
          <button className="toolbtn" onClick={() => applyStyle('strike')}>
            <Strikethrough size={14} />
            <span className="tooltip">Great for price drops: ~~$497~~ now $97</span>
          </button>
          <button className="toolbtn" onClick={() => applyStyle('smallCaps')}>
            <Type size={14} /> Sᴍᴀʟʟ
            <span className="tooltip">Small caps — subtle emphasis</span>
          </button>
          <button className="toolbtn" onClick={() => applyStyle('upper')}>
            ABC
            <span className="tooltip">ALL CAPS — convert selection to uppercase</span>
          </button>

          <div style={{ width: '1px', height: '20px', background: '#2a2a2a', margin: '0 4px' }} />

          <button className="toolbtn" onClick={handleBulletToggle}>
            <List size={14} /> Bullet
            <span className="tooltip">Click any line, then click to toggle ✅ bullet</span>
          </button>

          <div style={{ position: 'relative' }}>
            <button className="toolbtn" onClick={() => { setShowDividers(!showDividers); setShowEmoji(false); }}>
              <Minus size={14} /> Divider <ChevronDown size={12} />
            </button>
            {showDividers && (
              <div className="popover" style={{ minWidth: '240px' }}>
                {DIVIDERS.map(d => (
                  <button key={d.label} className="divider-opt" onClick={() => insertDivider(d.char)}>
                    <div className="divider-opt-label">{d.label}</div>
                    {d.char}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <button className="toolbtn" onClick={() => { setShowEmoji(!showEmoji); setShowDividers(false); }}>
              <Smile size={14} /> Emoji
            </button>
            {showEmoji && (
              <div className="popover" style={{ minWidth: '320px' }}>
                {Object.entries(EMOJI_GROUPS).map(([cat, emojis]) => (
                  <div key={cat}>
                    <div className="emoji-cat">{cat}</div>
                    <div className="emoji-row">
                      {emojis.map(e => (
                        <button key={e} className="emoji-btn" onClick={() => { insertAtCursor(e); setShowEmoji(false); }}>{e}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ width: '1px', height: '20px', background: '#2a2a2a', margin: '0 4px' }} />

          <button className="toolbtn danger" onClick={() => applyStyle('plain')}>
            <Eraser size={14} /> Plain
            <span className="tooltip">Strip formatting from selected text</span>
          </button>

          <button className="toolbtn" onClick={() => histories[activeField].undo()} disabled={!histories[activeField].canUndo}>
            <RotateCcw size={14} /> Undo
            <span className="tooltip">Cmd/Ctrl + Z</span>
          </button>

          <div style={{ marginLeft: 'auto', fontSize: '11px', color: '#666', display: 'flex', alignItems: 'center', gap: '6px' }}>
            Editing: <span style={{ color: '#d4ff00', textTransform: 'uppercase', fontWeight: 600 }}>{activeField}</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
          {/* LEFT: Inputs */}
          <div>
            <div style={{ marginBottom: '20px' }}>
              <div className="field-label">
                <span>Primary Text</span>
                <span className={`count ${primaryPreviewCount.over ? 'over' : primaryPreviewCount.near ? 'near' : ''}`}>
                  {primaryPreviewCount.len} / {config.primaryLimit} before "See more"
                </span>
              </div>
              <textarea
                ref={primaryRef}
                className={`field-textarea ${activeField === 'primary' ? 'active' : ''}`}
                value={primaryH.value}
                onChange={(e) => primaryH.set(e.target.value)}
                onFocus={() => setActiveField('primary')}
                onPaste={handlePaste}
                rows={10}
                placeholder="Paste your ad copy here. Then highlight text and click Bold, Italic, etc. to format it. Markdown like **bold** and *italic* auto-converts on paste."
              />
              <div className="field-meta">
                <span className="count">{primaryCount.len} total characters</span>
                <div className="field-actions">
                  <button className="icon-btn" onClick={() => resetField('primary')} title="Strip all formatting from this field">
                    <Eraser size={12} />
                  </button>
                  <button className="toolbtn" onClick={() => copyField('primary')}>
                    {copiedField === 'primary' ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                  </button>
                </div>
              </div>
            </div>

            {config.headlineLimit > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <div className="field-label">
                  <span>Headline</span>
                  <span className={`count ${headlineCount.over ? 'over' : headlineCount.near ? 'near' : ''}`}>
                    {headlineCount.len} / {config.headlineLimit}
                  </span>
                </div>
                <input
                  ref={headlineRef}
                  className={`field-textarea ${activeField === 'headline' ? 'active' : ''}`}
                  style={{ resize: 'none' }}
                  value={headlineH.value}
                  onChange={(e) => headlineH.set(e.target.value)}
                  onFocus={() => setActiveField('headline')}
                  onPaste={handlePaste}
                  placeholder="Your headline"
                />
                <div className="field-meta">
                  <span></span>
                  <div className="field-actions">
                    <button className="icon-btn" onClick={() => resetField('headline')}><Eraser size={12} /></button>
                    <button className="toolbtn" onClick={() => copyField('headline')}>
                      {copiedField === 'headline' ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {config.descLimit > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <div className="field-label">
                  <span>Description</span>
                  <span className={`count ${descCount.over ? 'over' : descCount.near ? 'near' : ''}`}>
                    {descCount.len} / {config.descLimit}
                  </span>
                </div>
                <input
                  ref={descRef}
                  className={`field-textarea ${activeField === 'description' ? 'active' : ''}`}
                  style={{ resize: 'none' }}
                  value={descriptionH.value}
                  onChange={(e) => descriptionH.set(e.target.value)}
                  onFocus={() => setActiveField('description')}
                  onPaste={handlePaste}
                  placeholder="Your description"
                />
                <div className="field-meta">
                  <span></span>
                  <div className="field-actions">
                    <button className="icon-btn" onClick={() => resetField('description')}><Eraser size={12} /></button>
                    <button className="toolbtn" onClick={() => copyField('description')}>
                      {copiedField === 'description' ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {policyFlags.length > 0 && (
              <div style={{ background: '#2a1a0a', border: '1px solid #f4a261', borderRadius: '8px', padding: '14px', marginTop: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', color: '#f4a261', fontWeight: 600, fontSize: '13px' }}>
                  <AlertTriangle size={16} /> Meta Policy Watch
                </div>
                {policyFlags.map((f, i) => (
                  <div key={i} style={{ fontSize: '12px', color: '#ccc', marginBottom: '4px' }}>
                    <span className="mono" style={{ color: '#f4a261' }}>"{f.word}"</span> — {f.reason}
                  </div>
                ))}
              </div>
            )}

            {lastChanges.length > 0 && (
              <div style={{ background: '#0f1a0a', border: '1px solid #d4ff00', borderRadius: '8px', padding: '14px', marginTop: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px', color: '#d4ff00', fontWeight: 600, fontSize: '13px' }}>
                  <Sparkles size={16} /> What Smart Format Did
                </div>
                {lastChanges.map((c, i) => (
                  <div key={i} style={{ fontSize: '12px', color: '#ccc', marginBottom: '6px' }}>
                    {c.type === 'hook' && <><strong style={{ color: '#d4ff00' }}>Bolded the hook</strong> — first-line emphasis stops the scroll.</>}
                    {c.type === 'bullet' && <><strong style={{ color: '#d4ff00' }}>Converted to ✅ bullet:</strong> "{c.text.substring(0, 50)}{c.text.length > 50 ? '...' : ''}"</>}
                    {c.type === 'cta' && <><strong style={{ color: '#d4ff00' }}>Added 👇 to CTA</strong> — directs attention to the action line.</>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Preview */}
          <div>
            <div className="field-label">Live Preview — {config.name}</div>

            {platform === 'facebook' && (
              <div style={{ background: '#ffffff', borderRadius: '8px', overflow: 'hidden', color: '#050505', fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif' }}>
                <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'linear-gradient(135deg, #d4ff00, #888)' }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>Your Brand</div>
                    <div style={{ fontSize: '12px', color: '#65676b' }}>Sponsored · 🌐</div>
                  </div>
                </div>
                <div style={{ padding: '0 16px 12px', fontSize: '15px', lineHeight: 1.4, whiteSpace: 'pre-wrap', minHeight: '60px' }}>
                  {previewPrimary || <span style={{ color: '#bbb' }}>Your primary text will appear here…</span>}
                </div>
                <div style={{ background: '#f0f2f5', aspectRatio: '1.91/1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#aaa', fontSize: '12px' }}>
                  [ Your creative ]
                </div>
                <div style={{ padding: '12px 16px', background: '#f0f2f5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '12px', color: '#65676b', textTransform: 'uppercase' }}>yourbrand.com</div>
                    <div style={{ fontSize: '16px', fontWeight: 600, marginTop: '2px' }}>{headlineH.value || <span style={{ color: '#bbb' }}>Headline</span>}</div>
                    {descriptionH.value && <div style={{ fontSize: '13px', color: '#65676b', marginTop: '2px' }}>{descriptionH.value}</div>}
                  </div>
                  <button style={{ background: '#e4e6eb', border: 'none', color: '#050505', padding: '8px 14px', borderRadius: '6px', fontWeight: 600, fontSize: '14px', cursor: 'default' }}>Learn More</button>
                </div>
              </div>
            )}

            {platform === 'instagram' && (
              <div style={{ background: '#ffffff', borderRadius: '8px', overflow: 'hidden', color: '#000', fontFamily: '"Helvetica Neue", sans-serif' }}>
                <div style={{ padding: '12px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid #efefef' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'linear-gradient(135deg, #d4ff00, #888)' }} />
                  <div style={{ fontSize: '14px', fontWeight: 600 }}>yourbrand · <span style={{ fontWeight: 400, fontSize: '12px', color: '#666' }}>Sponsored</span></div>
                </div>
                <div style={{ background: '#fafafa', aspectRatio: '1/1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#aaa', fontSize: '12px' }}>
                  [ Your creative ]
                </div>
                <div style={{ padding: '12px', fontSize: '14px', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                  <strong>yourbrand</strong> {previewPrimary || <span style={{ color: '#bbb' }}>Your caption…</span>}
                </div>
              </div>
            )}

            {platform === 'linkedin' && (
              <div style={{ background: '#ffffff', borderRadius: '8px', overflow: 'hidden', color: '#000', fontFamily: '"Helvetica Neue", sans-serif', border: '1px solid #e0e0e0' }}>
                <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '4px', background: 'linear-gradient(135deg, #d4ff00, #888)' }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>Your Brand</div>
                    <div style={{ fontSize: '12px', color: '#666' }}>Promoted</div>
                  </div>
                </div>
                <div style={{ padding: '0 16px 12px', fontSize: '14px', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {previewPrimary || <span style={{ color: '#bbb' }}>Your post copy…</span>}
                </div>
                {headlineH.value && (
                  <div style={{ borderTop: '1px solid #e0e0e0', padding: '12px 16px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>{headlineH.value}</div>
                    <div style={{ fontSize: '12px', color: '#666', textTransform: 'lowercase', marginTop: '2px' }}>yourbrand.com</div>
                  </div>
                )}
              </div>
            )}

            {platform === 'twitter' && (
              <div style={{ background: '#000', borderRadius: '12px', padding: '16px', color: '#e7e9ea', border: '1px solid #2f3336' }}>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'linear-gradient(135deg, #d4ff00, #888)', flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '15px' }}>Your Brand</span>
                      <span style={{ color: '#71767b', fontSize: '15px' }}>@yourbrand</span>
                    </div>
                    <div style={{ fontSize: '15px', lineHeight: 1.4, marginTop: '4px', whiteSpace: 'pre-wrap' }}>
                      {previewPrimary || <span style={{ color: '#71767b' }}>Your tweet…</span>}
                    </div>
                    <div style={{ fontSize: '12px', color: '#71767b', marginTop: '8px' }}>Promoted</div>
                  </div>
                </div>
              </div>
            )}

            <div style={{ marginTop: '20px', padding: '14px', background: '#141414', borderRadius: '8px', border: '1px solid #2a2a2a' }}>
              <div className="mono" style={{ fontSize: '10px', color: '#d4ff00', letterSpacing: '0.15em', marginBottom: '8px' }}>WORKFLOW</div>
              <div style={{ fontSize: '12px', color: '#999', lineHeight: 1.7 }}>
                <strong style={{ color: '#ccc' }}>To format existing text:</strong> Highlight it with your mouse → click any style button (Bold, Italic, etc.).<br/>
                <strong style={{ color: '#ccc' }}>To add a bullet:</strong> Click anywhere on a line → click <strong>Bullet</strong>. Click again to remove.<br/>
                <strong style={{ color: '#ccc' }}>To undo:</strong> Press <span className="mono" style={{ color: '#d4ff00' }}>Cmd/Ctrl + Z</span> or click <strong>Undo</strong>.<br/>
                <strong style={{ color: '#ccc' }}>To strip formatting:</strong> Highlight text → click <strong>Plain</strong>. Or click the eraser icon to reset a whole field.
              </div>
            </div>
          </div>
        </div>
        </>)}
      </div>
    </div>
  );
}
