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

// One compact set of inline controls for both catalog cards and episode pages.
function mountControls(frame, video) {
  const panel = document.createElement('div');
  panel.className = 'transport';
  panel.innerHTML = '<input aria-label="Seek" type="range" min="0" max="0" step="0.1" value="0" disabled><div class="tools"><output>0:00</output><div class="audio-tools"></div></div>';
  const tools = panel.querySelector('.tools');
  const audio = panel.querySelector('.audio-tools');
  const position = panel.querySelector('input');
  const time = panel.querySelector('output');
  const draw = (button, name, path) => {
    button.setAttribute('aria-label', name);
    button.title = name;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>';
  };
  function control(container, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = handler;
    container.append(button);
    return button;
  }
  function toggle() {
    if (video.paused) video.play().catch(() => panel.classList.remove('idle'));
    else video.pause();
  }
  const play = control(tools,toggle);
  tools.prepend(play);
  function updatePlay() {
    if (video.paused) draw(play,'Play','M6 4L20 12 6 20Z');
    else draw(play,'Pause','M8 5V19 M16 5V19');
    reveal();
  }
  const mute = control(audio,() => {
    if (!video.volume) { video.volume = 1; video.muted = false; }
    else video.muted = !video.muted;
  });
  const volume = document.createElement('input');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '1';
  volume.step = '0.01';
  volume.setAttribute('aria-label','Volume');
  audio.append(volume);
  const paint = (bar, ratio) => bar.style.setProperty('--played', 100 * ratio + '%');
  function updateSound() {
    const silent = video.muted || video.volume === 0;
    draw(mute,silent ? 'Unmute' : 'Mute','M3 9H7L13 4V20L7 15H3Z ' +
      (silent ? 'M17 9L22 15M17 15L22 9' : 'M16 8Q20 12 16 16M19 5Q25 12 19 19'));
    volume.value = silent ? 0 : video.volume;
    paint(volume,Number(volume.value));
  }
  volume.oninput = () => {
    video.muted = false;
    video.volume = Number(volume.value);
  };
  if (document.pictureInPictureEnabled && video.requestPictureInPicture) {
    const pip = control(tools, async () => {
      try {
        if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch { pip.hidden = true; }
    });
    draw(pip,'Picture in picture','M3 17V5H21V11M12 13H22V20H12Z');
  }
  if (frame.requestFullscreen || frame.webkitRequestFullscreen || video.webkitEnterFullscreen) {
    const full = control(tools,async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
        else if (frame.requestFullscreen) await frame.requestFullscreen();
        else if (frame.webkitRequestFullscreen) frame.webkitRequestFullscreen();
        else video.webkitEnterFullscreen();
      } catch { video.webkitEnterFullscreen?.(); }
    });
    draw(full,'Toggle fullscreen','M9 4H4V9 M15 4H20V9 M4 15V20H9 M20 15V20H15');
  }
  function clock(seconds) {
    return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0');
  }
  function progress() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    time.textContent = clock(video.currentTime) + (duration ? ' / ' + clock(duration) : '');
    position.disabled = !duration;
    position.max = duration;
    position.value = video.currentTime;
    position.setAttribute('aria-valuetext', time.textContent);
    paint(position,duration ? video.currentTime/duration : 0);
  }
  position.oninput = () => { video.currentTime = Number(position.value); progress(); };
  let idleTimer;
  function reveal() {
    clearTimeout(idleTimer);
    panel.classList.remove('idle');
    if (!video.paused) idleTimer = setTimeout(() => panel.classList.add('idle'),2500);
  }
  frame.addEventListener('pointermove',reveal);
  frame.addEventListener('pointerdown',reveal);
  frame.addEventListener('focusin',reveal);
  video.addEventListener('click',toggle);
  video.addEventListener('play',updatePlay);
  video.addEventListener('pause',updatePlay);
  video.addEventListener('timeupdate',progress);
  video.addEventListener('durationchange',progress);
  video.addEventListener('volumechange',updateSound);
  video.addEventListener('keydown',event => {
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); toggle(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      video.currentTime = Math.max(0,video.currentTime + (event.key === 'ArrowLeft' ? -5 : 5));
      reveal();
    }
  });
  video.tabIndex = 0;
  updatePlay();
  updateSound();
  progress();
  frame.append(panel);
  video.controls = false;
}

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
    mountControls(frame,player);
    button.replaceWith(frame);
    player.focus({preventScroll:true});
    player.onplay = () => setEpisodePlaying(true);
    player.onpause = () => setEpisodePlaying(false);
    stopEpisode = (failed = false) => {
      const focused = frame.contains(document.activeElement);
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
const query = new URLSearchParams(location.search);
const picker = inquiry.elements.series;
const contexts = {
  licensing: ['Request licensing terms', 'Tell us your platform, territories, languages and release window.'],
  rights: ['Rights inquiry', 'Include the page link, the work in question and your relationship to it.'],
  privacy: ['Privacy inquiry', 'Describe your request without sharing sensitive information.']
};
const topic = query.get('topic');
let topicLabel = picker ? 'Studio inquiry' : 'New series commission';
if (picker && Object.hasOwn(contexts, topic)) {
  const [title, prompt] = contexts[topic];
  topicLabel = title;
  $('#commission-title').textContent = title;
  $('.inquiry-intro p').textContent = prompt;
  inquiry.elements.message.placeholder = 'Your message';
  if (topic === 'licensing') {
    $('#series-picker').hidden = false;
    picker.disabled = false;
    picker.value = query.get('series') || '';
    if (picker.selectedIndex < 0) picker.selectedIndex = 0;
  }
}
const selectedSeries = () => picker && !picker.disabled ? picker.selectedOptions[0].text : '';
const sendButton = inquiry.querySelector('button[type="submit"]');
sendButton.disabled = false;
let pending = false;
inquiry.addEventListener('input', event => {
  event.target.setCustomValidity('');
  statusLine.textContent = '';
});
inquiry.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending) return;
  for (const field of inquiry.querySelectorAll('[required]')) {
    if (!field.value.trim()) {
      field.setCustomValidity('Please complete this field.');
      field.reportValidity();
      return;
    }
  }
  const message = inquiry.elements.message;
  if (inquiry.dataset.subject && message.value.trim() === message.defaultValue.trim()) {
    message.setCustomValidity('Add your project details or replace the example before sending your inquiry.');
    message.reportValidity();
    return;
  }
  const subject = inquiry.dataset.subject || topicLabel + (selectedSeries() ? ' — ' + selectedSeries() : '');
  const data = new FormData(inquiry);
  data.set('subject', 'Hikaya Studio — ' + subject);
  data.set('page', location.pathname);
  if (selectedSeries()) data.set('series', selectedSeries());
  const controls = Array.from(inquiry.elements).filter(field => !field.disabled);
  pending = true;
  controls.forEach(field => field.disabled = true);
  sendButton.textContent = 'Sending…';
  statusLine.textContent = 'Sending your inquiry…';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(inquiry.action, {
      method: 'POST', body: JSON.stringify(Object.fromEntries(data)),
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      credentials: 'omit', signal: controller.signal
    });
    if (!response.ok || (await response.json()).success !== true) throw new Error();
    inquiry.reset();
    sendButton.textContent = 'Sent';
    statusLine.textContent = 'Thank you. Your inquiry was sent to Hikaya Studio.';
  } catch {
    statusLine.textContent = 'We couldn’t confirm delivery. Your message is still here. Try again or email hikayadramaspace@gmail.com.';
    sendButton.textContent = 'Try again';
    controls.forEach(field => field.disabled = false);
    pending = false;
  } finally {
    clearTimeout(timer);
  }
});
}

const standalone = $('.watch video');
if (standalone) {
  const shell = document.createElement('div');
  shell.className = 'watch-frame';
  standalone.replaceWith(shell);
  shell.append(standalone);
  mountControls(shell,standalone);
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
