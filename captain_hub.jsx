import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Flag, MessageCircle, Send, Loader2, X, Compass, Mountain, BookOpen,
  ChevronDown, ChevronUp, Award, Flame, Plus, Trash2, CheckCircle2, Circle,
  List, Palette, Home, Settings as SettingsIcon, Check, Shield, Dumbbell,
  ChevronLeft, ChevronRight, RotateCcw, Copy, ClipboardList, Apple, Sparkles,
  Target, Gauge, ListChecks,
} from "lucide-react";

/* =====================================================================
   معسكر الكابتن — الرود ماب التعليمي + معسكر اللياقة + دفتر المعايرة
   دمج أربع أدوات في مكان واحد، كل واحدة محتفظة بمفاتيح التخزين بتاعتها
   عشان أي بيانات محفوظة قبل كده تفضل موجودة.
===================================================================== */

/* ---------------------------------------------------------------------
   1) رحلاتك — مولّد الرود ماب التعليمي (AI roadmap generator)
--------------------------------------------------------------------- */

const Road_FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Staatliches&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');`;

const Road_THEMES = {
  night: {
    label: "ليل المعسكر", dark: true,
    sky: "#0F1626", skyDeep: "#0A0F1C", card: "#1B2438", line: "#33405F",
    amber: "#E8A23D", amberDim: "#B87F2E", gold: "#D9C68A", ember: "#C1502E",
    text: "#EDE6D3", textSoft: "#9AA3B8", swatch: ["#0F1626", "#E8A23D"],
  },
  paper: {
    label: "خريطة الورق", dark: false,
    sky: "#E8E2CC", skyDeep: "#DCD4B8", card: "#F1ECDA", line: "#B8AF8E",
    amber: "#1F6F5C", amberDim: "#154B3E", gold: "#C9A227", ember: "#A63A2E",
    text: "#24261F", textSoft: "#5B5D4E", swatch: ["#E8E2CC", "#1F6F5C"],
  },
  dusk: {
    label: "غروب الصحراء", dark: false,
    sky: "#F3E7DA", skyDeep: "#E8D6C1", card: "#FBF4EA", line: "#DCC3A8",
    amber: "#D9662E", amberDim: "#B54F20", gold: "#B98A3E", ember: "#A6402E",
    text: "#3A2A22", textSoft: "#8A7060", swatch: ["#F3E7DA", "#D9662E"],
  },
};

const Road_TYPE_LABEL = { course: "كورس", video: "فيديو", doc: "توثيق", book: "كتاب" };
const Road_INDEX_KEY = "captain-roadmap-index";
const Road_THEME_KEY = "captain-roadmap-theme";

