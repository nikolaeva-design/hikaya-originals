const base = 'https://hikaya-media.fra1.cdn.digitaloceanspaces.com';
const $ = selector => document.querySelector(selector);
const menuButton = $('.menu-toggle');
const header = $('header');
function toggleMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuButton.hidden = false;
menuButton.onclick = () => toggleMenu(menuButton.getAttribute('aria-expanded') !== 'true');
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menuButton.focus();
  }
});
document.addEventListener('click', event => {
  if (!menuButton.contains(event.target)) toggleMenu(false);
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) toggleMenu(false);
});
matchMedia('(max-width: 800px)').addEventListener('change', () => toggleMenu(false));
window.addEventListener('pageshow', () => toggleMenu(false));

const reel = $('.hero video');
let episodePlaying = false;
if (reel) {
  const mobile = matchMedia('(max-width: 800px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scenes = ['reel-mobile', 'emir-stable', 'emir-horses'];
  const mobileScene = scenes[Math.floor(Math.random() * scenes.length)];
  let visible = false;
  function syncReel() {
    const name = mobile.matches ? mobileScene : 'reel';
    const suffix = mobile.matches ? '?v=6' : '';
    const src = name + '.mp4' + suffix;
    if (reel.getAttribute('poster') !== name + '.jpg' + suffix) {
      reel.poster = name + '.jpg' + suffix;
      reel.removeAttribute('src');
      reel.load();
    }
    if (!visible || episodePlaying || document.hidden || reduced.matches || navigator.connection?.saveData) {
      reel.pause();
      return;
    }
    reel.muted = true;
    if (reel.getAttribute('src') !== src) reel.src = src;
    reel.play().catch(() => {});
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncReel();
  }).observe(reel);
  mobile.addEventListener('change', syncReel);
  reduced.addEventListener('change', syncReel);
  document.addEventListener('visibilitychange', syncReel);
  reel.addEventListener('episodechange', syncReel);
  syncReel();
}
function setEpisodePlaying(playing) {
  episodePlaying = playing;
  reel?.dispatchEvent(new Event('episodechange'));
}
// Keep each snap target in place when swapping its poster for the video.
function revealSlide(slide) {
  const row = slide.parentElement;
  if (row.scrollWidth <= row.clientWidth) return;
  row.scrollTo({left: slide.offsetLeft});
}

document.querySelectorAll('.episodes').forEach(row => {
  const dots = document.createElement('div');
  dots.className = 'slide-dots';
  const slides = Array.from(row.children, (button, i) => {
    const slide = document.createElement('div');
    slide.className = 'episode-slide';
    button.replaceWith(slide);
    slide.append(button);
    const dot = document.createElement('button');
    dot.setAttribute('aria-label', 'Show episode ' + (i+1) + ' of ' + row.closest('article').dataset.title);
    dot.onclick = () => revealSlide(slide);
    dots.append(dot);
    return slide;
  });
  row.after(dots);
  let current = -1;
  function updateRow() {
    const center = row.scrollLeft + row.clientWidth / 2;
    const index = row.scrollWidth <= row.clientWidth ? 0 :
      slides.findIndex(slide => slide.offsetLeft + slide.offsetWidth >= center);
    if (index === current || index < 0) return;
    current = index;
    slides.forEach((slide, i) => {
      dots.children[i].setAttribute('aria-current', String(i === current));
      if (i !== current && row.scrollWidth > row.clientWidth) slide.querySelector('video')?.pause();
    });
  }
  row.addEventListener('scroll', updateRow, {passive:true});
  new ResizeObserver(updateRow).observe(row);
  updateRow();
});

