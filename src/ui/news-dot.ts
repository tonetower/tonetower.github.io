import { required } from './dom.ts';

/** A red dot on the corner of a button: there is something behind it that the player has not seen */
export const newsDot =
  '<span class="news-dot" hidden><span class="sr-only">, something new</span></span>';
export const showNews = (button: HTMLElement, news: boolean) => {
  required(button, '.news-dot').hidden = !news;
};