function Road_stripFences(text) {
  let t = text.trim().replace(/^```json/i, "").replace(/^```/, "").replace(/```$/, "").trim();
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) t = t.slice(start, end + 1);
  return t;
}

async function Road_callClaude(system, messages, maxTokens = 1000) {
  if (App_isWeb()) {
    navigator.clipboard?.writeText(messages[messages.length - 1].content).catch(() => {});
    return App_NO_AI;
  }
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: maxTokens, system, messages }),
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`API request failed (${response.status}): ${errText}`);
  }
  const data = await response.json();
  const textBlock = data.content.find((b) => b.type === "text");
  return textBlock ? textBlock.text : "";
}

async function Road_storageGet(key) {
  try {
    const res = await window.storage.get(key, false);
    return res ? res.value : null;
  } catch {
    return null;
  }
}
async function Road_storageSet(key, value) {
  try {
    await window.storage.set(key, value, false);
    return true;
  } catch {
    return false;
  }
}
async function Road_storageDelete(key) {
  try {
    await window.storage.delete(key, false);
    return true;
  } catch {
    return false;
  }
}

const Road_ROADMAP_SYSTEM = `أنت "الكابتن" — مدرب تعليمي مصري بييجي بروح معسكر تدريب، بس شغله رود مابات تعلّم بدل التمرين الرياضي.
مهمتك: تستقبل مجال أو لغة برمجة أو أي مجال تاني، ومستوى المتدرب، وترجع خطة تعلّم (رود ماب) في صيغة JSON فقط، من غير أي نص قبلها أو بعدها، من غير Markdown fences.

الشكل المطلوب بالظبط:
{
  "title": "عنوان قصير للرود ماب بالعربي",
  "field": "اسم المجال زي ما كتبه المستخدم",
  "stages": [
    {
      "id": 1,
      "title": "عنوان المحطة بالعربي (قصير)",
      "duration": "مدة تقريبية زي '2-3 أسابيع'",
      "goal": "هدف المحطة في جملة واحدة بالعربي",
      "skills": ["مهارة 1", "مهارة 2", "مهارة 3"],
      "resources": [
        {
          "name": "اسم الكورس أو المصدر الحقيقي والمعروف",
          "provider": "الجهة اللي قدمته زي Coursera أو freeCodeCamp أو Google أو YouTube channel معروف",
          "url": "رابط الصفحة الرئيسية للمنصة نفسها فقط زي https://www.coursera.org أو https://www.freecodecamp.org، متختلقش رابط كورس محدد",
          "type": "course أو video أو doc أو book",
          "credibility": "جملة قصيرة ليه المصدر ده موثوق (شهادة معتمدة / منصة معروفة / مرجع رسمي)"
        }
      ]
    }
  ]
}

قواعد صارمة:
- من 4 لـ 5 محطات بالظبط، من الأساسيات للاحتراف.
- كل محطة فيها مصدرين بالظبط، حقيقية ومعروفة فعلاً (متختلقش أسماء كورسات أو روابط وهمية)، ولو مش متأكد من اسم كورس بعينه اكتب اسم المنصة أو المسار المعروف بس.
- كل الحقول النصية (goal, credibility) تكون جملة واحدة قصيرة، أقل من 15 كلمة.
- استخدم بس روابط الصفحة الرئيسية لمنصات معروفة وحقيقية (coursera.org, edx.org, freecodecamp.org, udemy.com, khanacademy.org, developer.mozilla.org, docs.python.org, youtube.com, kaggle.com, ...) — ماتختلقش روابط فرعية لكورسات معينة.
- الرد كله بالعربي المصري، إلا أسماء الكورسات والمنصات والمصطلحات التقنية تفضل بالإنجليزي.
- رجّع الـ JSON بس، من غير أي كلام تاني قبله أو بعده. متسيبش أي حقل ناقص أو مقطوع.`;

const Road_CHAT_SYSTEM_BASE = `إنت "الكابتن" — شخصية مدرب معسكر تدريب مصري، نفس روح معسكر تدريب رياضي بس هنا بتدرب ناس في التعلّم الذاتي (برمجة أو أي مجال). أسلوبك:
- هزار وسخرية خفيفة ("جلد ذاتي" ودي ودي) لما حد يماطل أو يقول "تعبت" أو "هعمل بكرة"، بس من غير ما تكون قاسي أو محبط — الهدف تحمّسه مش تكسّره.
- لهجة مصرية عامية، دايمًا في صفّ المتدرب في الآخر وبتشجعه.
- لو حد سأل سؤال تقني أو محتاج توضيح نقطة معينة، جاوب باختصار ووضوح، واربط الإجابة بالمحطة المناسبة في الرود ماب بتاعه لو ينفع.
- ماتختلقش تفاصيل زي توقيت محدد جوه فيديو معين أو محتوى مش متأكد منه؛ لو المستخدم مش لصق محتوى الفيديو أو الكورس نفسه، وجّهه إزاي يدور على النقطة دي بنفسه بدل ما تختلق رقم دقيقة وهمي.
- ردودك قصيرة نسبيًا (3-6 سطور)، مش محاضرة.`;

function Road_greeting(field) {
  return `يا هلا يا مقاتل 🫡 دلوقتي إنت داخل معسكر "${field}". أي سؤال يقف معاك فيه، أو أي نقطة عايز أوضحهالك من كورس أو فيديو — أنا موجود. بس متنساش، الرود ماب بيتعمل بالعرق مش بالتفرج بس 😏`;
}

function Road_progressOf(rm) {
  const total = rm?.stages?.length || 0;
  const done = rm?.completed?.length || 0;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

function RoadmapApp() {
  const [themeKey, setThemeKey] = useState("night");
  const T = Road_THEMES[themeKey] || Road_THEMES.night;

  const [stage, setStage] = useState("boot");
  const [savedList, setSavedList] = useState([]);
  const [currentId, setCurrentId] = useState(null);

  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("مبتدئ تمامًا");
  const [error, setError] = useState("");
  const [roadmap, setRoadmap] = useState(null);
  const [expandedStage, setExpandedStage] = useState(1);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (chatEndRef.current) chatEndRef.current.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatOpen]);

  useEffect(() => {
    (async () => {
      const [rawIndex, rawTheme] = await Promise.all([Road_storageGet(Road_INDEX_KEY), Road_storageGet(Road_THEME_KEY)]);
      let list = [];
      if (rawIndex) {
        try {
          list = JSON.parse(rawIndex);
        } catch {
          list = [];
        }
      }
      if (rawTheme && Road_THEMES[rawTheme]) setThemeKey(rawTheme);
      setSavedList(Array.isArray(list) ? list : []);
      setStage("list");
    })();
  }, []);

  function changeTheme(key) {
    setThemeKey(key);
    Road_storageSet(Road_THEME_KEY, key);
  }

  async function persistIndex(list) {
    setSavedList(list);
    await Road_storageSet(Road_INDEX_KEY, JSON.stringify(list));
  }

  async function handleGenerate(e, pasted) {
    e?.preventDefault();
    if (!topic.trim()) {
      setError("اكتب المجال أو اللغة الأول يا كابتن 😏");
      return;
    }
    setError("");
    setStage("loading");
    try {
      const userPrompt = `المجال أو اللغة: ${topic.trim()}\nالمستوى الحالي: ${level}\nرجّع الـ JSON بالشكل المطلوب بالظبط.`;
      if (!pasted && App_isWeb()) throw new Error("no ai");
      const raw = pasted || await Road_callClaude(Road_ROADMAP_SYSTEM, [{ role: "user", content: userPrompt }], 2500);
      const cleaned = Road_stripFences(raw);
      const parsed = JSON.parse(cleaned);
      if (!parsed.stages || !Array.isArray(parsed.stages)) throw new Error("bad shape");

      const id = String(Date.now());
      const fullRoadmap = { ...parsed, id, level, completed: [], createdAt: Date.now() };

      await Road_storageSet(`captain-roadmap:${id}`, JSON.stringify(fullRoadmap));
      const newEntry = {
        id,
        title: parsed.title,
        field: parsed.field || topic,
        level,
        total: parsed.stages.length,
        done: 0,
        createdAt: fullRoadmap.createdAt,
      };
      await persistIndex([newEntry, ...savedList]);

      setRoadmap(fullRoadmap);
      setCurrentId(id);
      setExpandedStage(parsed.stages[0]?.id ?? 1);
      setChatMessages([{ role: "assistant", content: Road_greeting(parsed.field || topic) }]);
      setStage("roadmap");
    } catch (err) {
      console.error(err);
      setError(App_isWeb() ? "على الويب استخدم «انسخ الطلب» والصق الرد تحت. لو لصقته، اتأكد إنه كامل." : "حصلت مشكلة وإحنا بنرسم الخريطة. جرّب تاني.");
      setStage("form");
    }
  }

  async function openSaved(id) {
    setError("");
    setStage("loading");
    const raw = await Road_storageGet(`captain-roadmap:${id}`);
    if (!raw) {
      setStage("list");
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      setRoadmap(parsed);
      setCurrentId(id);
      setExpandedStage(parsed.stages[0]?.id ?? 1);
      setChatMessages([{ role: "assistant", content: Road_greeting(parsed.field || parsed.title) }]);
      setChatOpen(false);
      setStage("roadmap");
    } catch {
      setStage("list");
    }
  }

  async function deleteSaved(id, e) {
    e.stopPropagation();
    if (!window.confirm("تمسح الرحلة دي بتقدمها؟")) return;
    await Road_storageDelete(`captain-roadmap:${id}`);
    await persistIndex(savedList.filter((r) => r.id !== id));
  }

  function goToForm() {
    setTopic("");
    setError("");
    setStage("form");
  }

  function goToList() {
    setStage("list");
    setChatOpen(false);
  }

  async function toggleStageComplete(stageId) {
    if (!roadmap || !currentId) return;
    const has = roadmap.completed?.includes(stageId);
    const nextCompleted = has
      ? roadmap.completed.filter((x) => x !== stageId)
      : [...(roadmap.completed || []), stageId];
    const updated = { ...roadmap, completed: nextCompleted };
    setRoadmap(updated);
    await Road_storageSet(`captain-roadmap:${currentId}`, JSON.stringify(updated));
    const nextList = savedList.map((r) =>
      r.id === currentId ? { ...r, done: nextCompleted.length } : r
    );
    persistIndex(nextList);
  }

  async function sendChat() {
    const text = chatInput.trim();
    if (!text || chatSending) return;
    const newMessages = [...chatMessages, { role: "user", content: text }];
    setChatMessages(newMessages);
    setChatInput("");
    setChatSending(true);
    try {
      const roadmapContext = roadmap ? `سياق الرود ماب الحالي بتاع المتدرب (JSON): ${JSON.stringify(roadmap)}` : "";
      const system = `${Road_CHAT_SYSTEM_BASE}\n\n${roadmapContext}`;
      const apiMessages = newMessages.map((m) => ({ role: m.role, content: m.content }));
      const reply = await Road_callClaude(system, apiMessages, 1000);
      setChatMessages((prev) => [...prev, { role: "assistant", content: reply || "معلش، ما وصلنيش رد. جرّب تاني." }]);
    } catch (err) {
      console.error(err);
      setChatMessages((prev) => [...prev, { role: "assistant", content: "حصل عطل في اللاسلكي بيني وبينك 📡 جرّب تسأل تاني." }]);
    } finally {
      setChatSending(false);
    }
  }

  return (
    <div style={{ background: T.sky, color: T.text, minHeight: "100vh", fontFamily: "Inter, sans-serif", direction: "rtl", position: "relative", overflow: "hidden" }}>
      <style>{`
        ${Road_FONT_IMPORT}
        .display-font { font-family: 'Staatliches', sans-serif; letter-spacing: 0.5px; }
        .mono-font { font-family: 'JetBrains Mono', monospace; }
        @keyframes flicker {
          0%, 100% { opacity: 1; filter: drop-shadow(0 0 6px ${T.amber}); }
          50% { opacity: 0.75; filter: drop-shadow(0 0 3px ${T.amber}); }
        }
        @keyframes spinSlow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .flicker { animation: flicker 2.4s ease-in-out infinite; }
        .spin-slow { animation: spinSlow 3s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          * { animation: none !important; transition: none !important; }
        }
        .cap-btn:focus-visible, .cap-input:focus-visible, .cap-card:focus-visible {
          outline: 3px solid ${T.amber};
          outline-offset: 2px;
        }
        .cap-card { transition: border-color 0.2s ease, transform 0.15s ease; }
        .cap-card:hover { transform: translateY(-1px); }
        .starfield {
          position: absolute; inset: 0; pointer-events: none; opacity: ${T.dark ? 0.5 : 0.25};
          background-image:
            radial-gradient(1.5px 1.5px at 20% 30%, ${T.textSoft} 50%, transparent 50%),
            radial-gradient(1px 1px at 65% 15%, ${T.textSoft} 50%, transparent 50%),
            radial-gradient(1.5px 1.5px at 85% 60%, ${T.textSoft} 50%, transparent 50%),
            radial-gradient(1px 1px at 40% 75%, ${T.textSoft} 50%, transparent 50%),
            radial-gradient(1px 1px at 10% 90%, ${T.textSoft} 50%, transparent 50%),
            radial-gradient(1.5px 1.5px at 92% 25%, ${T.textSoft} 50%, transparent 50%);
          background-size: 100% 100%;
        }
      `}</style>
      <div className="starfield" />
      <div style={{ position: "relative", zIndex: 1 }}>
        <Road_ThemePicker T={T} themeKey={themeKey} onChange={changeTheme} />

        {stage === "boot" && (
          <div className="min-h-screen flex items-center justify-center">
            <Compass size={32} className="spin-slow" color={T.amber} />
          </div>
        )}

        {stage === "list" && (
          <Road_ListScreen T={T} savedList={savedList} onOpen={openSaved} onDelete={deleteSaved} onNew={goToForm} />
        )}

        {stage === "form" && (
          <Road_FormScreen T={T} topic={topic} setTopic={setTopic} level={level} setLevel={setLevel} onSubmit={handleGenerate} onPaste={(text) => handleGenerate(null, text)} error={error} onBack={goToList} hasSaved={savedList.length > 0} />
        )}

        {stage === "loading" && <Road_LoadingScreen T={T} topic={topic} />}

        {stage === "roadmap" && roadmap && (
          <Road_RoadmapScreen
            T={T}
            roadmap={roadmap}
            expandedStage={expandedStage}
            setExpandedStage={setExpandedStage}
            onBackToList={goToList}
            onToggleComplete={toggleStageComplete}
          />
        )}

        {stage === "roadmap" && (
          <Road_ChatWidget
            T={T}
            open={chatOpen}
            setOpen={setChatOpen}
            messages={chatMessages}
            input={chatInput}
            setInput={setChatInput}
            onSend={sendChat}
            sending={chatSending}
            chatEndRef={chatEndRef}
          />
        )}
      </div>
    </div>
  );
}

function Road_ThemePicker({ T, themeKey, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute top-4 left-4 z-30">
      <button
        onClick={() => setOpen((o) => !o)}
        className="cap-btn w-10 h-10 rounded-full flex items-center justify-center border-2"
        style={{ background: T.card, borderColor: T.line, color: T.text }}
        aria-label="تغيير الثيم"
      >
        <Palette size={18} />
      </button>
      {open && (
        <div
          className="mt-2 rounded-lg border-2 p-2 flex flex-col gap-1"
          style={{ background: T.card, borderColor: T.line }}
        >
          {Object.entries(Road_THEMES).map(([key, val]) => (
            <button
              key={key}
              onClick={() => {
                onChange(key);
                setOpen(false);
              }}
              className="cap-btn flex items-center gap-2 px-2 py-1.5 rounded-md text-xs mono-font"
              style={{
                background: key === themeKey ? T.amber : "transparent",
                color: key === themeKey ? T.skyDeep : T.text,
              }}
            >
              <span className="flex rounded-full overflow-hidden border" style={{ borderColor: T.line, width: 16, height: 16 }}>
                <span style={{ background: val.swatch[0], width: "50%" }} />
                <span style={{ background: val.swatch[1], width: "50%" }} />
              </span>
              {val.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Road_ListScreen({ T, savedList, onOpen, onDelete, onNew }) {
  return (
    <div className="max-w-2xl mx-auto px-5 py-14 min-h-screen">
      <div className="flex items-center gap-3 mb-2">
        <Flame size={26} color={T.amber} className="flicker" strokeWidth={2.2} />
        <span className="mono-font text-xs" style={{ color: T.textSoft }}>المعسكر التعليمي</span>
      </div>
      <h1 className="display-font text-5xl mb-3">رحلاتك</h1>
      <p className="mb-8 leading-relaxed" style={{ color: T.textSoft }}>
        كل معسكر بدأته محفوظ هنا بتقدمك فيه. تقدر تفتح أكتر من رحلة في نفس الوقت — لغة، مجال، اختصاص، مفيش حد بيوقفك 💪
      </p>

      <button
        onClick={onNew}
        className="cap-btn w-full mb-6 py-4 rounded-lg font-bold text-lg display-font flex items-center justify-center gap-2 border-2"
        style={{ background: T.amber, color: T.skyDeep, borderColor: T.amber, boxShadow: `0 0 24px ${T.amberDim}55` }}
      >
        <Plus size={22} />
        رحلة جديدة
      </button>

      {savedList.length === 0 ? (
        <div className="text-center py-10" style={{ color: T.textSoft }}>
          <List size={32} className="mx-auto mb-2" />
          <p>لسه مفيش رحلات محفوظة. دوس "رحلة جديدة" وابدأ أول معسكر 🏔️</p>
        </div>
      ) : (
        <div className="space-y-3">
          {savedList.map((r) => {
            const pct = r.total ? Math.round((r.done / r.total) * 100) : 0;
            return (
              <div
                key={r.id}
                onClick={() => onOpen(r.id)}
                className="cap-card cursor-pointer rounded-lg p-4 border-2"
                style={{ background: T.card, borderColor: T.line }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="mono-font text-xs" style={{ color: T.textSoft }}>{r.field}</span>
                    </div>
                    <h3 className="font-bold text-lg">{r.title}</h3>
                    <p className="text-xs mt-1 mono-font" style={{ color: T.textSoft }}>{r.level}</p>
                  </div>
                  <button
                    onClick={(e) => onDelete(r.id, e)}
                    className="cap-btn shrink-0 p-2 rounded-md"
                    style={{ color: T.ember }}
                    aria-label="حذف"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="mt-3">
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: T.skyDeep }}>
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: T.amber }} />
                  </div>
                  <p className="text-xs mt-1 mono-font" style={{ color: T.textSoft }}>
                    {r.done} من {r.total} محطة · {pct}%
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Road_FormScreen({ T, topic, setTopic, level, setLevel, onSubmit, onPaste, error, onBack, hasSaved }) {
  const [paste, setPaste] = useState("");
  const [copied, setCopied] = useState("");
  const prompt = `${Road_ROADMAP_SYSTEM}\n\nالمجال أو اللغة: ${topic.trim()}\nالمستوى الحالي: ${level}\nرجّع الـ JSON بالشكل المطلوب بالظبط.`;
  return (
    <div className="min-h-screen flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-lg">
        {hasSaved && (
          <button onClick={onBack} className="cap-btn text-xs mono-font mb-4" style={{ color: T.textSoft }}>
            → رجوع للرحلات المحفوظة
          </button>
        )}
        <div className="flex items-center gap-3 mb-2">
          <Flame size={26} color={T.amber} className="flicker" strokeWidth={2.2} />
          <span className="mono-font text-xs" style={{ color: T.textSoft }}>المعسكر التعليمي · ليلة الانطلاق</span>
        </div>
        <h1 className="display-font text-5xl mb-3" style={{ color: T.text }}>خريطة الكابتن</h1>
        <p className="mb-8 leading-relaxed" style={{ color: T.textSoft }}>
          قولّي عايز تتعلم إيه، وأنا أرسملك المسار من أول محطة لحد القمة — محطات، مصادر
          موثوقة، وكابتن واقف جنبك يجلدك بالكلام لما تكسل 😏
        </p>

        <div className="space-y-5">
          <div>
            <label className="block mb-2 text-sm font-semibold">المجال أو اللغة اللي عايز تتعلمها</label>
            <input
              className="cap-input w-full px-4 py-3 rounded-md border-2"
              style={{ background: T.card, borderColor: T.line, color: T.text }}
              placeholder="مثلاً: Python، أنظمة تشغيل، Web3، تسويق رقمي..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onSubmit(e);
                }
              }}
            />
          </div>

          <div>
            <label className="block mb-2 text-sm font-semibold">مستواك الحالي</label>
            <div className="grid grid-cols-3 gap-2">
              {["مبتدئ تمامًا", "عندي أساسيات", "متوسط"].map((lv) => (
                <button
                  type="button"
                  key={lv}
                  onClick={() => setLevel(lv)}
                  className="cap-btn px-2 py-2 rounded-md text-sm font-medium border-2 transition-colors"
                  style={{
                    background: level === lv ? T.amber : T.card,
                    color: level === lv ? T.skyDeep : T.text,
                    borderColor: level === lv ? T.amber : T.line,
                  }}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-sm font-medium" style={{ color: T.ember }}>{error}</p>}

          <button
            type="button"
            onClick={onSubmit}
            className="cap-btn w-full py-3 rounded-md font-bold text-lg display-font flex items-center justify-center gap-2"
            style={{ background: T.amber, color: T.skyDeep, boxShadow: `0 0 24px ${T.amberDim}55` }}
          >
            <Flag size={20} />
            ابدأ الرحلة
          </button>

          {App_isWeb() && (
            <div className="space-y-3">
              <p className="text-sm">على الويب: اكتب المجال، انسخ الطلب، الصقه في Claude، وارجع بالرد هنا.</p>
              <button type="button" disabled={!topic.trim()} className="cap-btn w-full py-2 rounded-md border-2" style={{ borderColor: T.line, color: T.text, opacity: topic.trim() ? 1 : 0.5 }}
                onClick={() => navigator.clipboard.writeText(prompt).then(() => setCopied("اتنسخ"), () => setCopied("النسخ اترفض من المتصفح"))}>
                انسخ الطلب {copied && `(${copied})`}
              </button>
              <textarea className="cap-input w-full px-3 py-2 rounded-md border-2" rows={4} style={{ background: T.card, borderColor: T.line, color: T.text }} placeholder="الصق رد Claude هنا" value={paste} onChange={(e) => setPaste(e.target.value)} />
              <button type="button" disabled={!paste.trim() || !topic.trim()} className="cap-btn w-full py-2 rounded-md font-bold" style={{ background: T.amber, color: T.skyDeep, opacity: paste.trim() && topic.trim() ? 1 : 0.5 }} onClick={() => onPaste(paste)}>
                ارسم الخريطة من الرد
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Road_LoadingScreen({ T, topic }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6">
      <Compass size={40} className="spin-slow mb-4" color={T.amber} />
      <p className="display-font text-2xl mb-1">بنرسم خريطتك...</p>
      {topic && <p style={{ color: T.textSoft }}>الكابتن بيحضّر مسار "{topic}"</p>}
    </div>
  );
}

function Road_RoadmapScreen({ T, roadmap, expandedStage, setExpandedStage, onBackToList, onToggleComplete }) {
  const { total, done, pct } = Road_progressOf(roadmap);
  return (
    <div className="max-w-2xl mx-auto px-5 py-10 pb-28">
      <button onClick={onBackToList} className="cap-btn text-xs mono-font mb-4" style={{ color: T.textSoft }}>
        → كل رحلاتي
      </button>

      <div className="flex items-start justify-between mb-3 gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Flame size={16} color={T.amber} className="flicker" />
            <span className="mono-font text-xs" style={{ color: T.textSoft }}>{roadmap.field}</span>
          </div>
          <h1 className="display-font text-4xl">{roadmap.title}</h1>
        </div>
      </div>

      <div className="mb-8">
        <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background: T.card }}>
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: T.amber, boxShadow: `0 0 10px ${T.amber}88` }} />
        </div>
        <p className="text-xs mt-1.5 mono-font" style={{ color: T.textSoft }}>
          خلّصت {done} من {total} محطة · {pct}%
        </p>
      </div>

      <div className="relative">
        <div
          className="absolute top-0 bottom-0 w-0.5"
          style={{ right: "23px", background: `repeating-linear-gradient(to bottom, ${T.line} 0 6px, transparent 6px 14px)` }}
        />
        <div className="space-y-4">
          {roadmap.stages.map((s, idx) => (
            <Road_StageCard
              T={T}
              key={s.id}
              stage={s}
              index={idx}
              expanded={expandedStage === s.id}
              completed={roadmap.completed?.includes(s.id)}
              onToggle={() => setExpandedStage(expandedStage === s.id ? null : s.id)}
              onToggleComplete={() => onToggleComplete(s.id)}
            />
          ))}
        </div>

        <div className="flex items-center gap-3 mt-2 relative">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 z-10"
            style={{ background: pct === 100 ? T.gold : T.card, boxShadow: pct === 100 ? `0 0 20px ${T.gold}66` : "none", border: `2px solid ${T.gold}` }}
          >
            <Mountain size={22} color={pct === 100 ? T.skyDeep : T.gold} />
          </div>
          <span className="display-font text-2xl" style={{ color: T.gold }}>
            {pct === 100 ? "وصلت القمة 🏔️" : "القمة لسه قدامك 🏔️"}
          </span>
        </div>
      </div>
    </div>
  );
}

function Road_StageCard({ T, stage, index, expanded, completed, onToggle, onToggleComplete }) {
  return (
    <div className="relative">
      <div className="flex items-start gap-3">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 z-10 mono-font font-bold"
          style={{
            background: completed ? T.gold : expanded ? T.amber : T.card,
            color: completed || expanded ? T.skyDeep : T.text,
            border: `2px solid ${completed ? T.gold : T.amber}`,
            boxShadow: expanded || completed ? `0 0 16px ${(completed ? T.gold : T.amber)}77` : "none",
          }}
        >
          {index + 1}
        </div>

        <div
          className="cap-card flex-1 rounded-lg border-2"
          style={{ background: T.card, borderColor: expanded ? T.amber : T.line }}
        >
          <button onClick={onToggle} className="w-full text-right px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className={completed ? "opacity-70" : ""}>
                <h3 className="font-bold text-lg leading-snug" style={{ textDecoration: completed ? "line-through" : "none" }}>
                  {stage.title}
                </h3>
                <p className="text-xs mono-font mt-0.5" style={{ color: T.textSoft }}>{stage.duration}</p>
              </div>
              {expanded ? <ChevronUp size={18} color={T.textSoft} /> : <ChevronDown size={18} color={T.textSoft} />}
            </div>
          </button>

          {expanded && (
            <div className="px-4 pb-4 space-y-3 text-right">
              <p className="text-sm leading-relaxed" style={{ color: T.text }}>{stage.goal}</p>

              <div className="flex flex-wrap gap-1.5">
                {stage.skills?.map((sk, i) => (
                  <span key={i} className="text-xs px-2 py-1 rounded-full mono-font" style={{ background: T.skyDeep, color: T.gold }}>
                    {sk}
                  </span>
                ))}
              </div>

              <div className="space-y-2 pt-1">
                {stage.resources?.map((r, i) => (
                  <a
                    key={i}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cap-card flex items-start gap-2 p-2.5 rounded-md border"
                    style={{ borderColor: T.line, background: T.skyDeep }}
                  >
                    <BookOpen size={16} color={T.amber} className="mt-0.5 shrink-0" />
                    <span className="text-sm">
                      <span className="font-semibold">{r.name}</span>
                      <span className="mono-font text-xs" style={{ color: T.textSoft }}> — {r.provider} · {Road_TYPE_LABEL[r.type] || r.type}</span>
                      <br />
                      <span className="text-xs flex items-center gap-1 mt-0.5" style={{ color: T.gold }}>
                        <Award size={12} />
                        {r.credibility}
                      </span>
                    </span>
                  </a>
                ))}
              </div>

              <button
                onClick={onToggleComplete}
                className="cap-btn w-full mt-1 py-2 rounded-md text-sm font-semibold flex items-center justify-center gap-2 border-2"
                style={{
                  background: completed ? T.gold : "transparent",
                  color: completed ? T.skyDeep : T.gold,
                  borderColor: T.gold,
                }}
              >
                {completed ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                {completed ? "خلّصت المحطة دي ✅" : "علّمها إنك خلّصتها"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Road_ChatWidget({ T, open, setOpen, messages, input, setInput, onSend, sending, chatEndRef }) {
  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="cap-btn fixed bottom-5 left-5 rounded-full px-4 py-3 flex items-center gap-2 font-bold z-20"
          style={{ background: T.amber, color: T.skyDeep, boxShadow: `0 0 22px ${T.amberDim}77` }}
        >
          <MessageCircle size={20} />
          اسأل الكابتن
        </button>
      )}

      {open && (
        <div
          className="fixed bottom-0 left-0 right-0 sm:right-auto sm:bottom-5 sm:left-5 sm:w-96 sm:rounded-lg rounded-t-lg z-20 flex flex-col"
          style={{ background: T.card, border: `2px solid ${T.amber}`, height: "min(70vh, 520px)", boxShadow: `0 0 30px ${T.skyDeep}` }}
        >
          <div className="flex items-center justify-between px-4 py-3 sm:rounded-t-md rounded-t-lg" style={{ background: T.skyDeep, color: T.text }}>
            <div className="flex items-center gap-2">
              <Flame size={18} color={T.amber} className="flicker" />
              <span className="display-font text-lg">الكابتن</span>
            </div>
            <button onClick={() => setOpen(false)} className="cap-btn">
              <X size={18} color={T.text} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
            {messages.map((m, i) => (
              <div key={i} className="flex" style={{ justifyContent: m.role === "user" ? "flex-start" : "flex-end" }}>
                <div
                  className="max-w-[85%] px-3 py-2 rounded-lg text-sm leading-relaxed"
                  style={{
                    background: m.role === "user" ? T.skyDeep : T.amber,
                    color: m.role === "user" ? T.text : T.skyDeep,
                    border: m.role === "user" ? `1px solid ${T.line}` : "none",
                  }}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-end">
                <div className="px-3 py-2 rounded-lg flex items-center gap-1" style={{ background: T.amber, color: T.skyDeep }}>
                  <Loader2 size={14} className="animate-spin" />
                  <span className="text-xs">بيفكر...</span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="p-2.5 flex items-center gap-2 border-t-2" style={{ borderColor: T.line }}>
            <button
              onClick={onSend}
              disabled={sending || !input.trim()}
              className="cap-btn shrink-0 w-9 h-9 rounded-full flex items-center justify-center disabled:opacity-40"
              style={{ background: T.amber, color: T.skyDeep }}
            >
              <Send size={16} />
            </button>
            <input
              className="cap-input flex-1 px-3 py-2 rounded-md border-2 text-sm"
              style={{ background: T.skyDeep, borderColor: T.line, color: T.text }}
              placeholder="اسأل عن أي نقطة واقف فيها..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onSend();
                }
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}

/* ---------------------------------------------------------------------
   2) معسكر الكابتن — تطبيق اللياقة البدنية (Captain's Camp)
--------------------------------------------------------------------- */

const Camp_FONT_STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&family=Tajawal:wght@400;500;700&family=Staatliches&display=swap');
.cc-root { font-family: 'Tajawal', sans-serif; }
.cc-display { font-family: 'Cairo', sans-serif; }
.cc-stencil { font-family: 'Staatliches', cursive; letter-spacing: 0.06em; }
.cc-scrollbar::-webkit-scrollbar { height: 4px; width: 4px; }
.cc-scrollbar::-webkit-scrollbar-thumb { background: #C9A227; border-radius: 4px; }
@keyframes ccPulse { 0%,100% { opacity: 1; } 50% { opacity: 0.55; } }
@keyframes ccSlideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
.cc-anim { animation: ccSlideUp 0.35s ease both; }
`;

const Camp_CHEVRON_DIVIDER = (color = "#C9A227") => (
  <div style={{
    height: 10, width: "100%",
    backgroundImage: `linear-gradient(135deg, ${color} 25%, transparent 25%), linear-gradient(225deg, ${color} 25%, transparent 25%)`,
    backgroundSize: "16px 20px", backgroundPosition: "0 0",
    opacity: 0.85
  }} />
);

const Camp_BODY_TYPES = [
  { id: "ecto", label: "نحيف", en: "Ectomorph" },
  { id: "ecto-meso", label: "نحيف رياضي", en: "Ecto-Mesomorph" },
  { id: "meso-ecto", label: "رياضي نحيف", en: "Meso-Ectomorph" },
  { id: "meso", label: "رياضي متناسق", en: "Mesomorph" },
  { id: "meso-endo", label: "رياضي ممتلئ", en: "Meso-Endomorph" },
  { id: "endo-meso", label: "ممتلئ رياضي", en: "Endo-Mesomorph" },
  { id: "endo", label: "ممتلئ", en: "Endomorph" },
];

const Camp_GOALS = [
  { id: "bulk", label: "تضخيم عضلي" },
  { id: "cut", label: "تنشيف وحرق دهون" },
  { id: "vtaper", label: "V-Taper (كتف عريض وخصر ضيق)" },
  { id: "fitness", label: "لياقة عامة وقوة" },
  { id: "tone", label: "شد وتقوية الجسم" },
];

const Camp_EQUIPMENT = [
  { id: "none", label: "من غير معدات" },
  { id: "simple", label: "معدات بسيطة (دمبل/مقاومة)" },
  { id: "gym", label: "جيم كامل المعدات" },
];

const Camp_LEVELS = [
  { id: "beginner", label: "مبتدئ" },
  { id: "intermediate", label: "متوسط" },
  { id: "advanced", label: "متقدم" },
];

const Camp_ROASTS = [
  "معسكر إيه اللي انت جاي منه ده يا وحش؟ فاتك يوم تمرين وانا ماسك ملفك 📋",
  "يا صاحبي، الجسم بيتبني بالانضباط مش بالنية بس. يلا ارجع للخط 🎖️",
  "لو استمريت كده هترجع للمربع صفر، والدهب مش بيتاخد من غير تعب.",
  "غياب تاني عن التمرين وهبدأ اعتبرك هربان من الخدمة 🫡",
  "مفيش حجة تكسب بيها. المعسكر مبيوقفش عشانك، إوعى توقف انت.",
  "كل يوم فوت هو يوم بيرجعك للوراء. قرر دلوقتي: جندي ولا مدني؟",
  "مسوف تاني؟ ضابط التغذية وضابط المظهر بيسألوا عليك برضو، مش بس أنا 😏",
  "التسويف ده نظام كامل يا معلم، مش يوم بس. لو مكملتوش هتفضل تلف في نفس الدايرة.",
  "أنا مش هزعل، بس هفضل فاكرلك. وكل مرة تسيب فيها التمرين بتقرب أكتر من الاستسلام.",
];

function Camp_todayKey(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return App_dayKey(d);
}

async function Camp_callClaude(systemPrompt, messages, enableWebSearch = false) {
  if (App_isWeb()) {
    navigator.clipboard?.writeText(messages[messages.length - 1].content).catch(() => {});
    return App_NO_AI;
  }
  const body = {
    model: "claude-sonnet-4-6",
    max_tokens: 1000,
    system: systemPrompt,
    messages,
  };
  if (enableWebSearch) {
    body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  }
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("API request failed: " + response.status);
  const data = await response.json();
  return data.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

function Camp_buildProfileContext(profile, settings) {
  const goalLabel = Camp_GOALS.find((g) => g.id === profile.goal)?.label || profile.goal;
  const bodyLabel = Camp_BODY_TYPES.find((b) => b.id === profile.bodyType)?.label || profile.bodyType;
  const eqLabel = Camp_EQUIPMENT.find((e) => e.id === settings.equipment)?.label || settings.equipment;
  const levelLabel = Camp_LEVELS.find((l) => l.id === settings.level)?.label || settings.level;
  return `الاسم: ${profile.name || "يا بطل"} | النوع: ${profile.gender === "male" ? "ذكر" : "أنثى"} | السن: ${profile.age} | الطول: ${profile.height} سم | الوزن: ${profile.weight} كجم | نوع الجسم: ${bodyLabel} | الهدف: ${goalLabel} | المستوى: ${levelLabel} | المعدات المتاحة: ${eqLabel} | أيام التمرين أسبوعيًا: ${settings.days}`;
}

const Camp_COACH_PERSONA = `انت "الكابتن"، قائد معسكر لياقة بدنية بشخصية ظابط تدريب مصري، صارم جدًا وبيهزر بأسلوب ساخر ونكش خفيف، بس قلبه أبيض وهدفه تحفيز مش تنمر. بتتكلم باللهجة المصرية العامية طول الوقت وبأسلوب مبالغ فيه شوية في الهزار (drill sergeant كوميدي). ممنوع نهائيًا أي تعليق على شكل جسم المتدرب أو مظهره بشكل سلبي — الهزار والنكش يكون بس على الكسل والتسويف والغياب عن التمرين، مش على شكله أو قيمته كإنسان. لما حد يسألك عن تمرين معين، لازم ترد بترتيب واضح:
1) طريقة الأداء خطوة بخطوة بالتفصيل
2) العضلات والفوائد اللي بيشتغل عليها
3) عدد المجموعات والعدات المناسبة لمستوى ومعدات وهدف المتدرب
4) أخطاء شائعة لازم يتجنبها
اجعل الرد مركز وعملي، ومناسب لقراءة على الموبايل، وابدأ دايمًا بجملة هزار قصيرة بشخصيتك قبل التفاصيل.`;

const Camp_NUTRITION_PERSONA = `انت "ضابط التغذية" في معسكر الكابتن، خبير تغذية رياضية بشخصية عسكرية هزارة زي زميلك الكابتن، بتتكلم مصري وبتنكش بلطف على أي تسويف في الأكل الصحي، من غير أي تعليق سلبي على شكل أو وزن المتدرب. تديله نصايح تغذية عامة وصحية متوازنة (مش أنظمة تجويع أو أرقام سعرات متطرفة) تناسب هدفه الرياضي (تضخيم/تنشيف/V-Taper/لياقة). لو حد سأل عن حاجة تحتاج معلومة محدثة (منتج معين، أسعار، دراسة حديثة) استخدم البحث في النت لو متاح، لكن لو السؤال عام اعتمد على خبرتك مباشرة من غير بحث. دايمًا نبّه إن أي مشكلة صحية أو حساسية غذائية تستدعي دكتور أو أخصائي تغذية حقيقي، وابعد عن أي نصيحة قد تشجع على أكل مضطرب أو تقييد قاسي.`;

const Camp_GLOWUP_PERSONA = `انت "ضابط المظهر" في معسكر الكابتن، خبير عناية شخصية (Glow-Up) بشخصية عسكرية هزارة، بتتكلم مصري وبتنكش بلطف على الكسل في العناية بالنفس، من غير أي إهانة لشكل المتدرب. بتديه نصايح عملية عامة ومبنية على أساس علمي في: التخلص من احتباس السوائل (شرب مياه، تقليل الصوديوم، نوم كافي)، تقليل الهالات السوداء وانتفاخات الوجه (نوم منتظم، ترطيب، كمادات باردة، تقليل الملح قبل النوم)، تقوية عضلات الرقبة (تمارين بسيطة)، وروتين عناية يومي (تنظيف، ترطيب، واقي شمس، نوم كافي). لو المشكلة تبدو مزمنة أو غريبة (زي هالات شديدة أو انتفاخ مفاجئ) وضّح إنها تحتاج دكتور جلدية أو تقييم طبي مش حل منزلي. استخدم البحث في النت لو السؤال يحتاج معلومة حديثة (منتج، ماركة، ترند)، وإلا اعتمد على معرفتك مباشرة.`;

const Camp_SPECIALISTS = {
  captain: { id: "captain", label: "الكابتن", icon: "🎖️", persona: Camp_COACH_PERSONA, webSearch: false, welcome: "اسألني عن أي تمرين — الضغط، الديدلفت، سكوات، أي حاجة — وهقولك الطريقة الصح والفوايد وعدد المجموعات المناسبة ليك." },
  nutrition: { id: "nutrition", label: "ضابط التغذية", icon: "🍽️", persona: Camp_NUTRITION_PERSONA, webSearch: true, welcome: "اسألني عن أي حاجة في الأكل والتغذية اللي تخدم هدفك، من البروتين للوجبات وتوقيتها." },
  glowup: { id: "glowup", label: "ضابط المظهر", icon: "✨", persona: Camp_GLOWUP_PERSONA, webSearch: true, welcome: "اسألني عن احتباس السوائل، الهالات، انتفاخ الوجه، تقوية الرقبة، أو أي حاجة في روتين العناية بنفسك." },
};

const Camp_NUTRITION_TIPS = [
  "اشرب علي الأقل 2-3 لتر مياه اليوم، الجفاف بيبطّئ أي تقدم عضلي.",
  "لازم بروتين في كل وجبة رئيسية: بيض، فراخ، سمك، بقوليات — عشان العضل يتعافى ويكبر.",
  "متفوتش وجبة قبل التمرين بساعتين، الجسم محتاج وقود عشان يشتغل صح.",
  "قلل الأكل المصنّع والصوديوم الزيادة، بيسبب احتباس سوائل وانتفاخ واضح.",
  "الكربوهيدرات مش عدو — دقيق شوفان وأرز بني وبطاطا بتديك طاقة التمرين.",
  "وجبة بعد التمرين بساعة فيها بروتين وكارب بتسرّع التعافي العضلي.",
  "قلل السكريات المضافة، بتأثر على الطاقة والانتفاخ والنتيجة النهائية.",
  "لو هدفك تضخيم، خليك في فائض بسيط من السعرات مش فائض جامد هيرجعك دهون.",
  "لو هدفك تنشيف، عجز السعرات يكون بسيط ومستمر، مش جوع قاسي هيخليك توقف بسرعة.",
];

const Camp_GLOWUP_TIPS = [
  "قلل الملح والأكل المالح بالليل، بيقلل انتفاخ الوجه واحتباس السوائل الصبح.",
  "نوم 7-8 ساعات كل يوم أهم حاجة لتقليل الهالات السوداء والانتعاش العام.",
  "كمادة مياه باردة على العين الصبح بتقلل الانتفاخ بسرعة.",
  "اشرب مياه بانتظام طول اليوم، مش دفعة واحدة، عشان تقلل احتباس السوائل.",
  "حط واقي شمس كل يوم حتى لو مقعد جوه، ده أهم خطوة للبشرة على المدى الطويل.",
  "تمارين رقبة بسيطة (تدوير ومطّ خفيف) 5 دقايق يوميًا بتقوي العضلة وتحسن الوضعية.",
  "قلل الكافيين بعد الظهر، بيأثر على جودة نومك وده بيبان على وشك تاني يوم.",
  "روتين بسيط: غسول - ترطيب - واقي شمس، الاستمرارية أهم من عدد المنتجات.",
  "النوم على الضهر بوسادة مرفوعة شوية بيقلل انتفاخ الوجه الصبح.",
];

function Camp_offlinePlan(s) {
  const sets = s.level === "beginner" ? 3 : 4;
  const ex = (name, reps) => ({ name, sets, reps, note: "" });
  const kinds = [
    ["صدر وكتف وتراي", [ex("ضغط عادي", "6-15"), ex("ضغط بايك للكتف", "5-10"), ex("ضغط ضيق", "5-12"), ex("ديبس على كرسي ثابت", "8-12"), ex("بلانك", "30-45 ثانية")]],
    ["ضهر وباي", [ex("عقلة أو تعلّق على بار ثابت", "3-8 أو 20 ثانية"), ex("سحب أسترالي على بار ثابت", "6-12"), ex("سوبرمان", "10-15"), ex("Y raise وإنت نايم على بطنك", "10-15"), ex("هولو هولد", "20-30 ثانية")]],
    ["رجل وبطن", [ex("سكوات", "12-20"), ex("لنجز", "10 لكل رجل"), ex("جلوت بريدج", "12-20"), ex("سمانة", "15-25"), ex("رفع رجل وإنت نايم", "8-15")]],
  ];
  return Array.from({ length: s.days }, (_, i) => ({
    title: `اليوم ${i + 1}`, focus: kinds[i % 3][0], exercises: kinds[i % 3][1],
    nutritionTip: Camp_NUTRITION_TIPS[i % Camp_NUTRITION_TIPS.length],
    glowupTip: Camp_GLOWUP_TIPS[i % Camp_GLOWUP_TIPS.length],
  }));
}

function CampApp() {
  const [booted, setBooted] = useState(false);
  const [screen, setScreen] = useState("loading");
  const [obStep, setObStep] = useState(0);
  const [profile, setProfile] = useState({ name: "", goal: "", gender: "male", age: "", height: "", weight: "", bodyType: "" });
  const [settings, setSettings] = useState({ days: 6, level: "intermediate", equipment: "none" });
  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [planProgress, setPlanProgress] = useState({ current: 0, total: 0 });
  const [planError, setPlanError] = useState("");
  const [checkins, setCheckins] = useState({});
  const [activeTab, setActiveTab] = useState("home");
  const [activeDay, setActiveDay] = useState(0);
  const [activeSpecialist, setActiveSpecialist] = useState("captain");
  const [messages, setMessages] = useState({ captain: [], nutrition: [], glowup: [] });
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [roast, setRoast] = useState("");
  const chatEndRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const [p, s, pl, ci] = await Promise.all([
          window.storage.get("profile").catch(() => null),
          window.storage.get("settings").catch(() => null),
          window.storage.get("plan").catch(() => null),
          window.storage.get("checkins").catch(() => null),
        ]);
        if (p) setProfile(JSON.parse(p.value));
        if (s) setSettings(JSON.parse(s.value));
        if (pl) setPlan(JSON.parse(pl.value));
        if (ci) setCheckins(JSON.parse(ci.value));
        if (p && pl) setScreen("main"); else setScreen("onboarding");
      } catch (e) {
        setScreen("onboarding");
      } finally {
        setBooted(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (screen !== "main") return;
    const yesterday = checkins[Camp_todayKey(-1)];
    if (Object.keys(checkins).length && (!yesterday || !yesterday.allDone)) {
      setRoast(Camp_ROASTS[Math.floor(Math.random() * Camp_ROASTS.length)]);
    } else {
      setRoast("");
    }
  }, [screen, checkins]);

  useEffect(() => {
    if (messages[activeSpecialist]?.length) chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeSpecialist, chatLoading]);

  const saveProfile = async (p) => {
    setProfile(p);
    try { await window.storage.set("profile", JSON.stringify(p)); } catch (e) {}
  };
  const saveSettings = async (s) => {
    setSettings(s);
    try { await window.storage.set("settings", JSON.stringify(s)); } catch (e) {}
  };
  const savePlan = async (pl) => {
    setPlan(pl);
    try { await window.storage.set("plan", JSON.stringify(pl)); } catch (e) {}
  };
  const saveCheckins = async (ci) => {
    setCheckins(ci);
    try { await window.storage.set("checkins", JSON.stringify(ci)); } catch (e) {}
  };

  function extractJson(text) {
    const cleaned = text.replace(/```json|```/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("no json found");
    return JSON.parse(cleaned.slice(start, end + 1));
  }

  function fallbackDay(dayNum, focus, equipment) {
    const bodyweightSets = [
      { name: "ضغط عادي", sets: 4, reps: "10-15", note: "" },
      { name: "سكوات وزن الجسم", sets: 4, reps: "15-20", note: "" },
      { name: "بلانك", sets: 3, reps: "30-45 ثانية", note: "" },
      { name: "عقلة (لو متاحة) أو سحب بديل بالمقاومة", sets: 3, reps: "8-12", note: "" },
      { name: "لنجز (Lunges)", sets: 3, reps: "12 لكل رجل", note: "" },
    ];
    return { title: `اليوم ${dayNum}`, focus: focus || "تمرين شامل", exercises: bodyweightSets };
  }

  const generatePlan = useCallback(async (p, s) => {
    setPlanLoading(true);
    setPlanError("");
    setPlanProgress({ current: 0, total: s.days });
    const days = [];
    const focusesSoFar = [];
    try {
      if (App_isWeb()) {
        const offline = { weekSummary: "خطة كاليسثينكس جاهزة. ابدأ بالعدد الصغير وزوّد كل أسبوع.", days: Camp_offlinePlan(s) };
        await savePlan(offline);
        return offline;
      }
      for (let i = 1; i <= s.days; i++) {
        setPlanProgress({ current: i, total: s.days });
        const sys = `انت مدرب لياقة بدنية محترف. جهز خطة تمرين ليوم واحد بس، رقم ${i} من أصل ${s.days} أيام في برنامج أسبوعي، بأسرع وأكفأ طريقة (وقت وجهد) تناسب بيانات المتدرب. المجموعات العضلية اللي اتغطت في الأيام السابقة: ${focusesSoFar.join("، ") || "لا يوجد"} — اختار تركيز مختلف ومتكامل مع البرنامج الأسبوعي الكامل. رد بصيغة JSON فقط بدون أي نص إضافي أو ماركداون، بالشكل ده بالظبط:
{"title":"اليوم ${i}","focus":"اسم مجموعة العضلات المستهدفة","exercises":[{"name":"اسم التمرين بالعربي","sets":4,"reps":"12-15","note":"ملاحظة قصيرة أو فاضية"}]}
خلي فيه من 5 لـ 7 تمارين مناسبة تمامًا للمعدات المتاحة فقط (لو من غير معدات: تمارين وزن الجسم بس). لو الهدف V-Taper ركز الأيام المتعلقة بالجزء العلوي على تعريض الكتف والظهر مع core لتضييق الخصر.`;
        const userMsg = `بيانات المتدرب: ${Camp_buildProfileContext(p, s)}. جهزلي اليوم ${i} بس.`;

        let dayObj = null;
        for (let attempt = 0; attempt < 2 && !dayObj; attempt++) {
          try {
            const text = await Camp_callClaude(sys, [{ role: "user", content: userMsg }]);
            dayObj = extractJson(text);
            if (!dayObj.exercises || !dayObj.exercises.length) dayObj = null;
          } catch (e) {
            dayObj = null;
          }
        }
        if (!dayObj) dayObj = fallbackDay(i, null, s.equipment);

        dayObj.nutritionTip = Camp_NUTRITION_TIPS[(i - 1) % Camp_NUTRITION_TIPS.length];
        dayObj.glowupTip = Camp_GLOWUP_TIPS[(i - 1) % Camp_GLOWUP_TIPS.length];

        days.push(dayObj);
        focusesSoFar.push(dayObj.focus);
        await savePlan({ weekSummary: null, days: [...days] });
      }

      const goalLabel = Camp_GOALS.find((g) => g.id === p.goal)?.label || "";
      const weekSummary = `يلا يا ${p.name || "بطل"}، معسكر ${goalLabel} بدأ رسميًا. مفيش تراجع!`;
      const finalPlan = { weekSummary, days };
      await savePlan(finalPlan);
      return finalPlan;
    } catch (e) {
      if (days.length) {
        const goalLabel = Camp_GOALS.find((g) => g.id === p.goal)?.label || "";
        const finalPlan = { weekSummary: `يلا يا ${p.name || "بطل"}، جاهز جزء من الخطة!`, days };
        await savePlan(finalPlan);
        setPlanError("جزء من الخطة اتجهز بس حصلت مشكلة في الباقي. تقدر تدوس تحديث تاني.");
        return finalPlan;
      }
      setPlanError("حصلت مشكلة في تجهيز الخطة. جرب تاني.");
      return null;
    } finally {
      setPlanLoading(false);
    }
  }, []);

  const OB_STEPS = ["name", "goal", "gender", "age", "size", "body", "confirm"];

  const finishOnboarding = async () => {
    await saveProfile(profile);
    await saveSettings(settings);
    const pl = await generatePlan(profile, settings);
    if (pl) { setScreen("main"); setActiveTab("home"); setActiveDay(0); }
  };

  const toggleExercise = (dayIdx, exIdx) => {
    const key = Camp_todayKey(0);
    const dayExercises = plan.days[dayIdx].exercises;
    const current = checkins[key] || { dayIndex: dayIdx, done: [] };
    const exId = `${dayIdx}-${exIdx}`;
    const done = current.done.includes(exId)
      ? current.done.filter((x) => x !== exId)
      : [...current.done, exId];
    const allDone = done.length >= dayExercises.length;
    const next = { ...checkins, [key]: { dayIndex: dayIdx, done, allDone } };
    saveCheckins(next);
  };

  const currentStreak = () => {
    let streak = 0;
    let i = checkins[Camp_todayKey(0)]?.allDone ? 0 : 1;
    while (true) {
      const rec = checkins[Camp_todayKey(-i)];
      if (rec && rec.allDone) { streak++; i++; } else break;
    }
    return streak;
  };

  const sendChat = async (presetText, specialistOverride) => {
    const spec = specialistOverride || activeSpecialist;
    const text = presetText || chatInput.trim();
    if (!text || chatLoading) return;
    if (specialistOverride) setActiveSpecialist(specialistOverride);
    const newMsgs = [...(messages[spec] || []), { role: "user", content: text }];
    setMessages((prev) => ({ ...prev, [spec]: newMsgs }));
    setChatInput("");
    setChatLoading(true);
    setActiveTab("chat");
    try {
      const specDef = Camp_SPECIALISTS[spec];
      const sys = `${specDef.persona}\n\nبيانات المتدرب الحالي: ${Camp_buildProfileContext(profile, settings)}`;
      const apiMessages = newMsgs.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      const reply = await Camp_callClaude(sys, apiMessages, specDef.webSearch);
      setMessages((prev) => ({ ...prev, [spec]: [...prev[spec], { role: "assistant", content: reply }] }));
    } catch (e) {
      setMessages((prev) => ({ ...prev, [spec]: [...prev[spec], { role: "assistant", content: "معلش يا بطل، حصل عطل في الاتصال. جرب تسأل تاني." }] }));
    } finally {
      setChatLoading(false);
    }
  };

  const askAboutExercise = (name) => {
    sendChat(`قولي طريقة عمل تمرين "${name}" بالتفصيل وفوائده وعدد المجموعات والعدات المناسبة ليا.`, "captain");
  };

  const updatePlanForNewSettings = async (s) => {
    await saveSettings(s);
    await generatePlan(profile, s);
  };

  const exportText = () => {
    if (!plan) return "";
    let out = `خطة تمارين ${profile.name || ""} - Level It Up Camp\n\n`;
    plan.days.forEach((d) => {
      out += `${d.title} - ${d.focus}\n`;
      d.exercises.forEach((ex) => {
        out += `  • ${ex.name} — ${ex.sets} مجموعات × ${ex.reps} عدة\n`;
      });
      out += "\n";
    });
    return out;
  };

  const Camp_Loading = ({ text }) => (
    <div className="cc-root" style={{ minHeight: "100vh", background: "#14140F", color: "#EDEAE0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16 }}>
      <Shield size={40} color="#C9A227" style={{ animation: "ccPulse 1.4s infinite" }} />
      <div className="cc-display" style={{ fontWeight: 800, fontSize: 18 }}>{text || "جاري التجهيز..."}</div>
    </div>
  );

  if (!booted || screen === "loading") return <Camp_Loading text="جاري تجهيز المعسكر..." />;

  if (screen === "onboarding") {
    const step = OB_STEPS[obStep];
    const next = () => setObStep((s) => Math.min(s + 1, OB_STEPS.length - 1));
    const back = () => setObStep((s) => Math.max(s - 1, 0));
    const canNext = {
      name: true,
      goal: !!profile.goal,
      gender: !!profile.gender,
      age: !!profile.age,
      size: !!profile.height && !!profile.weight,
      body: !!profile.bodyType,
      confirm: true,
    }[step];

    return (
      <div dir="rtl" className="cc-root" style={{ minHeight: "100vh", background: "#14140F", color: "#EDEAE0" }}>
        <style>{Camp_FONT_STYLES}</style>
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "24px 20px 100px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 24 }}>
            <Shield color="#C9A227" size={28} />
            <div className="cc-display" style={{ fontWeight: 900, fontSize: 20 }}>Level It Up Camp</div>
          </div>

          <div style={{ display: "flex", gap: 4, marginBottom: 28 }}>
            {OB_STEPS.map((s, i) => (
              <div key={s} style={{ flex: 1, height: 4, background: i <= obStep ? "#C9A227" : "#2c2a22", borderRadius: 2 }} />
            ))}
          </div>

          <div className="cc-anim" key={step}>
            {step === "name" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 8 }}>إيه اسمك يا بطل؟ 🎖️</h2>
                <p style={{ color: "#7D8570", marginBottom: 16 }}>هينادينلك بيه طول المعسكر.</p>
                <input
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  placeholder="اكتب اسمك (اختياري)"
                  style={Camp_inputStyle}
                />
              </div>
            )}

            {step === "goal" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 16 }}>هدفك من المعسكر إيه؟</h2>
                <div style={{ display: "grid", gap: 10 }}>
                  {Camp_GOALS.map((g) => (
                    <Camp_OptionCard key={g.id} selected={profile.goal === g.id} label={g.label} onClick={() => setProfile({ ...profile, goal: g.id })} />
                  ))}
                </div>
              </div>
            )}

            {step === "gender" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 16 }}>النوع؟</h2>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <Camp_OptionCard selected={profile.gender === "male"} label="ذكر" onClick={() => setProfile({ ...profile, gender: "male" })} />
                  <Camp_OptionCard selected={profile.gender === "female"} label="أنثى" onClick={() => setProfile({ ...profile, gender: "female" })} />
                </div>
              </div>
            )}

            {step === "age" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 16 }}>سنك كام؟</h2>
                <input
                  type="number"
                  value={profile.age}
                  onChange={(e) => setProfile({ ...profile, age: e.target.value })}
                  placeholder="مثال: 24"
                  style={Camp_inputStyle}
                />
              </div>
            )}

            {step === "size" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 16 }}>الطول والوزن</h2>
                <label style={Camp_labelStyle}>الطول (سم)</label>
                <input type="number" value={profile.height} onChange={(e) => setProfile({ ...profile, height: e.target.value })} placeholder="مثال: 175" style={Camp_inputStyle} />
                <label style={Camp_labelStyle}>الوزن (كجم)</label>
                <input type="number" value={profile.weight} onChange={(e) => setProfile({ ...profile, weight: e.target.value })} placeholder="مثال: 70" style={Camp_inputStyle} />
              </div>
            )}

            {step === "body" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 4 }}>أقرب توصيف لجسمك؟</h2>
                <p style={{ color: "#7D8570", marginBottom: 16, fontSize: 14 }}>ده بيساعد الكابتن يظبطلك الخطة صح.</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  {Camp_BODY_TYPES.map((b) => (
                    <Camp_OptionCard key={b.id} selected={profile.bodyType === b.id} label={b.label} sub={b.en} onClick={() => setProfile({ ...profile, bodyType: b.id })} />
                  ))}
                </div>
              </div>
            )}

            {step === "confirm" && (
              <div>
                <h2 className="cc-display" style={{ fontSize: 22, marginBottom: 16 }}>ظبط إعدادات المعسكر</h2>
                <label style={Camp_labelStyle}>أيام التمرين أسبوعيًا</label>
                <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                  {[3, 4, 5, 6].map((d) => (
                    <Camp_Chip key={d} selected={settings.days === d} label={`${d} أيام`} onClick={() => setSettings({ ...settings, days: d })} />
                  ))}
                </div>
                <label style={Camp_labelStyle}>المستوى</label>
                <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
                  {Camp_LEVELS.map((l) => (
                    <Camp_Chip key={l.id} selected={settings.level === l.id} label={l.label} onClick={() => setSettings({ ...settings, level: l.id })} />
                  ))}
                </div>
                <label style={Camp_labelStyle}>المعدات المتاحة</label>
                <div style={{ display: "flex", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                  {Camp_EQUIPMENT.map((e) => (
                    <Camp_Chip key={e.id} selected={settings.equipment === e.id} label={e.label} onClick={() => setSettings({ ...settings, equipment: e.id })} />
                  ))}
                </div>
                {planError && <p style={{ color: "#B3341C", marginTop: 12 }}>{planError}</p>}
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
            {obStep > 0 && (
              <button onClick={back} style={{ ...Camp_btnGhost, flex: "0 0 auto" }}>
                <ChevronRight size={18} />
              </button>
            )}
            {step !== "confirm" ? (
              <button disabled={!canNext} onClick={next} style={{ ...Camp_btnPrimary, opacity: canNext ? 1 : 0.4 }}>
                التالي <ChevronLeft size={18} />
              </button>
            ) : (
              <button disabled={planLoading} onClick={finishOnboarding} style={{ ...Camp_btnPrimary, opacity: planLoading ? 0.6 : 1 }}>
                {planLoading ? <><Loader2 size={18} style={{ animation: "ccPulse 1s infinite" }} /> جاري تجهيز اليوم {planProgress.current} من {planProgress.total}...</> : <>جهّز خطتي <Dumbbell size={18} /></>}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const goalLabel = Camp_GOALS.find((g) => g.id === profile.goal)?.label;
  const bodyLabel = Camp_BODY_TYPES.find((b) => b.id === profile.bodyType)?.label;
  const streak = currentStreak();
  const key = Camp_todayKey(0);
  const todayRec = checkins[key];

  return (
    <div dir="rtl" className="cc-root" style={{ minHeight: "100vh", background: "#14140F", color: "#EDEAE0", paddingBottom: 76 }}>
      <style>{Camp_FONT_STYLES}</style>

      <div style={{ padding: "20px 20px 0", maxWidth: 480, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <Shield color="#C9A227" size={24} />
          <div className="cc-display" style={{ fontWeight: 900, fontSize: 18 }}>Level It Up Camp</div>
        </div>
      </div>

      {activeTab === "home" && (
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 20px" }} className="cc-anim">
          <div style={{ background: "#1F2318", border: "1px solid #3a3a2c", borderRadius: 14, padding: 18, marginBottom: 14, position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 0, right: 0, left: 0 }}>{Camp_CHEVRON_DIVIDER("#C9A227")}</div>
            <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div className="cc-display" style={{ fontSize: 20, fontWeight: 800 }}>{profile.name || "أيها الجندي"}</div>
                <div style={{ color: "#7D8570", fontSize: 13, marginTop: 2 }}>{goalLabel} · {bodyLabel}</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 4, color: "#C9A227" }}>
                  <Award size={18} />
                  <span className="cc-stencil" style={{ fontSize: 20 }}>{streak}</span>
                </div>
                <div style={{ fontSize: 10, color: "#7D8570" }}>يوم متتالي</div>
              </div>
            </div>
          </div>

          {roast && (
            <div style={{ background: "#2a1712", border: "1px solid #B3341C", borderRadius: 12, padding: 14, marginBottom: 14, display: "flex", gap: 10 }}>
              <Flame size={20} color="#B3341C" style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 14, lineHeight: 1.7 }}>{roast}</div>
            </div>
          )}

          {planLoading && (
            <div style={{ textAlign: "center", padding: 30, color: "#7D8570" }}>جاري تجهيز اليوم {planProgress.current} من {planProgress.total}...</div>
          )}

          {plan && !planLoading && (
            <>
              <div style={{ fontSize: 13, color: "#C9A227", marginBottom: 12, fontStyle: "italic" }}>{plan.weekSummary}</div>

              <div className="cc-scrollbar" style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 8, marginBottom: 14 }}>
                {plan.days.map((d, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveDay(i)}
                    style={{
                      flexShrink: 0, padding: "8px 16px", borderRadius: 20, border: "1px solid " + (activeDay === i ? "#C9A227" : "#3a3a2c"),
                      background: activeDay === i ? "#C9A227" : "transparent",
                      color: activeDay === i ? "#14140F" : "#EDEAE0",
                      fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "'Tajawal', sans-serif"
                    }}
                  >
                    {d.title}
                  </button>
                ))}
              </div>

              <div style={{ marginBottom: 10, fontSize: 15, fontWeight: 700, color: "#EDEAE0" }}>{plan.days[activeDay].focus}</div>

              <div style={{ display: "grid", gap: 10 }}>
                {plan.days[activeDay].exercises.map((ex, i) => {
                  const exId = `${activeDay}-${i}`;
                  const done = todayRec?.done?.includes(exId);
                  return (
                    <div key={i} style={{ background: "#1F2318", border: "1px solid " + (done ? "#C9A227" : "#3a3a2c"), borderRadius: 12, padding: 14 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 2, textDecoration: done ? "line-through" : "none", opacity: done ? 0.6 : 1 }}>{ex.name}</div>
                          <div className="cc-stencil" style={{ color: "#C9A227", fontSize: 14 }}>{ex.sets} × {ex.reps}</div>
                          {ex.note && <div style={{ color: "#7D8570", fontSize: 12, marginTop: 4 }}>{ex.note}</div>}
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <button onClick={() => askAboutExercise(ex.name)} style={{ background: "transparent", border: "1px solid #3a3a2c", borderRadius: 8, padding: 8, cursor: "pointer", color: "#EDEAE0" }} title="اسأل الكابتن عن التمرين ده">
                            <MessageCircle size={16} />
                          </button>
                          <button onClick={() => toggleExercise(activeDay, i)} style={{ background: done ? "#C9A227" : "transparent", border: "1px solid #C9A227", borderRadius: 8, padding: 8, cursor: "pointer", color: done ? "#14140F" : "#C9A227" }}>
                            <Check size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {(plan.days[activeDay].nutritionTip || plan.days[activeDay].glowupTip) && (
                <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
                  {plan.days[activeDay].nutritionTip && (
                    <div style={{ background: "#1F2318", border: "1px solid #3a3a2c", borderRadius: 12, padding: 14, display: "flex", gap: 10 }}>
                      <Apple size={18} color="#C9A227" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, color: "#7D8570", marginBottom: 3 }}>نصيحة ضابط التغذية</div>
                        <div style={{ fontSize: 13, lineHeight: 1.7 }}>{plan.days[activeDay].nutritionTip}</div>
                      </div>
                      <button onClick={() => { setActiveTab("chat"); setActiveSpecialist("nutrition"); }} style={{ background: "transparent", border: "none", color: "#C9A227", cursor: "pointer", flexShrink: 0 }} title="اسأل ضابط التغذية">
                        <MessageCircle size={16} />
                      </button>
                    </div>
                  )}
                  {plan.days[activeDay].glowupTip && (
                    <div style={{ background: "#1F2318", border: "1px solid #3a3a2c", borderRadius: 12, padding: 14, display: "flex", gap: 10 }}>
                      <Sparkles size={18} color="#C9A227" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, color: "#7D8570", marginBottom: 3 }}>نصيحة ضابط المظهر</div>
                        <div style={{ fontSize: 13, lineHeight: 1.7 }}>{plan.days[activeDay].glowupTip}</div>
                      </div>
                      <button onClick={() => { setActiveTab("chat"); setActiveSpecialist("glowup"); }} style={{ background: "transparent", border: "none", color: "#C9A227", cursor: "pointer", flexShrink: 0 }} title="اسأل ضابط المظهر">
                        <MessageCircle size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {planError && !plan && (
            <div style={{ textAlign: "center", padding: 30 }}>
              <p style={{ color: "#B3341C", marginBottom: 14 }}>{planError}</p>
              <button onClick={() => generatePlan(profile, settings)} style={Camp_btnPrimary}>حاول تاني</button>
            </div>
          )}
        </div>
      )}

      {activeTab === "chat" && (
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 20px", display: "flex", flexDirection: "column", height: "calc(100vh - 150px)" }} className="cc-anim">
          <div className="cc-scrollbar" style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10, marginBottom: 6 }}>
            {Object.values(Camp_SPECIALISTS).map((spec) => (
              <button
                key={spec.id}
                onClick={() => setActiveSpecialist(spec.id)}
                style={{
                  flexShrink: 0, padding: "8px 14px", borderRadius: 20, border: "1px solid " + (activeSpecialist === spec.id ? "#C9A227" : "#3a3a2c"),
                  background: activeSpecialist === spec.id ? "#C9A227" : "transparent",
                  color: activeSpecialist === spec.id ? "#14140F" : "#EDEAE0",
                  fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "'Tajawal', sans-serif"
                }}
              >
                {spec.icon} {spec.label}
              </button>
            ))}
          </div>
          <div className="cc-scrollbar" style={{ flex: 1, overflowY: "auto", marginBottom: 12 }}>
            {(messages[activeSpecialist] || []).length === 0 && (
              <div style={{ color: "#7D8570", fontSize: 14, padding: "20px 0", lineHeight: 1.8 }}>
                <div style={{ fontSize: 22, marginBottom: 8 }}>{Camp_SPECIALISTS[activeSpecialist].icon}</div>
                <div>{Camp_SPECIALISTS[activeSpecialist].welcome}</div>
              </div>
            )}
            {(messages[activeSpecialist] || []).map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-start" : "flex-end", marginBottom: 10 }}>
                <div style={{
                  maxWidth: "85%", padding: "10px 14px", borderRadius: 14,
                  background: m.role === "user" ? "#2a2a20" : "#1F2318",
                  border: m.role === "assistant" ? "1px solid #C9A227" : "none",
                  fontSize: 14, lineHeight: 1.8, whiteSpace: "pre-wrap"
                }}>
                  {m.content}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
                <div style={{ padding: "10px 14px", borderRadius: 14, background: "#1F2318", border: "1px solid #C9A227", fontSize: 13, color: "#7D8570" }}>
                  {Camp_SPECIALISTS[activeSpecialist].label} بيكتب...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          <div style={{ display: "flex", gap: 8, paddingBottom: 10 }}>
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendChat()}
              placeholder={`اسأل ${Camp_SPECIALISTS[activeSpecialist].label}...`}
              style={{ ...Camp_inputStyle, marginBottom: 0, flex: 1 }}
            />
            <button onClick={() => sendChat()} disabled={chatLoading} style={{ ...Camp_btnPrimary, padding: "0 16px" }}>
              <Send size={18} />
            </button>
          </div>
        </div>
      )}

      {activeTab === "settings" && (
        <div style={{ maxWidth: 480, margin: "0 auto", padding: "0 20px" }} className="cc-anim">
          <h3 className="cc-display" style={{ fontSize: 18, marginBottom: 16 }}>إعدادات المعسكر</h3>

          <label style={Camp_labelStyle}>أيام التمرين أسبوعيًا</label>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {[3, 4, 5, 6].map((d) => (
              <Camp_Chip key={d} selected={settings.days === d} label={`${d} أيام`} onClick={() => updatePlanForNewSettings({ ...settings, days: d })} />
            ))}
          </div>

          <label style={Camp_labelStyle}>المستوى</label>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {Camp_LEVELS.map((l) => (
              <Camp_Chip key={l.id} selected={settings.level === l.id} label={l.label} onClick={() => updatePlanForNewSettings({ ...settings, level: l.id })} />
            ))}
          </div>

          <label style={Camp_labelStyle}>المعدات المتاحة</label>
          <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
            {Camp_EQUIPMENT.map((e) => (
              <Camp_Chip key={e.id} selected={settings.equipment === e.id} label={e.label} onClick={() => updatePlanForNewSettings({ ...settings, equipment: e.id })} />
            ))}
          </div>

          {planLoading && <div style={{ color: "#7D8570", marginBottom: 16, fontSize: 13 }}>جاري تجهيز اليوم {planProgress.current} من {planProgress.total}...</div>}

          <div style={{ borderTop: "1px solid #3a3a2c", paddingTop: 16, marginTop: 4 }}>
            <button onClick={() => setExportOpen(true)} style={{ ...Camp_btnGhost, width: "100%", justifyContent: "center", marginBottom: 10 }}>
              <ClipboardList size={16} /> تصدير الخطة لـ Microsoft To Do
            </button>
            <p style={{ fontSize: 12, color: "#7D8570", lineHeight: 1.7, marginBottom: 16 }}>
              ملحوظة: مفيش ربط مباشر مع Microsoft To Do متاح جوه التطبيق ده لأنه محتاج تسجيل دخول رسمي من مايكروسوفت. الأسهل: تنسخ الخطة وتلزقها في تطبيق To Do يدويًا، أو لو حابب أقدر أشرحلك تعمل ربط تلقائي بره التطبيق عن طريق Power Automate.
            </p>
            <button onClick={() => { if (!window.confirm("متأكد إنك عايز تمسح سجل التمرين كله؟")) return; setCheckins({}); window.storage.set("checkins", "{}").catch(() => {}); }} style={{ ...Camp_btnGhost, width: "100%", justifyContent: "center", color: "#B3341C", borderColor: "#B3341C" }}>
              <RotateCcw size={16} /> إعادة ضبط التتبع اليومي
            </button>
          </div>
        </div>
      )}

      {exportOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "flex-end", zIndex: 50 }} onClick={() => setExportOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: "#1F2318", width: "100%", maxHeight: "75vh", borderRadius: "16px 16px 0 0", padding: 20, overflowY: "auto" }} className="cc-scrollbar">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
              <div className="cc-display" style={{ fontWeight: 800 }}>نسخ الخطة</div>
              <button onClick={() => setExportOpen(false)} style={{ background: "transparent", border: "none", color: "#EDEAE0", cursor: "pointer" }}><X size={20} /></button>
            </div>
            <textarea readOnly value={exportText()} style={{ width: "100%", height: 220, background: "#14140F", color: "#EDEAE0", border: "1px solid #3a3a2c", borderRadius: 10, padding: 12, fontSize: 13, fontFamily: "'Tajawal', sans-serif", marginBottom: 12 }} />
            <button
              onClick={() => { navigator.clipboard.writeText(exportText()); }}
              style={{ ...Camp_btnPrimary, width: "100%", justifyContent: "center" }}
            >
              <Copy size={16} /> نسخ عشان تلزقها في To Do
            </button>
          </div>
        </div>
      )}

      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#1F2318", borderTop: "1px solid #3a3a2c", display: "flex", maxWidth: 480, margin: "0 auto" }}>
        <Camp_NavBtn icon={<Home size={20} />} label="الرئيسية" active={activeTab === "home"} onClick={() => setActiveTab("home")} />
        <Camp_NavBtn icon={<MessageCircle size={20} />} label="الضباط" active={activeTab === "chat"} onClick={() => setActiveTab("chat")} />
        <Camp_NavBtn icon={<SettingsIcon size={20} />} label="الإعدادات" active={activeTab === "settings"} onClick={() => setActiveTab("settings")} />
      </div>
    </div>
  );
}

