// HTML-интерфейс поверх игры: титульный экран, HUD, подсказка, диалог с портретом,
// комментарии Рассказчицы, воспоминания, пауза, ввод секретного кода, сенсорное управление.
const $ = (id) => document.getElementById(id);
const NARRATOR_IMG = `url("${new URL('assets/characters/narrator_portrait.png', document.baseURI).href}")`;

export default class Overlay {
  constructor(audio) {
    this.audio = audio;
    this.started = false;
    this.paused = false;
    this.modal = null; // 'memory' | 'code' | 'invitation' — игра ждёт
    this.portraits = {};
    this.stick = { x: 0, y: 0 };
    this.touch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.startHandlers = [];
    this.actionHandlers = new Set();
    this.notifyQueue = [];
    document.body.classList.toggle('touch', this.touch);

    this.initStart();
    this.initPause();
    this.initTouch();
    this.initCode();
    this.initPortraitAnim();

    // тап по окну диалога/воспоминанию = «дальше»
    $('dialog').addEventListener('pointerdown', () => this.fireAction());
    $('memory').addEventListener('pointerdown', () => this.fireAction());
    $('hud-items').addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  // ───── титульный экран ─────
  initStart() {
    $('new-btn').addEventListener('click', () => this.start('new'));
    $('continue-btn').addEventListener('click', () => this.start('continue'));
    document.addEventListener('keydown', (e) => {
      if (!this.started && !$('start-buttons').classList.contains('hidden') && e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        e.preventDefault();
        this.start($('continue-btn').classList.contains('hidden') ? 'new' : 'continue');
      }
    });
  }

  setLoading(p) {
    $('loading').textContent = `Загрузка… ${Math.round(p * 100)}%`;
  }

  ready(hasSave) {
    $('loading').classList.add('hidden');
    $('start-buttons').classList.remove('hidden');
    $('continue-btn').classList.toggle('hidden', !hasSave);
    $('new-btn').classList.toggle('ghost', hasSave);
    (hasSave ? $('continue-btn') : $('new-btn')).focus({ preventScroll: true });
  }

  onStart(fn) {
    this.startHandlers.push(fn);
  }

  start(mode) {
    if (this.started) return;
    this.started = true;
    document.activeElement?.blur();
    $('start-screen').classList.add('leaving');
    setTimeout(() => $('start-screen').classList.add('hidden'), 350);
    if (this.touch) {
      $('touch').classList.remove('hidden');
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
    const handlers = this.startHandlers;
    this.startHandlers = [];
    handlers.forEach((fn) => fn(mode));
  }

  // ───── HUD ─────
  showHud(v) {
    $('hud').classList.toggle('hidden', !v);
  }

  updateHud({ location, objectives, items }) {
    $('hud-location').textContent = location;
    const ol = $('hud-objectives');
    ol.replaceChildren(
      ...objectives.slice(0, 3).map((o) => {
        const li = document.createElement('li');
        li.innerHTML = '<b></b><span></span>';
        li.firstChild.textContent = o.title;
        li.lastChild.textContent = o.text;
        return li;
      }),
    );
    const ul = $('hud-items');
    ul.replaceChildren(
      ...items.map((it) => {
        const li = document.createElement('li');
        li.title = it.name;
        const img = document.createElement('img');
        img.src = it.src;
        img.alt = it.name;
        li.append(img);
        return li;
      }),
    );
  }

  setTimer(text, urgent = false) {
    const t = $('timer');
    t.classList.toggle('hidden', !text);
    t.classList.toggle('urgent', urgent);
    if (text) t.textContent = text;
  }

  // всплывающее сообщение сверху: «Новое задание», «Получено»…
  notify(title, text = '', icon = null) {
    this.notifyQueue.push({ title, text, icon });
    if (!this.notifyBusy) this.nextNotify();
  }

  nextNotify() {
    const n = this.notifyQueue.shift();
    const el = $('notify');
    if (!n) {
      this.notifyBusy = false;
      el.classList.add('hidden');
      return;
    }
    this.notifyBusy = true;
    $('notify-title').textContent = n.title;
    $('notify-text').textContent = n.text;
    $('notify-icon').style.backgroundImage = n.icon ? `url("${n.icon}")` : '';
    $('notify-icon').classList.toggle('hidden', !n.icon);
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    setTimeout(() => this.nextNotify(), 2600);
  }

  showHint(label) {
    $('hint').classList.toggle('hidden', !label);
    if (label) $('hint-text').textContent = label;
  }

  // ───── портреты ─────
  initPortraitAnim() {
    this.talking = false;
    this.mouth = false;
    setInterval(() => {
      this.mouth = this.talking && !this.mouth;
      this.renderNarratorFrame();
    }, 150);
    const blink = () => {
      this.blinking = true;
      this.renderNarratorFrame();
      setTimeout(() => {
        this.blinking = false;
        this.renderNarratorFrame();
      }, 140);
      setTimeout(blink, 2500 + Math.random() * 2500);
    };
    setTimeout(blink, 2000);
  }

  // кадры листа: 0 — обычный, 1 — говорит, 2 — моргает
  renderNarratorFrame() {
    const f = this.blinking ? 2 : this.mouth ? 1 : 0;
    document.querySelectorAll('.narrator-portrait').forEach((el) => {
      el.style.backgroundImage = NARRATOR_IMG;
      el.style.backgroundPosition = `${f * 50}% 0`;
    });
  }

  setTalking(v) {
    this.talking = v;
    if (!v) this.mouth = false;
    this.renderNarratorFrame();
  }

  // ───── диалог ─────
  openDialog() {
    this.setText('', '');
    this.setArrow(false);
    $('dialog').classList.remove('hidden');
    this.hideToast();
  }

  setSpeaker(sp, id) {
    const name = $('dialog-name');
    name.textContent = sp?.name || '';
    name.classList.toggle('hidden', !sp?.name);
    const p = $('dialog-portrait');
    p.className = 'dialog-portrait';
    p.style.backgroundImage = '';
    if (sp?.portrait) p.classList.add('narrator-portrait');
    else if (this.portraits[id]) p.style.backgroundImage = `url("${this.portraits[id]}")`;
    else p.classList.add('hidden');
    $('dialog').classList.toggle('narration', !sp);
    $('dialog').dataset.speaker = id || '';
    this.renderNarratorFrame();
  }

  // visible — «напечатанная» часть, rest — остаток (невидимый, держит разбивку по строкам)
  setText(visible, rest) {
    $('dialog-typed').textContent = visible;
    $('dialog-rest').textContent = rest;
  }

  setArrow(v) {
    $('dialog-arrow').classList.toggle('hidden', !v);
  }

  closeDialog() {
    $('dialog').classList.add('hidden');
    this.setTalking(false);
  }

  // ───── комментарий Рассказчицы ─────
  toast(text) {
    if (!$('dialog').classList.contains('hidden')) return;
    const el = $('toast');
    $('toast-text').textContent = text;
    el.classList.remove('hidden');
    this.setTalking(true);
    clearTimeout(this.toastTimer);
    clearTimeout(this.toastTalk);
    this.toastTalk = setTimeout(() => this.setTalking(false), Math.min(2500, 60 * text.length));
    this.toastTimer = setTimeout(() => this.hideToast(), 3200 + 45 * text.length);
  }

  hideToast() {
    $('toast').classList.add('hidden');
    clearTimeout(this.toastTimer);
  }

  // ───── воспоминание ─────
  showMemory(item, src, onClose) {
    $('memory-icon').src = src;
    $('memory-name').textContent = item.name;
    $('memory-text').textContent = item.memory;
    $('memory').classList.remove('hidden');
    this.modal = 'memory';
    this.modalClose = onClose;
    this.audio?.quest();
  }

  closeModal() {
    if (this.modal === 'memory') {
      $('memory').classList.add('hidden');
      this.modal = null;
      const cb = this.modalClose;
      this.modalClose = null;
      cb?.();
    }
  }

  // ───── пауза ─────
  initPause() {
    $('pause-btn').addEventListener('click', () => this.togglePause());
    $('resume-btn').addEventListener('click', () => this.togglePause(false));
    $('sound-btn').addEventListener('click', () => {
      this.audio.setMuted(!this.audio.muted);
      this.renderSound();
    });
    $('reset-btn').addEventListener('click', () => {
      const b = $('reset-btn');
      if (!b.dataset.confirm) {
        b.dataset.confirm = '1';
        b.textContent = 'Точно? Весь прогресс сотрётся';
        return;
      }
      this.onReset?.();
    });
    this.renderSound();
  }

  renderSound() {
    $('sound-btn').textContent = `Звук: ${this.audio?.muted ? 'выкл' : 'вкл'}`;
  }

  togglePause(v = !this.paused) {
    if (!this.started || this.modal) return;
    this.paused = v;
    $('pause').classList.toggle('hidden', !v);
    const b = $('reset-btn');
    delete b.dataset.confirm;
    b.textContent = 'Начать заново';
    if (v) $('resume-btn').focus({ preventScroll: true });
    else document.activeElement?.blur();
  }

  // ───── секретный код ─────
  initCode() {
    $('code-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = $('code-input');
      if (!input.value.trim() || !this.codeOpts) return;
      $('code-submit').disabled = true;
      const ok = await this.codeOpts.submit(input.value);
      $('code-submit').disabled = false;
      if (!ok) {
        $('code-error').classList.remove('hidden');
        const panel = $('code-form');
        panel.classList.remove('shake');
        void panel.offsetWidth;
        panel.classList.add('shake');
        input.select();
      }
    });
    $('code-later').addEventListener('click', () => this.closeCode());
    $('code-input').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeCode();
    });
    $('invitation-close').addEventListener('click', () => {
      $('invitation').classList.add('hidden');
      this.modal = null;
      this.codeOpts?.onClose?.();
      this.codeOpts = null;
    });
  }

  openCode(opts) {
    this.codeOpts = opts;
    this.modal = 'code';
    this.showHint(null);
    $('code-error').classList.add('hidden');
    $('code-note').textContent = opts.configured
      ? 'Введи код, чтобы открыть подарок.'
      : 'Приглашение ещё не зашифровано (нет src/content/invitation.enc.json — см. README).';
    $('code-input').value = '';
    $('code').classList.remove('hidden');
    setTimeout(() => $('code-input').focus({ preventScroll: true }), 50);
  }

  closeCode() {
    $('code').classList.add('hidden');
    this.modal = null;
    document.activeElement?.blur();
    this.codeOpts?.onClose?.();
    this.codeOpts = null;
  }

  showInvitation(text) {
    $('code').classList.add('hidden');
    $('invitation-text').textContent = text;
    $('invitation').classList.remove('hidden');
    this.modal = 'invitation';
    setTimeout(() => $('invitation-close').focus({ preventScroll: true }), 50);
  }

  // ───── сенсорное управление ─────
  onTouchAction(fn) {
    this.actionHandlers.add(fn);
    return () => this.actionHandlers.delete(fn);
  }

  fireAction() {
    this.actionHandlers.forEach((fn) => fn());
  }

  initTouch() {
    const stick = $('stick');
    const knob = $('stick-knob');
    let id = null;
    const move = (e) => {
      const r = stick.getBoundingClientRect();
      const R = r.width / 2;
      let dx = (e.clientX - (r.left + R)) / R;
      let dy = (e.clientY - (r.top + R)) / R;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      knob.style.transform = `translate(${dx * 60}%, ${dy * 60}%)`;
      const dead = 0.25;
      this.stick = { x: Math.abs(dx) > dead ? Math.sign(dx) * Math.min(1, Math.abs(dx) * 1.3) : 0, y: Math.abs(dy) > dead ? Math.sign(dy) * Math.min(1, Math.abs(dy) * 1.3) : 0 };
    };
    const end = () => {
      id = null;
      knob.style.transform = '';
      this.stick = { x: 0, y: 0 };
    };
    stick.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      stick.setPointerCapture(id);
      move(e);
    });
    stick.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    $('touch-action').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.fireAction();
    });

    const rotate = () => {
      const portrait = this.touch && window.innerHeight > window.innerWidth;
      $('rotate').classList.toggle('hidden', !portrait);
    };
    window.addEventListener('resize', rotate);
    rotate();
  }
}