let stopEpisode;
document.querySelectorAll('.episodes button').forEach(button => {
  const show = button.closest('article');
  const episode = Number(button.dataset.index) + 1;
  const label = button.getAttribute('aria-label');
  const icon = button.querySelector('b');
  button.onclick = () => {
    stopEpisode?.();
    revealSlide(button.parentElement);
    const frame = document.createElement('div');
    frame.className = 'playing';
    const player = document.createElement('video');
    player.controls = true;
    player.playsInline = true;
    player.poster = button.querySelector('img').src;
    player.setAttribute('aria-label', show.dataset.title + ', episode ' + episode);
    frame.append(player);
    button.replaceWith(frame);
    player.focus({preventScroll:true});
    player.onplay = () => setEpisodePlaying(true);
    player.onpause = () => setEpisodePlaying(false);
    stopEpisode = (failed = false) => {
      const focused = document.activeElement === player;
      player.onplay = player.onpause = player.onerror = player.onended = null;
      player.pause();
      player.removeAttribute('src');
      player.load();
      button.classList.toggle('retry', failed);
      icon.textContent = failed ? 'Try again' : '';
      button.setAttribute('aria-label', failed ? 'Retry: ' + label : label);
      frame.replaceWith(button);
      if (focused) button.focus({preventScroll:true});
      setEpisodePlaying(false);
      stopEpisode = undefined;
    };
    player.onended = () => stopEpisode();
    player.onerror = () => {
      if (!player.error) return;
      if (player.src.startsWith(base + '/')) {
        player.src = player.src.replace('.cdn.digitaloceanspaces.com', '.digitaloceanspaces.com');
        player.play().catch(() => {});
      } else stopEpisode(true);
    };
    player.src = base + '/' + show.id + '/episode-0' + episode + '.mp4';
    player.play().catch(() => {});
  };
});
const filters = document.querySelectorAll('[data-filter]');
filters.forEach(button => {
  button.onclick = () => {
    filters.forEach(b => b.setAttribute('aria-pressed',String(b === button)));
    document.querySelectorAll('[data-genre]').forEach(item => {
      const hide = button.dataset.filter !== 'All' && button.dataset.filter !== item.dataset.genre;
      if (hide && item.querySelector('.playing')) stopEpisode?.();
      item.hidden = hide;
    });
  };
});
const inquiry = $('#inquiry');
if (inquiry) {
const statusLine = $('#status');
const emailLink = $('#studio-email');
const details = () => {
  const data = new FormData(inquiry);
  const field = key => data.get(key).trim();
  return [
    'Name: ' + field('name'),
    'Company: ' + field('company'),
    'Email: ' + field('email'),
    'Phone: ' + field('phone'),
    '', field('message')
  ].join('\r\n');
};
inquiry.addEventListener('input', event => {
  event.target.setCustomValidity('');
  statusLine.textContent = '';
});
inquiry.addEventListener('submit', event => {
  event.preventDefault();
  for (const field of inquiry.querySelectorAll('[required]')) {
    if (!field.value.trim()) {
      field.setCustomValidity('Please complete this field.');
      field.reportValidity();
      return;
    }
  }
  const message = inquiry.elements.message;
  if (inquiry.dataset.subject && message.value.trim() === message.defaultValue.trim()) {
    message.setCustomValidity('Add your project details or replace the example before creating your email.');
    message.reportValidity();
    return;
  }
  const subject = inquiry.dataset.subject || 'New series commission';
  const url = emailLink.href + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(details());
  if (url.length > 2000) {
    statusLine.textContent = 'Please shorten your message or use the email address in the footer.';
    return;
  }
  statusLine.textContent = 'Send the draft in your email app. If it didn’t open, use the email address in the footer.';
  window.location.href = url;
});
}

const standalone = $('.watch video');
if (standalone) {
  standalone.onerror = () => {
    if (!standalone.src.startsWith(base + '/')) return;
    standalone.src = standalone.src.replace('.cdn.digitaloceanspaces.com', '.digitaloceanspaces.com');
    standalone.play().catch(() => {});
  };
}

document.querySelectorAll('[data-calc]').forEach(box => {
  const fields = Array.from(box.querySelectorAll('input'));
  const result = box.querySelector('output');
  function updateEstimate() {
    if (fields.some(field => !field.validity.valid)) {
      result.textContent = 'Enter whole numbers from 1 to 10,000.';
      return;
    }
    const [episodes, amount, daily] = fields.map(field => field.valueAsNumber);
    if (box.dataset.calc === 'budget') {
      const seconds = episodes * amount;
      result.textContent = Math.floor(seconds / 60) + ' min ' + seconds % 60 + ' sec of finished video';
    } else if (amount > episodes) {
      result.textContent = 'The opening drop cannot exceed the season length.';
    } else {
      const days = 1 + Math.ceil((episodes - amount) / daily);
      result.textContent = days + (days === 1 ? ' release day' : ' release days');
    }
  }
  box.addEventListener('input', updateEstimate);
  updateEstimate();
});