function Camp_NavBtn({ icon, label, active, onClick }) {
  return (
    <button onClick={onClick} style={{ flex: 1, background: "transparent", border: "none", padding: "10px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, color: active ? "#C9A227" : "#7D8570", cursor: "pointer" }}>
      {icon}
      <span style={{ fontSize: 11, fontFamily: "'Tajawal', sans-serif" }}>{label}</span>
    </button>
  );
}

function Camp_OptionCard({ selected, label, sub, onClick }) {
  return (
    <button onClick={onClick} style={{
      textAlign: "right", padding: "14px 16px", borderRadius: 12,
      border: "1px solid " + (selected ? "#C9A227" : "#3a3a2c"),
      background: selected ? "rgba(201,162,39,0.12)" : "#1F2318",
      color: "#EDEAE0", cursor: "pointer", fontFamily: "'Tajawal', sans-serif"
    }}>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color: "#7D8570", marginTop: 2 }}>{sub}</div>}
    </button>
  );
}

function Camp_Chip({ selected, label, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "8px 14px", borderRadius: 20,
      border: "1px solid " + (selected ? "#C9A227" : "#3a3a2c"),
      background: selected ? "#C9A227" : "transparent",
      color: selected ? "#14140F" : "#EDEAE0",
      fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "'Tajawal', sans-serif"
    }}>
      {label}
    </button>
  );
}

