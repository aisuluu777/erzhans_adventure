// HTML-интерфейс поверх игры: стартовый экран, подсказка «Нажмите E», окно диалога.
export default class Overlay {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.startScreen = $('start-screen');
    this.startBtn = $('start-btn');
    this.hint = $('hint');
    this.dialog = $('dialog');
    this.nameEl = $('dialog-name');
    this.typedEl = $('dialog-typed');
    this.restEl = $('dialog-rest');
    this.arrow = $('dialog-arrow');
    this.startHandlers = [];
    this.started = false;

    this.startBtn.addEventListener('click', () => this.start());
    // Enter / Пробел тоже запускают игру, пока виден стартовый экран
    document.addEventListener('keydown', (e) => {
      if (!this.started && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        this.start();
      }
    });
    this.startBtn.focus({ preventScroll: true });
  }

  onStart(fn) {
    this.startHandlers.push(fn);
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.startBtn.blur();
    this.startScreen.classList.add('leaving');
    setTimeout(() => this.startScreen.classList.add('hidden'), 350);
    this.startHandlers.forEach((fn) => fn());
  }

  showHint(visible) {
    this.hint.classList.toggle('hidden', !visible);
  }

  openDialog(name) {
    this.nameEl.textContent = name;
    this.setText('', '');
    this.setArrow(false);
    this.dialog.classList.remove('hidden');
  }

  // visible — уже «напечатанная» часть, rest — остаток (невидимый, но держит разбивку по строкам)
  setText(visible, rest) {
    this.typedEl.textContent = visible;
    this.restEl.textContent = rest;
  }

  setArrow(visible) {
    this.arrow.classList.toggle('hidden', !visible);
  }

  closeDialog() {
    this.dialog.classList.add('hidden');
  }
}
