(function () {
  'use strict';

  const STORAGE_KEY = 'tamrini_plus_v1';
  const DEFAULT_COACH_CODE = 'COACH2026';

  const MOTIVATIONAL_MESSAGES = [
    'كل عدة اليوم تقربك من هدفك، ابدأ ولو بـ 15 دقيقة! 💪',
    'الاستمرارية تصنع الفرق.. هل تمرنت اليوم؟ 🔥',
    'جسمك يستحق الاهتمام، لا تؤجل تمرين اليوم! ⚡',
    'أبطال القمة لا يتوقفون، حان وقت التمرين! 🏆',
  ];

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      onboarded: false,
      name: '',
      role: 'trainee', // 'trainee' | 'coach'
      goal: 'بناء العضلات',
      theme: 'light',
      workoutTime: '18:00',
      proteinEnabled: true,
      proteinMorning: '09:00',
      proteinAfternoon: '16:00',
      coachCode: DEFAULT_COACH_CODE,
      deepseekApiKey: '',
      notifications: [],
      completedDays: {}, // { 'YYYY-MM-DD': true }
      aiHistory: [],
      lastNotified: {}, // { 'workout_YYYY-MM-DD': true, 'prot_am_YYYY-MM-DD': true, 'prot_pm_YYYY-MM-DD': true }
    };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function todayStr() {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
  }

  function applyRoleUI() {
    const isCoach = state.role === 'coach';
    const navLib = document.getElementById('nav-library');
    if (navLib) navLib.hidden = !isCoach;

    const subtitle = document.getElementById('header-subtitle');
    if (subtitle && state.name) {
      subtitle.textContent = isCoach ? `المدرب: ${state.name}` : `المتدرب: ${state.name}`;
    }

    // Hide add-exercise / add-group buttons for trainees
    let styleEl = document.getElementById('role-guard-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'role-guard-style';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = isCoach
      ? ''
      : `#view-schedule .empty-actions, #view-schedule [data-act="add"], #view-schedule #btn-add-ex { display: none !important; }`;
  }

  function addNotification(title, body) {
    state.notifications.unshift({
      id: Date.now() + Math.random().toString(36).slice(2, 6),
      title,
      body,
      time: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' }),
      read: false,
    });
    if (state.notifications.length > 50) state.notifications.length = 50;
    saveState();
    updateNotifBadge();

    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch (e) {}
    }
  }

  function updateNotifBadge() {
    const badge = document.getElementById('notif-badge');
    if (!badge) return;
    const unread = state.notifications.filter((n) => !n.read).length;
    badge.textContent = unread > 9 ? '9+' : String(unread);
    badge.hidden = unread === 0;
  }

  function openNotificationsModal() {
    state.notifications.forEach((n) => (n.read = true));
    saveState();
    updateNotifBadge();

    const root = document.getElementById('modal-root');
    if (!root) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-sheet">
        <div class="sheet-handle"></div>
        <div class="sheet-header">
          <h2>الإشعارات</h2>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="plus-btn-secondary" id="notif-clear-all">مسح الإشعارات</button>
            <button type="button" class="icon-btn" id="notif-close" aria-label="إغلاق">✕</button>
          </div>
        </div>
        <div class="sheet-body" style="max-height:65vh;overflow-y:auto;">
          ${
            state.notifications.length === 0
              ? '<p style="text-align:center;color:var(--ink-muted);padding:24px 0;">لا توجد إشعارات حالياً</p>'
              : state.notifications
                  .map(
                    (n) => `
                <div class="plus-card" style="margin-bottom:10px;padding:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                    <strong>${n.title}</strong>
                    <span style="font-size:11px;color:var(--ink-muted);">${n.time}</span>
                  </div>
                  <p style="margin:0;font-size:13px;color:var(--ink-secondary);">${n.body}</p>
                </div>
              `
                  )
                  .join('')
          }
        </div>
      </div>
    `;
    root.appendChild(backdrop);
    backdrop.querySelector('#notif-close').onclick = () => backdrop.remove();
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.remove();
    });
    backdrop.querySelector('#notif-clear-all').onclick = () => {
      state.notifications = [];
      saveState();
      updateNotifBadge();
      backdrop.remove();
    };
  }

  // Scheduled reminders check
  function checkReminders() {
    if (!state.onboarded) return;
    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    const day = todayStr();

    if (state.workoutTime && hhmm === state.workoutTime && !state.lastNotified['workout_' + day]) {
      state.lastNotified['workout_' + day] = true;
      const msg = MOTIVATIONAL_MESSAGES[Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length)];
      addNotification('هل تمرنت اليوم؟ 💪', msg);
    }

    if (state.proteinEnabled) {
      if (state.proteinMorning && hhmm === state.proteinMorning && !state.lastNotified['prot_am_' + day]) {
        state.lastNotified['prot_am_' + day] = true;
        addNotification('تذكير البروتين صباحاً 🥤', `مرحباً ${state.name || 'بطل'}، حان وقت جرعة البروتين الصباحية!`);
      }
      if (state.proteinAfternoon && hhmm === state.proteinAfternoon && !state.lastNotified['prot_pm_' + day]) {
        state.lastNotified['prot_pm_' + day] = true;
        addNotification('تذكير البروتين عصراً 🥤', `مرحباً ${state.name || 'بطل'}، لا تنسَ جرعة البروتين المسائية!`);
      }
    }
  }

  // Onboarding
  function renderOnboarding() {
    const overlay = document.getElementById('onboarding-overlay');
    if (!overlay) return;
    if (state.onboarded) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    overlay.innerHTML = `
      <div class="onboarding-box">
        <h2 style="margin:0 0 6px;font-size:22px;">مرحباً بك في تمريني 3D 💪</h2>
        <p style="margin:0 0 18px;font-size:13.5px;color:var(--ink-muted);">سجل بياناتك للبدء وتخصيص جدولك وتنبيهاتك</p>
        <div class="field" style="margin-bottom:12px;">
          <label>الاسم الكامل</label>
          <input id="ob-name" class="plus-input" type="text" placeholder="مثال: أحمد علي" value="${state.name || ''}" />
        </div>
        <div class="field" style="margin-bottom:12px;">
          <label>نوع الحساب</label>
          <select id="ob-role" class="plus-input">
            <option value="trainee" ${state.role === 'trainee' ? 'selected' : ''}>متدرب</option>
            <option value="coach" ${state.role === 'coach' ? 'selected' : ''}>مدرب (أدمن)</option>
          </select>
        </div>
        <div class="field" id="ob-coach-wrap" style="margin-bottom:12px;display:${state.role === 'coach' ? 'flex' : 'none'};">
          <label>رمز المدرب (الافتراضي: COACH2026)</label>
          <input id="ob-coach-code" class="plus-input" type="password" placeholder="أدخل رمز المدرب" />
        </div>
        <div class="field" style="margin-bottom:12px;">
          <label>الهدف</label>
          <select id="ob-goal" class="plus-input">
            <option value="بناء العضلات">بناء العضلات</option>
            <option value="حرق الدهون والتنشيف">حرق الدهون والتنشيف</option>
            <option value="اللياقة والقوة العامة">اللياقة والقوة العامة</option>
          </select>
        </div>
        <div class="fields-grid-2" style="margin-bottom:16px;">
          <div class="field">
            <label>وقت التمرين اليومي</label>
            <input id="ob-workout-time" class="plus-input" type="time" value="${state.workoutTime}" />
          </div>
          <div class="field">
            <label>تذكير البروتين صباحاً</label>
            <input id="ob-prot-am" class="plus-input" type="time" value="${state.proteinMorning}" />
          </div>
        </div>
        <button id="ob-start" type="button" class="plus-btn" style="width:100%;padding:13px;">ابدأ الآن</button>
      </div>
    `;

    const roleSel = overlay.querySelector('#ob-role');
    const coachWrap = overlay.querySelector('#ob-coach-wrap');
    roleSel.onchange = () => {
      coachWrap.style.display = roleSel.value === 'coach' ? 'flex' : 'none';
    };

    overlay.querySelector('#ob-start').onclick = () => {
      const name = overlay.querySelector('#ob-name').value.trim();
      if (!name) {
        alert('يرجى كتابة الاسم أولاً');
        return;
      }
      const role = roleSel.value;
      if (role === 'coach') {
        const code = overlay.querySelector('#ob-coach-code').value.trim();
        if (code !== state.coachCode) {
          alert('رمز المدرب غير صحيح');
          return;
        }
      }
      state.name = name;
      state.role = role;
      state.goal = overlay.querySelector('#ob-goal').value;
      state.workoutTime = overlay.querySelector('#ob-workout-time').value || '18:00';
      state.proteinMorning = overlay.querySelector('#ob-prot-am').value || '09:00';
      state.onboarded = true;
      saveState();
      overlay.hidden = true;
      applyRoleUI();
      renderSettingsView();
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    };
  }

  // Inject "Mark Today Complete" button in Schedule view
  function enhanceScheduleView() {
    const view = document.getElementById('view-schedule');
    if (!view || document.getElementById('btn-complete-today')) return;
    const day = todayStr();
    const done = !!state.completedDays[day];
    const bar = document.createElement('div');
    bar.className = 'plus-card';
    bar.style.marginTop = '8px';
    bar.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <strong style="font-size:14px;">تدريب اليوم (${day})</strong>
          <div style="font-size:12px;color:var(--ink-muted);">${done ? 'تم تسجيل تدريب اليوم كمكتمل ✓' : 'حدد التدريب كمكتمل بعد الانتهاء'}</div>
        </div>
        <button id="btn-complete-today" type="button" class="${done ? 'plus-btn-secondary' : 'plus-btn'}">
          ${done ? 'مكتمل لليوم ✓' : 'تحديد كمكتمل لليوم'}
        </button>
      </div>
    `;
    view.prepend(bar);
    bar.querySelector('#btn-complete-today').onclick = () => {
      state.completedDays[day] = !state.completedDays[day];
      saveState();
      bar.remove();
      enhanceScheduleView();
    };
  }

  // Translate exercise names in DOM
  function translateExerciseNamesInDOM() {
    if (!window.getExerciseArName) return;
    document.querySelectorAll('.ex-name, .lib-item-name, .history-ex-name').forEach((el) => {
      if (el.dataset.arDone) return;
      const enText = el.textContent.trim();
      if (!enText) return;
      const slug = enText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const ar = window.getExerciseArName(slug, enText);
      if (ar && ar !== enText) {
        el.innerHTML = `${ar} <span class="ar-ex-badge">(${enText})</span>`;
      }
      el.dataset.arDone = '1';
    });
  }

  // DeepSeek AI View
  function renderAIView() {
    const view = document.getElementById('view-ai');
    if (!view) return;
    view.innerHTML = `
      <div class="plus-card" style="margin-bottom:10px;">
        <h3 style="margin:0 0 4px;">مساعد AI المتدرب (DeepSeek) 🤖</h3>
        <p style="margin:0;font-size:12.5px;color:var(--ink-muted);">اسألني عن التمارين، الأداء الصحيح، التغذية، أو البروتين</p>
      </div>
      <div class="ai-chat-wrap">
        <div id="ai-messages" class="ai-messages">
          ${
            state.aiHistory.length === 0
              ? `<div class="ai-msg bot">أهلاً ${state.name || 'بطل'}! أنا مساعدك الذكي. كيف أساعدك في تمرينك اليوم؟</div>`
              : state.aiHistory
                  .map((m) => `<div class="ai-msg ${m.role === 'user' ? 'user' : 'bot'}">${m.content}</div>`)
                  .join('')
          }
        </div>
        <div class="ai-input-bar">
          <input id="ai-input" class="plus-input" type="text" placeholder="اكتب سؤالك هنا..." />
          <button id="ai-send" type="button" class="plus-btn">إرسال</button>
        </div>
      </div>
    `;

    const msgBox = view.querySelector('#ai-messages');
    msgBox.scrollTop = msgBox.scrollHeight;

    async function sendAI() {
      const input = view.querySelector('#ai-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      state.aiHistory.push({ role: 'user', content: text });
      saveState();
      renderAIView();

      if (!state.deepseekApiKey) {
        state.aiHistory.push({
          role: 'assistant',
          content: 'لم يقم المدرب (الأدمن) بربط مفتاح DeepSeek API بعد من صفحة الإعدادات.',
        });
        saveState();
        renderAIView();
        return;
      }

      try {
        const res = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${state.deepseekApiKey}`,
          },
          body: JSON.stringify({
            model: 'deepseek-chat',
            messages: [
              {
                role: 'system',
                content: `أنت مدرب لياقة بدنية ذكي تتحدث العربية. اسم المتدرب: ${state.name}، هدفه: ${state.goal}. أجب باختصار ووضوح.`,
              },
              ...state.aiHistory.slice(-10),
            ],
          }),
        });
        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content || 'حدث خطأ في الاتصال بـ DeepSeek.';
        state.aiHistory.push({ role: 'assistant', content: reply });
      } catch (err) {
        state.aiHistory.push({ role: 'assistant', content: 'تعذر الاتصال بخدمة DeepSeek حالياً.' });
      }
      saveState();
      renderAIView();
    }

    view.querySelector('#ai-send').onclick = sendAI;
    view.querySelector('#ai-input').onkeydown = (e) => {
      if (e.key === 'Enter') sendAI();
    };
  }

  // Settings & Coach Admin View
  function renderSettingsView() {
    const view = document.getElementById('view-settings');
    if (!view) return;
    const isCoach = state.role === 'coach';

    view.innerHTML = `
      <div class="plus-card">
        <h3>الملف الشخصي والمظهر</h3>
        <div class="plus-row">
          <span>الاسم: <strong>${state.name || '-'}</strong></span>
          <span>الحساب: <strong>${isCoach ? 'مدرب (أدمن)' : 'متدرب'}</strong></span>
        </div>
        <div class="plus-row">
          <span>الوضع الداكن</span>
          <button id="set-toggle-theme" type="button" class="plus-btn-secondary">
            ${state.theme === 'dark' ? 'تفعيل الوضع الفاتح ☀️' : 'تفعيل الوضع الداكن 🌙'}
          </button>
        </div>
      </div>

      <div class="plus-card">
        <h3>تنبيهات التمرين والبروتين 🔔</h3>
        <div class="field" style="margin-bottom:10px;">
          <label>وقت التمرين اليومي ("هل تمرنت اليوم؟")</label>
          <input id="set-workout-time" class="plus-input" type="time" value="${state.workoutTime}" />
        </div>
        <div class="fields-grid-2" style="margin-bottom:10px;">
          <div class="field">
            <label>البروتين صباحاً</label>
            <input id="set-prot-am" class="plus-input" type="time" value="${state.proteinMorning}" />
          </div>
          <div class="field">
            <label>البروتين عصراً</label>
            <input id="set-prot-pm" class="plus-input" type="time" value="${state.proteinAfternoon}" />
          </div>
        </div>
        <button id="set-save-times" type="button" class="plus-btn" style="width:100%;">حفظ أوقات التنبيهات</button>
      </div>

      ${
        isCoach
          ? `
        <div class="plus-card" style="border-color:#E04334;">
          <h3>لوحة المدرب (الأدمن) 🛡️</h3>
          <div class="field" style="margin-bottom:10px;">
            <label>مفتاح DeepSeek AI (لربط المساعد الذكي)</label>
            <input id="coach-ds-key" class="plus-input" type="password" placeholder="sk-..." value="${state.deepseekApiKey || ''}" />
          </div>
          <button id="coach-save-ds" type="button" class="plus-btn" style="width:100%;margin-bottom:12px;">حفظ مفتاح DeepSeek</button>

          <div class="field" style="margin-bottom:8px;">
            <label>إرسال إشعار للمتدرب</label>
            <input id="coach-notif-text" class="plus-input" type="text" placeholder="اكتب رسالة الإشعار..." />
          </div>
          <button id="coach-send-notif" type="button" class="plus-btn-secondary" style="width:100%;">إرسال إشعار الآن 📢</button>
        </div>
      `
          : `
        <div class="plus-card">
          <h3>تبديل إلى حساب المدرب</h3>
          <div style="display:flex;gap:8px;">
            <input id="switch-coach-code" class="plus-input" type="password" placeholder="أدخل رمز المدرب" />
            <button id="btn-switch-coach" type="button" class="plus-btn-secondary">دخول</button>
          </div>
        </div>
      `
      }
    `;

    view.querySelector('#set-toggle-theme').onclick = () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      renderSettingsView();
    };

    view.querySelector('#set-save-times').onclick = () => {
      state.workoutTime = view.querySelector('#set-workout-time').value || '18:00';
      state.proteinMorning = view.querySelector('#set-prot-am').value || '09:00';
      state.proteinAfternoon = view.querySelector('#set-prot-pm').value || '16:00';
      saveState();
      addNotification('تم تحديث التنبيهات ✓', 'سيتم تذكيرك في الأوقات المحددة.');
    };

    if (isCoach) {
      view.querySelector('#coach-save-ds').onclick = () => {
        state.deepseekApiKey = view.querySelector('#coach-ds-key').value.trim();
        saveState();
        alert('تم حفظ مفتاح DeepSeek AI بنجاح ✓');
      };
      view.querySelector('#coach-send-notif').onclick = () => {
        const txt = view.querySelector('#coach-notif-text').value.trim();
        if (!txt) return;
        addNotification('رسالة من المدرب 📢', txt);
        view.querySelector('#coach-notif-text').value = '';
      };
    } else {
      view.querySelector('#btn-switch-coach').onclick = () => {
        const code = view.querySelector('#switch-coach-code').value.trim();
        if (code === state.coachCode) {
          state.role = 'coach';
          saveState();
          applyRoleUI();
          renderSettingsView();
        } else {
          alert('رمز المدرب غير صحيح');
        }
      };
    }
  }

  // Tab switching for new views (ai, settings)
  function setupNavigation() {
    const sections = {
      schedule: document.getElementById('view-schedule'),
      library: document.getElementById('view-library'),
      ai: document.getElementById('view-ai'),
      history: document.getElementById('view-history'),
      settings: document.getElementById('view-settings'),
    };

    document.querySelectorAll('.bottom-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.bottom-nav .nav-item').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        Object.keys(sections).forEach((k) => {
          if (sections[k]) sections[k].hidden = k !== tab;
        });
        if (tab === 'ai') renderAIView();
        if (tab === 'settings') renderSettingsView();
      });
    });

    const headerSettings = document.getElementById('btn-settings');
    if (headerSettings) {
      headerSettings.onclick = (e) => {
        e.stopImmediatePropagation();
        document.querySelector('.bottom-nav .nav-item[data-tab="settings"]')?.click();
      };
    }

    const notifBtn = document.getElementById('btn-notifications');
    if (notifBtn) {
      notifBtn.onclick = openNotificationsModal;
    }
  }

  function init() {
    applyTheme();
    applyRoleUI();
    updateNotifBadge();
    renderOnboarding();
    setupNavigation();
    enhanceScheduleView();
    translateExerciseNamesInDOM();

    const observer = new MutationObserver(() => {
      translateExerciseNamesInDOM();
      enhanceScheduleView();
    });
    const main = document.getElementById('main-content');
    if (main) observer.observe(main, { childList: true, subtree: true });

    setInterval(checkReminders, 30000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
