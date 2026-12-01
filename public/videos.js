import { savedVideos, refreshVideos } from './video-feed.js';

const gallery = document.querySelector('.video-gallery');
const library = gallery.querySelector('.video-library');
const list = gallery.querySelector('.video-list');
const controls = gallery.querySelector('.video-controls');
const stage = gallery.querySelector('.video-stage');
const cover = gallery.querySelector('.video-cover');
const coverImage = cover.querySelector('img');
const name = gallery.querySelector('#video-name');
const metadata = gallery.querySelector('.video-meta');
const position = gallery.querySelector('#video-position');
const description = gallery.querySelector('.video-description');
const descriptionText = description.querySelector('p');
const watch = gallery.querySelector('.video-watch');
const dateFormat = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'long', timeZone: 'Europe/Rome' });
let videos = savedVideos;
let selectedId = videos[0]?.id;
let interacted = false;

function videoMetadata(video) {
  const date = new Date(video.date);
  const published = Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
  return [published, video.duration].filter(Boolean).join(' · ');
}

function showPlayer(video) {
  const player = document.createElement('iframe');
  player.title = video.title;
  player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  player.allowFullscreen = true;
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  player.src = 'https://www.youtube-nocookie.com/embed/' + video.id + '?autoplay=1&playsinline=1&rel=0&hl=uk';
  cover.hidden = true;
  stage.querySelector('iframe')?.remove();
  stage.append(player);
  return player;
}

function renderList() {
  const focusedId = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  const fragment = document.createDocumentFragment();
  for (const video of videos) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const image = document.createElement('img');
    const label = document.createElement('span');
    const details = document.createElement('small');
    button.type = 'button';
    button.dataset.id = video.id;
    image.src = 'https://i.ytimg.com/vi/' + video.id + '/mqdefault.jpg';
    image.alt = '';
    image.loading = 'lazy';
    image.width = 160;
    image.height = 90;
    label.textContent = video.title;
    details.textContent = videoMetadata(video);
    label.append(details);
    button.append(image, label);
    item.append(button);
    fragment.append(item);
  }
  list.replaceChildren(fragment);
  if (focusedId) list.querySelector(`[data-id="${focusedId}"]`)?.focus({ preventScroll: true });
  controls.hidden = videos.length < 2;
}

function selectVideo(video) {
  const changed = selectedId !== video.id;
  const wasPlaying = Boolean(stage.querySelector('iframe'));
  selectedId = video.id;
  if (changed) description.open = false;
  name.textContent = video.title;
  metadata.textContent = videoMetadata(video);
  description.hidden = !video.description;
  descriptionText.textContent = video.description || '';
  const watchUrl = 'https://www.youtube.com/watch?v=' + video.id;
  watch.href = watchUrl;
  cover.href = watchUrl;
  cover.setAttribute('aria-label', 'Дивитися відео «' + video.title + '»');
  coverImage.src = video.thumbnail;
  position.textContent = (videos.indexOf(video) + 1) + ' з ' + videos.length;
  list.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const current = list.querySelector(`[data-id="${video.id}"]`);
  current.setAttribute('aria-current', 'true');
  if (changed && interacted) {
    const row = current.getBoundingClientRect();
    const viewport = list.getBoundingClientRect();
    if (row.bottom > viewport.bottom) list.scrollTop += row.bottom - viewport.bottom;
    if (row.top < viewport.top) list.scrollTop += row.top - viewport.top;
    if (wasPlaying) showPlayer(video);
  }
}

cover.addEventListener('click', (event) => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  interacted = true;
  const video = videos.find((item) => item.id === selectedId);
  showPlayer(video).focus({ preventScroll: true });
});

list.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-id]');
  if (!button) return;
  interacted = true;
  selectVideo(videos.find((item) => item.id === button.dataset.id));
});

controls.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  interacted = true;
  const index = videos.findIndex((video) => video.id === selectedId);
  const step = button.id === 'video-next' ? 1 : -1;
  selectVideo(videos[(index + step + videos.length) % videos.length]);
});

if (videos.length) {
  renderList();
  selectVideo(videos[0]);
  library.hidden = false;
}

refreshVideos().then((updated) => {
  if (!updated.length || updated === videos) return;
  const previous = videos.find((video) => video.id === selectedId);
  videos = updated;
  if (interacted && previous && !videos.some((video) => video.id === previous.id)) {
    videos = [...videos, previous];
  }
  renderList();
  selectVideo(interacted ? videos.find((video) => video.id === selectedId) || videos[0] : videos[0]);
  library.hidden = false;
}).catch(() => {
  // The saved channel catalog is already displayed.
});