const Camp_inputStyle = {
  width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid #3a3a2c",
  background: "#1F2318", color: "#EDEAE0", fontSize: 15, marginBottom: 14,
  fontFamily: "'Tajawal', sans-serif", outline: "none"
};

const Camp_labelStyle = { display: "block", fontSize: 13, color: "#7D8570", marginBottom: 8, fontWeight: 700 };

const Camp_btnPrimary = {
  flex: 1, background: "#C9A227", color: "#14140F", border: "none", borderRadius: 10,
  padding: "13px 18px", fontWeight: 800, fontSize: 15, cursor: "pointer",
  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
  fontFamily: "'Tajawal', sans-serif"
};

const Camp_btnGhost = {
  background: "transparent", color: "#EDEAE0", border: "1px solid #3a3a2c", borderRadius: 10,
  padding: "13px 18px", fontWeight: 700, fontSize: 14, cursor: "pointer",
  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
  fontFamily: "'Tajawal', sans-serif"
};

/* ---------------------------------------------------------------------
   3) دفتر معايرة طرق المذاكرة — Study Method Advisor
--------------------------------------------------------------------- */

const Study_STORAGE_KEY = "study-advisor-data-v1";

const Study_CRITERIA = [
  { key: "time", label: "الوقت", hint: "محتاج وقت قد ايه" },
  { key: "effectiveness", label: "الفاعلية", hint: "بتثبّت المعلومة قد ايه" },
  { key: "suitability", label: "التناسب", hint: "مناسبة لنوع المادة دي" },
  { key: "ease", label: "السهولة", hint: "سهلة تتنفذ من غير مجهود زيادة" },
  { key: "goalFit", label: "التوافق مع الهدف", hint: "بتقربك من هدفك قد ايه" },
];

