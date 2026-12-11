import { savedVideos, refreshVideos } from "./video-feed.js";

const gallery = document.querySelector(".video-gallery");

const dateFormat = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Rome",
});

let playing = false;

function renderVideos(videos) {
  const grid = document.createElement("div");
  grid.className = "video-grid";

  const latest = [...videos]
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 3);

  latest.forEach((video) => {
    const card = document.createElement("article");
    card.className = "video-grid-card";

    const preview = document.createElement("a");
    preview.className = "video-grid-preview";
    preview.href = "https://www.youtube.com/watch?v=" + video.id;
    preview.setAttribute("aria-label", "Дивитися: " + video.title);

    const image = document.createElement("img");
    image.src = video.thumbnail;
    image.alt = "";
    image.loading = "lazy";

    const play = document.createElement("span");
    play.className = "video-grid-play";
    play.setAttribute("aria-hidden", "true");
    play.textContent = "▶";

    preview.append(image, play);

    preview.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;

      event.preventDefault();
      playing = true;

      const iframe = document.createElement("iframe");
      iframe.className = "video-grid-player";
      iframe.src =
        "https://www.youtube-nocookie.com/embed/" +
        video.id +
        "?autoplay=1&rel=0&playsinline=1";
      iframe.title = video.title;
      iframe.allow =
        "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;

      preview.replaceWith(iframe);
      iframe.focus();
    });

    const title = document.createElement("h3");
    title.textContent = video.title;

    const date = document.createElement("p");
    date.className = "video-grid-date";

    const published = new Date(video.date);
    date.textContent = Number.isFinite(published.getTime())
      ? dateFormat.format(published)
      : "";

    card.append(preview, title, date);
    grid.append(card);
  });

  gallery.replaceChildren(grid);
}

if (gallery) {
  renderVideos(savedVideos);

  refreshVideos()
    .then((videos) => {
      if (videos.length && !playing) {
        renderVideos(videos);
      }
    })
    .catch(() => {});
}
