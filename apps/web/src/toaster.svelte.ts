/** One confirmation at a time: a green pill at the bottom of the screen, gone after 2.6 s. */
class Toast {
  text = $state('');
  icon = $state('check');
  /** a new number replays the animation */
  key = $state(0);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(text: string, icon = 'check') {
    this.text = text;
    this.icon = icon;
    this.key = Date.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.key = 0), 2700);
  }
}

export const toast = new Toast();