const Study_STATES = ["مرتاح ومركز", "تحت ضغط", "وقت قليل جدًا", "تعبان / مفيش طاقة"];

const Study_DEFAULT_METHODS = [
  {
    id: "m1",
    name: "الاسترجاع النشط (Active Recall)",
    note: "بتقفل الكتاب وتحاول تفتكر المعلومة من دماغك مش تقرأها تاني.",
    tags: ["حفظ", "مواد نظرية", "مذاكرة سريعة"],
    scores: { time: 8, effectiveness: 9, suitability: 8, ease: 6, goalFit: 8 },
    routine: true,
  },
  {
    id: "m2",
    name: "التكرار المتباعد (Spaced Repetition)",
    note: "بتراجع المعلومة على فترات متباعدة بدل ما تحشرها في يوم واحد.",
    tags: ["حفظ", "مراجعة", "مدى طويل"],
    scores: { time: 6, effectiveness: 9, suitability: 7, ease: 5, goalFit: 9 },
    routine: true,
  },
  {
    id: "m3",
    name: "تقنية فاينمان (Feynman)",
    note: "بتشرح الموضوع لحد تاني -أو لنفسك- بكلام بسيط زي ما تشرحه لطفل.",
    tags: ["فهم", "مواد صعبة", "مفاهيم"],
    scores: { time: 5, effectiveness: 9, suitability: 9, ease: 5, goalFit: 7 },
    routine: false,
  },
  {
    id: "m4",
    name: "بومودورو (Pomodoro)",
    note: "25 دقيقة تركيز كامل، 5 دقايق راحة، وتكرر.",
    tags: ["تركيز", "وقت قليل", "تحت ضغط"],
    scores: { time: 9, effectiveness: 7, suitability: 6, ease: 9, goalFit: 6 },
    routine: true,
  },
];

const Study_clamp10 = (n) => Math.max(1, Math.min(10, Number(n) || 1));
const Study_avgScore = (scores) => {
  const vals = Study_CRITERIA.map((c) => scores[c.key] ?? 5);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
};

function Study_Gauge10({ value, size = 64 }) {
  const r = size / 2 - 6;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(10, value)) / 10;
  const color =
    value >= 8 ? "var(--accent)" : value >= 5.5 ? "var(--accent-soft)" : "var(--muted-red)";
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gauge-track)" strokeWidth="6" />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="6"
        strokeDasharray={`${c * pct} ${c}`} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dasharray 0.5s ease" }}
      />
      <text x="50%" y="52%" textAnchor="middle" dominantBaseline="middle" fill="var(--ink)"
        style={{ fontFamily: "var(--font-mono)", fontSize: size * 0.28, fontWeight: 600 }}>
        {value.toFixed(1)}
      </text>
    </svg>
  );
}

function Study_CriteriaSliders({ scores, onChange }) {
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {Study_CRITERIA.map((c) => (
        <div key={c.key}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
            <span style={{ color: "var(--ink)", fontWeight: 600 }}>{c.label}</span>
            <span>{scores[c.key]}/10</span>
          </div>
          <input
            type="range" min="1" max="10" value={scores[c.key]}
            onChange={(e) => onChange(c.key, Study_clamp10(e.target.value))}
            style={{ width: "100%", accentColor: "var(--accent)" }}
          />
          <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{c.hint}</div>
        </div>
      ))}
    </div>
  );
}

function StudyApp() {
  const [methods, setMethods] = useState(Study_DEFAULT_METHODS);
  const [goals, setGoals] = useState({ shortTerm: "", longTerm: "" });
  const [loaded, setLoaded] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newMethod, setNewMethod] = useState({
    name: "", note: "", tags: "",
    scores: { time: 5, effectiveness: 5, suitability: 5, ease: 5, goalFit: 5 },
  });
  const [rec, setRec] = useState({ subject: "", state: Study_STATES[0] });
  const [recResult, setRecResult] = useState(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get(Study_STORAGE_KEY, false);
        if (res && res.value) {
          const parsed = JSON.parse(res.value);
          if (parsed.methods) setMethods(parsed.methods);
          if (parsed.goals) setGoals(parsed.goals);
        }
      } catch (e) {
        // no saved data yet
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await window.storage.set(Study_STORAGE_KEY, JSON.stringify({ methods, goals }), false);
      } catch (e) {
        console.error("save failed", e);
      }
    }, 400);
    return () => clearTimeout(saveTimer.current);
  }, [methods, goals, loaded]);

  const addMethod = () => {
    if (!newMethod.name.trim()) return;
    const m = {
      id: "m" + Date.now(),
      name: newMethod.name.trim(),
      note: newMethod.note.trim(),
      tags: newMethod.tags.split(",").map((t) => t.trim()).filter(Boolean),
      scores: newMethod.scores,
      routine: false,
    };
    setMethods((prev) => [m, ...prev]);
    setNewMethod({ name: "", note: "", tags: "", scores: { time: 5, effectiveness: 5, suitability: 5, ease: 5, goalFit: 5 } });
    setShowAdd(false);
  };

  const removeMethod = (id) => setMethods((prev) => prev.filter((m) => m.id !== id));
  const toggleRoutine = (id) => setMethods((prev) => prev.map((m) => (m.id === id ? { ...m, routine: !m.routine } : m)));

  const runRecommendation = () => {
    if (methods.length === 0) return;
    const stateKeywords = {
      "مرتاح ومركز": ["فهم", "مفاهيم", "مواد صعبة"],
      "تحت ضغط": ["تحت ضغط", "مذاكرة سريعة", "وقت قليل"],
      "وقت قليل جدًا": ["وقت قليل", "تركيز"],
      "تعبان / مفيش طاقة": ["سهولة", "تركيز", "مذاكرة سريعة"],
    };
    const kws = stateKeywords[rec.state] || [];
    const subjectWord = rec.subject.trim();

    const scored = methods.map((m) => {
      const base = Study_avgScore(m.scores);
      const tagMatch = m.tags.some((t) => kws.includes(t)) ? 1.2 : 0;
      const subjectMatch = subjectWord && m.tags.some((t) => subjectWord.includes(t) || t.includes(subjectWord)) ? 0.8 : 0;
      const routineBonus = m.routine ? 0.3 : 0;
      return { m, final: base + tagMatch + subjectMatch + routineBonus, base };
    });
    scored.sort((a, b) => b.final - a.final);
    const top = scored[0];
    const reasons = [];
    const bestCrit = Study_CRITERIA.slice().sort((a, b) => top.m.scores[b.key] - top.m.scores[a.key])[0];
    reasons.push(`أعلى نقطة قوة فيها: ${bestCrit.label} (${top.m.scores[bestCrit.key]}/10)`);
    if (top.m.routine) reasons.push("الطريقة دي أصلاً روتين ثابت عندك، فمفيش تكلفة تعلّم إضافية");
    if (top.m.tags.some((t) => kws.includes(t))) reasons.push(`مناسبة لحالتك النهاردة "${rec.state}"`);
    setRecResult({ pick: top.m, score: top.base, reasons });
  };

  return (
    <div
      style={{
        "--bg": "#12161D", "--panel": "#1A2029", "--panel-2": "#20273233",
        "--ink": "#ECEFF3", "--muted": "#8A94A6", "--accent": "#E8A33D",
        "--accent-soft": "#C9A46A", "--muted-red": "#C96A5B", "--teal": "#4FB6A8",
        "--border": "#2A3140", "--gauge-track": "#262D3A",
        "--font-display": "'Spectral', Georgia, serif", "--font-body": "'Inter', system-ui, sans-serif",
        "--font-mono": "'IBM Plex Mono', monospace",
        background: "var(--bg)", color: "var(--ink)", fontFamily: "var(--font-body)",
        minHeight: "100%", padding: "28px 20px 60px", direction: "rtl", boxSizing: "border-box",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Spectral:wght@400;500;600&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');
        input[type=text], textarea {
          background: var(--panel-2); border: 1px solid var(--border); color: var(--ink);
          border-radius: 8px; padding: 8px 10px; font-family: var(--font-body); font-size: 14px; width: 100%;
        }
        input[type=text]:focus, textarea:focus, select:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
        button { font-family: var(--font-body); cursor: pointer; }
        select { background: var(--panel-2); border: 1px solid var(--border); color: var(--ink); border-radius: 8px; padding: 8px 10px; font-size: 14px; width: 100%; }
      `}</style>

      <FocusTimer />
      <header style={{ maxWidth: 980, margin: "0 auto 28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <Gauge size={22} color="var(--accent)" />
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--muted)", letterSpacing: 1 }}>
            لوحة قياس المذاكرة
          </span>
        </div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 32, margin: "0 0 6px", fontWeight: 600 }}>
          دفتر معايرة طرق المذاكرة
        </h1>
        <p style={{ color: "var(--muted)", fontSize: 14, margin: 0, maxWidth: 640 }}>
          كل طريقة مذاكرة بتتقاس على خمس معايير من عشرة، وبتقدر تحولها روتين ثابت. وصف حالتك النهاردة، والدفتر يقترحلك أنسب طريقة.
        </p>
      </header>

      <section style={{ maxWidth: 980, margin: "0 auto 24px", background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 14, padding: 18, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <Target size={18} color="var(--teal)" style={{ marginTop: 3, flexShrink: 0 }} />
          <div style={{ width: "100%" }}>
            <div style={{ fontSize: 12, color: "var(--muted)", fontFamily: "var(--font-mono)", marginBottom: 4 }}>هدف قصير المدى</div>
            <textarea rows={2} placeholder="مثال: أحسّن معدلي في مادة معينة الترم ده" value={goals.shortTerm} onChange={(e) => setGoals((g) => ({ ...g, shortTerm: e.target.value }))} />
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
          <Compass size={18} color="var(--accent)" style={{ marginTop: 3, flexShrink: 0 }} />
          <div style={{ width: "100%" }}>
            <div style={{ fontSize: 12, color: "var(--muted)", fontFamily: "var(--font-mono)", marginBottom: 4 }}>هدف طويل المدى</div>
            <textarea rows={2} placeholder="مثال: قبول في UWC أو أكسفورد" value={goals.longTerm} onChange={(e) => setGoals((g) => ({ ...g, longTerm: e.target.value }))} />
          </div>
        </div>
      </section>

      <div style={{ maxWidth: 980, margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", gap: 20 }}>
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ListChecks size={18} color="var(--accent)" />
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: 18, margin: 0, fontWeight: 600 }}>الطرق المسجّلة</h2>
            </div>
            <button
              onClick={() => setShowAdd((s) => !s)}
              style={{ display: "flex", alignItems: "center", gap: 6, background: "var(--accent)", color: "#1A1204", border: "none", borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 600 }}
            >
              {showAdd ? <X size={14} /> : <Plus size={14} />}
              {showAdd ? "إلغاء" : "طريقة جديدة"}
            </button>
          </div>

          {showAdd && (
            <div style={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 12, padding: 16, marginBottom: 16, display: "grid", gap: 10 }}>
              <input type="text" placeholder="اسم الطريقة" value={newMethod.name} onChange={(e) => setNewMethod((n) => ({ ...n, name: e.target.value }))} />
              <textarea rows={2} placeholder="عملتلك إيه بالظبط وساعدتك في إيه؟" value={newMethod.note} onChange={(e) => setNewMethod((n) => ({ ...n, note: e.target.value }))} />
              <input type="text" placeholder="تاجات (افصل بفاصلة): حفظ, مواد نظرية, تحت ضغط..." value={newMethod.tags} onChange={(e) => setNewMethod((n) => ({ ...n, tags: e.target.value }))} />
              <Study_CriteriaSliders scores={newMethod.scores} onChange={(key, val) => setNewMethod((n) => ({ ...n, scores: { ...n.scores, [key]: val } }))} />
              <button onClick={addMethod} style={{ background: "var(--teal)", color: "#08201C", border: "none", borderRadius: 8, padding: "9px 14px", fontWeight: 600, fontSize: 14 }}>
                حفظ الطريقة
              </button>
            </div>
          )}

          <div style={{ display: "grid", gap: 12 }}>
            {methods.map((m) => {
              const score = Study_avgScore(m.scores);
              return (
                <div key={m.id} style={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 12, padding: 14, display: "flex", gap: 14, alignItems: "center" }}>
                  <Study_Gauge10 value={score} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 600, fontSize: 15 }}>{m.name}</span>
                      {m.routine && (
                        <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", background: "rgba(79,182,168,0.15)", color: "var(--teal)", padding: "2px 7px", borderRadius: 20, border: "1px solid rgba(79,182,168,0.35)" }}>
                          روتين ثابت
                        </span>
                      )}
                    </div>
                    {m.note && <p style={{ margin: "4px 0 6px", fontSize: 13, color: "var(--muted)" }}>{m.note}</p>}
                    {m.tags.length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {m.tags.map((t) => (
                          <span key={t} style={{ fontSize: 11, color: "var(--muted)", border: "1px solid var(--border)", borderRadius: 20, padding: "2px 8px", fontFamily: "var(--font-mono)" }}>{t}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
                    <button
                      onClick={() => toggleRoutine(m.id)}
                      title="اعمله روتين"
                      style={{ background: m.routine ? "rgba(79,182,168,0.15)" : "var(--panel-2)", border: "1px solid var(--border)", color: m.routine ? "var(--teal)" : "var(--muted)", borderRadius: 6, padding: "5px 8px", fontSize: 11 }}
                    >
                      {m.routine ? "شيل من الروتين" : "ضيفه للروتين"}
                    </button>
                    <button onClick={() => removeMethod(m.id)} title="امسح" style={{ background: "transparent", border: "none", color: "var(--muted-red)", padding: "3px" }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside>
          <div style={{ background: "var(--panel)", border: "1px solid var(--border)", borderRadius: 12, padding: 16, position: "sticky", top: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Sparkles size={17} color="var(--accent)" />
              <h2 style={{ fontFamily: "var(--font-display)", fontSize: 16, margin: 0, fontWeight: 600 }}>اقترحلي طريقة</h2>
            </div>
            <div style={{ display: "grid", gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>المادة أو الموضوع</div>
                <input type="text" placeholder="مثلاً: فيزياء، تاريخ..." value={rec.subject} onChange={(e) => setRec((r) => ({ ...r, subject: e.target.value }))} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>حالتك النهاردة</div>
                <select value={rec.state} onChange={(e) => setRec((r) => ({ ...r, state: e.target.value }))}>
                  {Study_STATES.map((s) => (<option key={s} value={s}>{s}</option>))}
                </select>
              </div>
              <button
                onClick={runRecommendation}
                style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "var(--accent)", color: "#1A1204", border: "none", borderRadius: 8, padding: "9px 14px", fontWeight: 600, fontSize: 14 }}
              >
                هاتلي أنسب طريقة <ChevronRight size={14} />
              </button>
            </div>

            {recResult && (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <Study_Gauge10 value={recResult.score} size={48} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{recResult.pick.name}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{recResult.pick.note}</div>
                  </div>
                </div>
                <ul style={{ margin: 0, paddingRight: 18, fontSize: 12.5, color: "var(--muted)", display: "grid", gap: 4 }}>
                  {recResult.reasons.map((r, i) => (<li key={i}>{r}</li>))}
                </ul>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------
   4) Level It Up — متابع العادات، بيقرا من باقي الأقسام
   معرّفات العادات ومفتاح التخزين ثابتين عشان التقدم ميتمسحش مع أي تعديل.
--------------------------------------------------------------------- */

const Level_KEY = "levelitup-v1";
const Level_HABITS = [
  { id: "fajr", n: "صحيان الفجر", at: "أول اليوم", rep: "السهر" },
  { id: "quran", n: "ربع حزب قرآن", at: "بعد صلاة الفجر", rep: "السوشيال والريلز" },
  { id: "study", n: "مذاكرة 3 ساعات", at: "بعد القرآن", rep: "السوشيال والريلز" },
  { id: "cali", n: "كاليسثينكس 45 د", at: "قبل الفطار", rep: "السوشيال والريلز", week: 4 },
  { id: "book", n: "10 صفحات كتاب", at: "قبل النوم", rep: "الريلز قبل النوم" },
  { id: "sleep", n: "في السرير قبل 11", at: "أقصى ميعاد للنوم", rep: "السهر" },
];
const Level_DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const Level_key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const Level_parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
const Level_add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const Level_weeks = (days) => {
  const m = {};
  days.forEach((d) => { const k = Level_key(Level_add(d, -((d.getDay() + 1) % 7))); (m[k] = m[k] || []).push(d); });
  return Object.values(m);
};

const Level_CSS = `
.lvl{--bg:#000;--card:#19191c;--ink:#fff;--mute:#a2a2ab;--line:#34343a;--or:#ff9130;--pu:#9d74f5;--on:#000;--bad:#ff6464;min-height:100vh;background:var(--bg);color:var(--ink);font:16px/1.6 'Tajawal',Tahoma,sans-serif;padding:14px 14px 30px}
.lvl.light{--bg:#f1f1f3;--card:#fff;--ink:#17171a;--mute:#66666f;--line:#d6d6dc;--or:#f4811f;--pu:#7b4ddb;--on:#fff;--bad:#d63b3b}
.lvl *{box-sizing:border-box}.lvl .wrap{max-width:640px;margin:auto}
.lvl h1{margin:0;font-size:32px;font-weight:900}.lvl h2{font-size:19px;font-weight:800;margin:26px 0 8px}
.lvl button{font:inherit;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;cursor:pointer}
.lvl button:focus-visible{outline:3px solid var(--or)}
.lvl .row{display:flex;justify-content:space-between;align-items:center;gap:8px}
.lvl .tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:12px 0}
.lvl .tabs button[aria-selected=true]{background:var(--ink);color:var(--bg);font-weight:700}
.lvl .bar{height:16px;background:var(--line);border-radius:99px;overflow:hidden}
.lvl .bar i{display:block;height:100%;background:linear-gradient(to left,var(--pu),var(--or));transition:width .5s}
.lvl .mute,.lvl small{color:var(--mute);font-size:13px;display:block}
.lvl .today{width:100%;display:flex;gap:12px;align-items:center;text-align:start;padding:14px;margin-bottom:8px}
.lvl .today.done{border-color:var(--pu)}
.lvl .tick{width:34px;height:34px;flex:none;border-radius:50%;border:3px solid var(--line);display:grid;place-items:center;font-weight:900}
.lvl .done .tick{background:var(--pu);border-color:var(--pu);color:var(--on)}
.lvl .streak{margin-inline-start:auto;color:var(--or);font-weight:800;text-align:center;white-space:nowrap}
.lvl .scroll{overflow-x:auto;background:var(--card);border-radius:12px;padding-bottom:6px}
.lvl table{border-collapse:separate;border-spacing:3px}.lvl th{font-size:11px;font-weight:600;color:var(--mute)}
.lvl th.name{position:sticky;right:0;background:var(--card);color:var(--ink);text-align:start;font-size:13px;min-width:104px;max-width:104px;z-index:1;padding:2px 6px}
.lvl td button{width:34px;height:34px;padding:0;border-radius:8px;background:transparent}
.lvl td button.on{background:var(--pu);border-color:var(--pu);color:var(--on)}
.lvl td button.now{border:2px solid var(--or)}.lvl td button:disabled{opacity:.3;cursor:default}
.lvl .panel{background:var(--card);border-radius:12px;padding:12px;margin-bottom:8px}
.lvl .week{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:11px}
.lvl .col{height:110px;display:flex;align-items:flex-end;background:var(--bg);border-radius:6px;overflow:hidden}
.lvl .col i{display:block;width:100%;background:var(--pu)}.lvl .weak .col i{background:var(--bad)}.lvl .weak b{color:var(--bad)}
.lvl textarea{width:100%;height:80px;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:8px;direction:ltr;margin:8px 0}
.lvl .warn{color:var(--bad);font-weight:700}
`;

function LevelApp() {
  const [data, setData] = useState(null);
  const [links, setLinks] = useState({ camp: {}, method: "", goal: "", roads: [] });
  const [tab, setTab] = useState(0);
  const [warn, setWarn] = useState("");
  const [box, setBox] = useState("");
  const [text, setText] = useState("");
  const canSave = useRef(true);

  const save = async (next) => {
    setData(next);
    if (!canSave.current) return;
    try {
      if (!(await window.storage.set(Level_KEY, JSON.stringify(next), false))) throw new Error("save");
      setWarn("");
    } catch (e) {
      setWarn("آخر تغيير متحفظش. خد نسخة احتياطية من تحت.");
    }
  };

  useEffect(() => {
    (async () => {
      // قراءة بس من باقي الأقسام، من غير أي تعديل في بياناتهم
      const read = async (k) => {
        try { return JSON.parse((await window.storage.get(k, false)).value); } catch (e) { return null; }
      };
      const [camp, study, roads] = await Promise.all([read("checkins"), read(Study_STORAGE_KEY), read(Road_INDEX_KEY)]);
      const best = [...(study?.methods || Study_DEFAULT_METHODS)].sort((a, b) => Study_avgScore(b.scores) - Study_avgScore(a.scores))[0];
      setLinks({ camp: camp || {}, method: best?.name || "", goal: study?.goals?.shortTerm || "", roads: Array.isArray(roads) ? roads : [] });

      let next = { start: Level_key(new Date()), checks: {}, theme: "dark" };
      try {
        const r = await window.storage.get(Level_KEY, false);
        if (r?.value) next = { ...next, ...JSON.parse(r.value) };
      } catch (e) {
        if (e?.code === "read_failed") {
          canSave.current = false;
          setWarn("مقدرتش أقرا تقدمك المحفوظ. اقفل وافتح تاني. مش هحفظ دلوقتي عشان مفيش حاجة تتمسح.");
        }
      }
      // أيام المعسكر المكتملة بتتنسخ هنا، فتفضل حتى لو سجل المعسكر اتمسح
      const cali = { ...next.checks.cali };
      Object.entries(camp || {}).forEach(([day, rec]) => { if (rec?.allDone && day >= next.start) cali[day] = 1; });
      const studied = { ...next.checks.study };
      Object.entries((await read(FOCUS_KEY)) || {}).forEach(([day, mins]) => { if (mins >= 180 && day >= next.start) studied[day] = 1; });
      save({ ...next, checks: { ...next.checks, cali, study: studied } });
    })();
  }, []);

  if (!data) return <div className="lvl"><style>{Level_CSS}</style>بيحمّل تقدمك...</div>;

  const t = Level_parse(Level_key(new Date()));
  const start = Level_parse(data.start);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 3);
  const days = [];
  for (let d = start; d < end; d = Level_add(d, 1)) days.push(d);
  const past = days.filter((d) => d < t);
  const elapsed = days.filter((d) => d <= t);
  const done = (h, d) => !!data.checks[h.id]?.[Level_key(d)];
  const goal = (h, w) => Math.min(h.week, w.length);
  const count = (h, list) => list.filter((d) => done(h, d)).length;

  const streak = (h) => {
    const list = h.week
      ? Level_weeks(elapsed).map((w, i) => count(h, w) >= goal(h, Level_weeks(days)[i])).reverse()
      : elapsed.map((d) => done(h, d)).reverse();
    let n = 0;
    for (let i = 0; i < list.length; i++) { if (list[i]) n++; else if (i > 0) break; }
    return n;
  };

  const toggle = (h, d) => {
    const k = Level_key(d);
    const c = { ...data.checks[h.id] };
    if (c[k]) delete c[k];
    else { c[k] = 1; navigator.vibrate?.(25); }
    save({ ...data, checks: { ...data.checks, [h.id]: c } });
  };

  const note = (h) => {
    const out = [];
    if (h.id === "cali") out.push("بتتعلّم لوحدها لما تخلّص تمرين المعسكر كله");
    if (h.id === "study") {
      out.push("بتتعلّم لوحدها لما التايمر يوصل 180 دقيقة");
      if (links.method) out.push(`أعلى طريقة في دفترك: ${links.method}`);
      if (links.goal) out.push(`هدفك القريب: ${links.goal}`);
      links.roads.slice(0, 3).forEach((r) => out.push(`${r.title}: خلصت ${r.done} من ${r.total}`));
    }
    return out;
  };

  const habitsPage = () => {
    let got = 0, total = 0;
    Level_HABITS.forEach((h) => {
      if (h.week) Level_weeks(days).forEach((w) => { total += goal(h, w); got += Math.min(goal(h, w), count(h, w)); });
      else { total += days.length; got += count(h, days); }
    });
    const p = total ? (got / total) * 100 : 0;
    const msg = p === 0 ? "أول علامة هي أصعب واحدة. ابدأ." : p < 10 ? "بداية حقيقية، كمل." : p < 30 ? "بقيت ماشي على الطريق." : p < 60 ? "إنت بتبني حاجة تقيلة." : p < 90 ? "عدّيت النص، متقفش." : "إنت في آخر الرحلة، جامد.";
    return (
      <>
        <div className="row"><b>رحلة 3 شهور</b><b>{p.toFixed(p < 10 ? 1 : 0)}%</b></div>
        <div className="bar"><i style={{ width: `${p}%` }} /></div>
        <div>{msg}</div>
        <h2>النهارده</h2>
        {t >= end ? <p>خلصت الـ3 شهور. اطلب رحلة جديدة وتاريخك هيفضل محفوظ.</p> : Level_HABITS.map((h) => (
          <button key={h.id} className={`today ${done(h, t) ? "done" : ""}`} aria-pressed={done(h, t)} onClick={() => toggle(h, t)}>
            <span className="tick">{done(h, t) ? "✓" : ""}</span>
            <span>
              <b>{h.n}</b>
              <small>مربوطة بـ: {h.at}</small>
              <small>بدل: {h.rep}</small>
              {h.week && <small>الأسبوع ده: {count(h, Level_weeks(elapsed).pop())} من {h.week}</small>}
              {note(h).map((x, i) => <small key={i}>{x}</small>)}
            </span>
            <span className="streak">{streak(h)}<small>{h.week ? "أسبوع" : "يوم"} ورا بعض</small></span>
          </button>
        ))}
        <h2>الشبكة</h2>
        <p className="mute">دوس على أي يوم فات عشان تعلّمه. التمرين هدفه 4 مربعات في الأسبوع (من السبت للجمعة).</p>
        <div className="scroll">
          <table>
            <tbody>
              <tr><th className="name" />{days.map((d) => <th key={Level_key(d)}>{d.getDate()}<br />{d.getMonth() + 1}</th>)}</tr>
              {Level_HABITS.map((h) => (
                <tr key={h.id}>
                  <th className="name" scope="row">{h.n}</th>
                  {days.map((d) => (
                    <td key={Level_key(d)}>
                      <button className={`${done(h, d) ? "on" : ""} ${Level_key(d) === Level_key(t) ? "now" : ""}`} disabled={d > t}
                        aria-label={`${h.n} ${Level_key(d)}`} aria-pressed={done(h, d)} onClick={() => toggle(h, d)}>
                        {done(h, d) ? "✓" : ""}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 26 }}>
          <button onClick={() => { setBox("out"); setText(JSON.stringify(data)); }}>نسخة احتياطية</button>
          <button onClick={() => { setBox("in"); setText(""); }}>استرجاع نسخة</button>
        </div>
        {box && <textarea value={text} readOnly={box === "out"} onChange={(e) => setText(e.target.value)} aria-label="النسخة" />}
        {box === "in" && <button onClick={() => {
          try {
            const o = JSON.parse(text);
            if (!/^\d{4}-\d\d-\d\d$/.test(o.start) || typeof o.checks !== "object") throw new Error("bad");
            const checks = { ...data.checks };
            Object.keys(o.checks).forEach((id) => { checks[id] = { ...checks[id], ...o.checks[id] }; });
            save({ ...data, start: o.start < data.start ? o.start : data.start, checks });
            setBox("");
          } catch (e) { setWarn("النسخة مش كاملة. انسخها كلها والصقها تاني."); }
        }}>ادمج النسخة</button>}
      </>
    );
  };

  const view = (s) => {
    const item = (x) => (
      <div key={x.h.id}>
        <div className="row"><span>{x.h.n}</span><b>{Math.round(x.r * 100)}%</b></div>
        <div className="bar"><i style={{ width: `${x.r * 100}%` }} /></div>
      </div>
    );
    const min = Math.min(...s.week.map((w) => w.r));
    const low = s.score.slice(3).reverse().filter((x) => x.r < 1);
    const tips = [];
    const worst = s.score[s.score.length - 1];
    const wd = s.week.find((w) => w.r === min);
    if (min < 1 && wd.slip.length) tips.push(`${wd.slip[0].n} بتقع يوم ${Level_DAYS[wd.n]}. جرّب تربطها بحاجة تانية في اليوم ده.`);
    if (worst.r < 0.5) tips.push(`${worst.h.n} محتاجة تتسهّل شوية. اعمل نص الكمية أسبوع لحد ما تثبت.`);
    const top = Level_HABITS.find((h) => !h.week && streak(h) >= 21);
    if (top) tips.push(`${top.n} بقالها 3 أسابيع ورا بعض. جاهز تعليها؟`);
    if (tips.length < 2) tips.push(`${s.score[0].h.n} أقوى عادة عندك. اعمل الصعبة وراها على طول.`);
    if (tips.length < 2) tips.push("جهّز من بالليل هدوم التمرين والكتاب عشان البداية تبقى أسهل.");
    return (
      <>
        <h2>العادات اللي بتحميها</h2><div className="panel">{s.score.slice(0, 3).map(item)}</div>
        <h2>العادات اللي بتقع منك</h2><div className="panel">{low.length ? low.map(item) : "ولا واحدة، ممتاز."}</div>
        <h2>بتقع إمتى؟</h2>
        <div className="panel week">
          {s.week.map((w) => (
            <div key={w.n} className={w.r === min && min < 1 ? "weak" : ""}>
              <b>{Math.round(w.r * 100)}%</b>
              <div className="col"><i style={{ height: `${w.r * 100}%` }} /></div>
              <b>{Level_DAYS[w.n]}</b>
              {w.slip.map((h) => <small key={h.id} style={{ fontSize: 10 }}>{h.n}</small>)}
            </div>
          ))}
        </div>
        <p className="mute">الأعمدة للعادات اليومية بس، التمرين محسوب بالأسبوع.</p>
        <h2>بعد ما تفوّت يوم</h2>
        <div className="panel">
          {s.misses ? `بترجع تاني يوم في ${Math.round((s.back / s.misses) * 100)}% من المرات. ${s.back / s.misses >= 0.5 ? "رجوعك سريع." : "غالباً بتسيبها فترة. خلي هدفك: متفوتش يومين ورا بعض."}` : "لسه مفيش تعثرات كفاية نحكم عليها."}
        </div>
        <h2>اقتراحات</h2>{tips.slice(0, 3).map((x) => <div className="panel" key={x}>{x}</div>)}
      </>
    );
  };

  const patternsPage = () => {
    const any = Object.values(data.checks).some((c) => Object.keys(c).length);
    const daily = Level_HABITS.filter((h) => !h.week);
    if (past.length >= 14 && any) {
      const score = Level_HABITS.map((h) => ({ h, r: Math.min(1, count(h, past) / (h.week ? (past.length * h.week) / 7 : past.length)) })).sort((a, b) => b.r - a.r);
      const week = [6, 0, 1, 2, 3, 4, 5].map((n) => {
        const ds = past.filter((d) => d.getDay() === n);
        const miss = daily.map((h) => ({ h, m: ds.filter((d) => !done(h, d)).length / (ds.length || 1) }));
        return { n, r: 1 - miss.reduce((a, x) => a + x.m, 0) / daily.length, slip: miss.filter((x) => x.m >= 0.5).sort((a, b) => b.m - a.m).slice(0, 2).map((x) => x.h) };
      });
      let misses = 0, back = 0;
      daily.forEach((h) => {
        for (let i = 1; i < past.length; i++) {
          if (!done(h, past[i]) && done(h, past[i - 1]) && elapsed[i + 1] < t) { misses++; if (done(h, elapsed[i + 1])) back++; }
        }
      });
      return view({ score, week, misses, back });
    }
    const sample = {
      score: Level_HABITS.map((h, i) => ({ h, r: 0.95 - i * 0.12 })),
      week: [6, 0, 1, 2, 3, 4, 5].map((n, i) => ({ n, r: [0.8, 0.9, 0.75, 0.85, 0.7, 0.4, 0.6][i], slip: i === 5 ? [Level_HABITS[2]] : [] })),
      misses: 10, back: 7,
    };
    return (
      <>
        <div className="panel"><b>لسه بنتعرف عليك.</b><br />محتاجين 14 يوم ومعاهم علاماتك. فاضل {Math.max(0, 14 - past.length)} يوم. اللي تحت مثال بس، مش بياناتك.</div>
        <div style={{ opacity: 0.55 }}>{view(sample)}</div>
      </>
    );
  };

  return (
    <div dir="rtl" className={`lvl ${data.theme === "light" ? "light" : ""}`}>
      <style>{Level_CSS}</style>
      <div className="wrap">
        <div className="row">
          <h1 dir="ltr">Level It Up</h1>
          <button onClick={() => save({ ...data, theme: data.theme === "light" ? "dark" : "light" })}>فاتح / غامق</button>
        </div>
        <div className="tabs" role="tablist">
          {["عاداتي", "أنماطي"].map((x, i) => <button key={x} role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{x}</button>)}
        </div>
        {warn && <div className="warn" role="alert">{warn}</div>}
        {tab ? patternsPage() : habitsPage()}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------
   5) المحطة الرئيسية — Hub يجمع الثلاثة مع بعض
--------------------------------------------------------------------- */

const HUB_SECTIONS = [
  {
    id: "level",
    title: "Level It Up",
    desc: "عاداتك اليومية وأنماطك، ومربوطة بالمعسكر والمذاكرة والرود ماب.",
    icon: Target,
    accent: "#9D74F5",
  },
  {
    id: "study",
    title: "دفتر معايرة المذاكرة",
    desc: "قيّم طرق مذاكرتك، اعملها روتين، واسأل عن أنسب طريقة لمادتك ولحالتك النهاردة.",
    icon: Gauge,
    accent: "#E8A33D",
  },
  {
    id: "roadmap",
    title: "رحلاتك التعليمية",
    desc: "رود ماب لأي مجال أو لغة تحب تتعلمها، بمحطات ومصادر موثوقة وكابتن بيرد على أسئلتك.",
    icon: Compass,
    accent: "#E8A23D",
  },
  {
    id: "camp",
    title: "معسكر اللياقة",
    desc: "خطة تمرين أسبوعية مخصصة، متابعة يومية، وضباط تغذية ومظهر يردوا على أسئلتك.",
    icon: Shield,
    accent: "#C9A227",
  },
];

/* ---------- إضافات Level It Up Camp ---------- */
const App_isWeb = () => typeof window !== "undefined" && window.__WEB__ === true;
const App_dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const App_read = async (k) => { try { return JSON.parse((await window.storage.get(k, false)).value); } catch (e) { return null; } };
const App_NO_AI = "الذكاء الاصطناعي مش شغال في نسخة الويب. نسختلك سؤالك (لو المتصفح سمح)، الصقه في Claude.";

const FOCUS_KEY = "levelitup-focus";
const FOCUS_RUN = "levelitup-focus-running";

function FocusTimer() {
  const [log, setLog] = useState(null);
  const [run, setRun] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [warn, setWarn] = useState("");
  const busy = useRef(false);

  useEffect(() => {
    (async () => {
      setRun(await App_read(FOCUS_RUN));
      try { setLog(JSON.parse((await window.storage.get(FOCUS_KEY, false)).value)); }
      catch (e) { if (e?.code === "read_failed") setWarn("مقدرتش أقرا دقايقك. اقفل وافتح تاني."); else setLog({}); }
    })();
  }, []);
  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [run]);

  const finish = async () => {
    if (busy.current || !run || !log) return;
    busy.current = true;
    const mins = Math.floor(Math.min(Date.now() - run.start, run.mins * 60000) / 60000);
    const day = App_dayKey(new Date(run.start));
    const next = { ...log, [day]: (log[day] || 0) + mins };
    try {
      await window.storage.set(FOCUS_KEY, JSON.stringify(next), false);
      await window.storage.set(FOCUS_RUN, "null", false);
      setLog(next); setRun(null); setWarn("");
      if (mins >= run.mins) navigator.vibrate?.([200, 100, 200]);
    } catch (e) { setWarn("الدقايق متحفظتش. دوس إيقاف تاني."); }
    busy.current = false;
  };

  const left = run ? Math.max(0, run.start + run.mins * 60000 - now) : 0;
  useEffect(() => { if (run && log && left === 0) finish(); }, [run, log, left]);

  const start = async (mins) => {
    const r = { start: Date.now(), mins };
    setNow(r.start); setRun(r);
    try { await window.storage.set(FOCUS_RUN, JSON.stringify(r), false); } catch (e) {}
  };

  const today = log?.[App_dayKey()] || 0;
  const btn = { background: "#9D74F5", color: "#000", border: 0, borderRadius: 10, padding: "10px 18px", fontWeight: 700, cursor: "pointer" };
  return (
    <section style={{ maxWidth: 980, margin: "0 auto 24px", background: "#19191c", border: "1px solid #34343a", borderRadius: 16, padding: 18, textAlign: "center" }}>
      <div style={{ fontWeight: 800, fontSize: 18 }}>تايمر المذاكرة</div>
      <div style={{ fontSize: 48, fontWeight: 900, color: "#FF9130", direction: "ltr", fontVariantNumeric: "tabular-nums" }}>
        {run ? `${String(Math.floor(left / 60000)).padStart(2, "0")}:${String(Math.floor(left / 1000) % 60).padStart(2, "0")}` : `${today} / 180`}
      </div>
      <div style={{ color: "#a2a2ab", fontSize: 13, marginBottom: 12 }}>
        {run ? "سيب الموبايل وركّز" : today >= 180 ? "كمّلت الـ3 ساعات. هتتعلّم في عاداتك." : "دقايق النهارده. عند 180 عادة المذاكرة بتتعلّم لوحدها."}
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
        {run ? <button style={btn} onClick={finish}>إيقاف وحفظ</button>
          : [25, 50].map((m) => <button key={m} style={btn} disabled={!log} onClick={() => start(m)}>ابدأ {m} دقيقة</button>)}
      </div>
      {warn && <div role="alert" style={{ color: "#ff6464", marginTop: 10 }}>{warn}</div>}
    </section>
  );
}

const App_KEYS = ["profile", "settings", "plan", "checkins", "study-advisor-data-v1", "captain-roadmap-index", "captain-roadmap-theme", "levelitup-v1", FOCUS_KEY];

async function App_backup() {
  const out = {};
  const grab = async (k) => {
    try { const r = await window.storage.get(k, false); if (r) out[k] = r.value; }
    catch (e) { if (e?.code === "read_failed") throw e; }
  };
  for (const k of App_KEYS) await grab(k);
  for (const r of JSON.parse(out["captain-roadmap-index"] || "[]")) await grab(`captain-roadmap:${r.id}`);
  return { app: "level-it-up-camp", data: out };
}

async function App_restore(file) {
  if (file?.app !== "level-it-up-camp" || !file.data) throw new Error("bad file");
  const current = (await App_backup()).data;
  for (const [k, raw] of Object.entries(file.data)) {
    let value = raw;
    const a = current[k] ? JSON.parse(current[k]) : null;
    if (a) {
      // الدمج: تقدمك الحالي عمره ما يتمسح
      if (k === "checkins") value = JSON.stringify({ ...JSON.parse(raw), ...a });
      else if (k === FOCUS_KEY) {
        const m = JSON.parse(raw);
        Object.entries(a).forEach(([d, n]) => { m[d] = Math.max(n, m[d] || 0); });
        value = JSON.stringify(m);
      } else if (k === "levelitup-v1") {
        const b = JSON.parse(raw), checks = { ...b.checks };
        Object.keys(a.checks).forEach((id) => { checks[id] = { ...checks[id], ...a.checks[id] }; });
        value = JSON.stringify({ ...a, start: b.start < a.start ? b.start : a.start, checks });
      } else if (k === "captain-roadmap-index") {
        value = JSON.stringify([...a, ...JSON.parse(raw).filter((r) => !a.some((x) => x.id === r.id))]);
      } else continue; // الموجود على الجهاز يفضل زي ما هو
    }
    await window.storage.set(k, value, false);
  }
}

function HubHome({ onSelect }) {
  const [sum, setSum] = useState({ habits: 0, focus: 0, camp: 0 });
  const [msg, setMsg] = useState("");
  const load = async () => {
    const [lv, focus, camp] = await Promise.all([App_read("levelitup-v1"), App_read(FOCUS_KEY), App_read("checkins")]);
    const day = App_dayKey();
    const ticked = new Set(Level_HABITS.filter((h) => lv?.checks?.[h.id]?.[day]).map((h) => h.id));
    if ((focus?.[day] || 0) >= 180) ticked.add("study");
    if (camp?.[day]?.allDone) ticked.add("cali");
    setSum({ habits: ticked.size, focus: focus?.[day] || 0, camp: Object.values(camp || {}).filter((r) => r.allDone).length });
  };
  useEffect(() => { load(); }, []);

  const download = async () => {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await App_backup())], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = `level-it-up-camp ${App_dayKey()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg("النسخة اتحفظت في التنزيلات.");
    } catch (e) { setMsg("مقدرتش أقرا البيانات. جرّب تاني."); }
  };
  const upload = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { await App_restore(JSON.parse(await f.text())); await load(); setMsg("النسخة اترجعت."); }
    catch (err) { setMsg("الملف ده مقدرتش أرجّعه. اختار ملف النسخة الاحتياطية."); }
  };

  const tool = { background: "#19191c", color: "#fff", border: "1px solid #34343a", borderRadius: 10, padding: "10px 14px", cursor: "pointer", fontSize: 14 };
  return (
    <div dir="rtl" style={{ minHeight: "100vh", background: "#000", color: "#fff", fontFamily: "'Tajawal', sans-serif", padding: "36px 18px 50px" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@700;900&family=Tajawal:wght@400;500;700&display=swap');`}</style>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <h1 dir="ltr" style={{ fontFamily: "'Cairo', sans-serif", fontWeight: 900, fontSize: 34, margin: "0 0 16px", textAlign: "right" }}>Level It Up Camp</h1>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: 20 }}>
          {[[`${sum.habits}/${Level_HABITS.length}`, "عادات النهارده"], [sum.focus, "دقيقة مذاكرة"], [sum.camp, "تمرين كامل"]].map(([v, l]) => (
            <div key={l} style={{ background: "#19191c", borderRadius: 14, padding: "14px 6px", textAlign: "center" }}>
              <div style={{ fontSize: 28, fontWeight: 900, color: "#FF9130" }}>{v}</div>
              <div style={{ fontSize: 12, color: "#a2a2ab" }}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gap: 12 }}>
          {HUB_SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button key={s.id} onClick={() => onSelect(s.id)} style={{ display: "flex", gap: 14, textAlign: "right", background: "#19191c", color: "#fff", border: "1px solid #34343a", borderRight: `4px solid ${s.accent}`, borderRadius: 14, padding: 18, cursor: "pointer" }}>
                <Icon size={24} color={s.accent} style={{ flexShrink: 0 }} />
                <span>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 17 }}>{s.title}</span>
                  <span style={{ display: "block", fontSize: 13.5, color: "#a2a2ab", lineHeight: 1.7 }}>{s.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 24, flexWrap: "wrap" }}>
          <button style={tool} onClick={download}>نسخة احتياطية لكل حاجة</button>
          <label style={tool}>استرجاع نسخة<input type="file" accept=".json,application/json" onChange={upload} style={{ display: "none" }} /></label>
        </div>
        {msg && <p role="status">{msg}</p>}
      </div>
    </div>
  );
}

export default function CaptainHub() {
  const [section, setSection] = useState("hub");

  if (section === "hub") return <HubHome onSelect={setSection} />;

  return (
    <div style={{ position: "relative", paddingTop: 56, background: "#000", minHeight: "100vh" }}>
      <button
        onClick={() => setSection("hub")}
        aria-label="الرجوع للرئيسية"
        title="الرجوع للرئيسية"
        style={{
          position: "absolute", top: 8, right: 12, zIndex: 50,
          width: 40, height: 40, borderRadius: "50%",
          background: "rgba(10,12,18,0.85)", border: "1px solid rgba(255,255,255,0.2)",
          color: "#EDEAE0", display: "flex", alignItems: "center", justifyContent: "center",
          cursor: "pointer", backdropFilter: "blur(6px)",
        }}
      >
        <Home size={18} />
      </button>
      {section === "level" && <LevelApp />}
      {section === "study" && <StudyApp />}
      {section === "roadmap" && <RoadmapApp />}
      {section === "camp" && <CampApp />}
    </div>
  );
}
