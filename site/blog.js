/* Inline recordings for blog posts.
 *
 * plugins/play.lua puts one always-visible player (official YouTube or Spotify embed) under the
 * paragraph where each recording is first mentioned, and turns each cue into a chip
 * (<a class="play-chip" data-kind data-id data-from data-to>). Clicking a chip makes that
 * recording's player jump to data-from (seconds) and stop at data-to. Without JavaScript the
 * chips are plain links to YouTube / Spotify.
 */
(function () {
  var DEBUG = /[?&]debug\b/.test(location.search);
  function log() {
    if (DEBUG) console.log.apply(console, ["[play]"].concat([].slice.call(arguments)));
  }
  var spotify = {};          // key -> { ctrl, from, to, stopped, arrived, lastSeek, pending }
  var spotifyApi = null;
  var spotifyWaiting = [];

  function whenSpotifyReady(cb) {
    if (spotifyApi) return cb(spotifyApi);
    spotifyWaiting.push(cb);
    if (spotifyWaiting.length > 1) return;
    window.onSpotifyIframeApiReady = function (api) {
      spotifyApi = api;
      spotifyWaiting.forEach(function (f) { f(api); });
      spotifyWaiting = [];
    };
    var s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    document.body.appendChild(s);
  }

  function clickSpotify(entry, from, to) {
    entry.from = from;
    entry.to = to;
    entry.stopped = false;
    entry.arrived = false; // true once the player is actually near `from`
    entry.lastSeek = Date.now();
    log("click: seek to", from, "stop at", to);
    entry.ctrl.seek(from);
    entry.ctrl.play();
  }

  function initSpotify(box) {
    var key = box.dataset.key;
    if (spotify[key]) return spotify[key];
    var entry = spotify[key] = { ctrl: null, from: 0, to: 0, stopped: false, arrived: true, lastSeek: 0, pending: null };
    var mount = box.querySelector(".play-mount");
    whenSpotifyReady(function (api) {
      api.createController(mount, { uri: "spotify:track:" + box.dataset.id, width: "100%", height: 80 }, function (ctrl) {
        entry.ctrl = ctrl;
        ctrl.addListener("playback_update", function (e) {
          var pos = e.data.position / 1000;
          log("update", JSON.stringify(e.data), "| pos(s)=", pos, "from=", entry.from, "to=", entry.to,
              "arrived=", entry.arrived, "stopped=", entry.stopped);
          if (e.data.isPaused) return;
          if (!entry.arrived) {
            // Right after a click the player may still report its old position (e.g. where the
            // previous clip stopped), so ignore the stop time until it is near the start time.
            if (pos >= entry.from - 2 && pos < entry.from + 5) {
              entry.arrived = true;
            } else if (Date.now() - entry.lastSeek > 1500) {
              entry.lastSeek = Date.now();
              ctrl.seek(entry.from);
            }
            return;
          }
          if (entry.to && !entry.stopped && pos >= entry.to) {
            entry.stopped = true;
            log("stopping at", pos);
            ctrl.pause();
          }
        });
        if (entry.pending) { clickSpotify(entry, entry.pending.from, entry.pending.to); entry.pending = null; }
      });
    });
    return entry;
  }

  function clickYouTube(box, id, from, to) {
    var frame = box.querySelector("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + id +
      "?autoplay=1&rel=0&modestbranding=1&start=" + from + (to ? "&end=" + to : "");
  }

  // Spotify players load as you scroll near them, not all at page load.
  var boxes = document.querySelectorAll(".play-sp");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (items) {
      items.forEach(function (it) {
        if (it.isIntersecting) { io.unobserve(it.target); initSpotify(it.target); }
      });
    }, { rootMargin: "600px 0px" });
    boxes.forEach(function (b) { io.observe(b); });
  } else {
    boxes.forEach(initSpotify);
  }

  document.addEventListener("click", function (e) {
    var chip = e.target.closest && e.target.closest("a.play-chip");
    if (!chip) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let "open in new tab" work

    var key = chip.dataset.kind + ":" + chip.dataset.id;
    var box = document.querySelector('.play-embed[data-key="' + key + '"]');
    if (!box) return; // no player on the page: fall back to the link

    e.preventDefault();
    var from = parseInt(chip.dataset.from, 10) || 0;
    var to = chip.dataset.to ? parseInt(chip.dataset.to, 10) : 0;

    document.querySelectorAll("a.play-chip.is-playing").forEach(function (c) { c.classList.remove("is-playing"); });
    chip.classList.add("is-playing");

    if (chip.dataset.kind === "yt") {
      clickYouTube(box, chip.dataset.id, from, to);
    } else {
      var entry = initSpotify(box);
      if (entry.ctrl) clickSpotify(entry, from, to);
      else entry.pending = { from: from, to: to };
    }
  });
})();

/* Sidenotes: on wide screens, line each note up with its reference, push overlapping notes
 * apart (separately for the left and right margins), and highlight a note and its reference
 * together on hover. On narrow screens the notes are inline toggles and this does nothing.
 */
(function () {
  var notes = Array.prototype.slice.call(document.querySelectorAll("span.sidenote"));
  if (!notes.length) return;

  function labelOf(note) {
    var input = note.previousElementSibling;
    return input && input.previousElementSibling;
  }

  notes.forEach(function (note) {
    var label = labelOf(note);
    if (!label) return;
    function on() { note.classList.add("is-hover"); label.classList.add("is-hover"); }
    function off() { note.classList.remove("is-hover"); label.classList.remove("is-hover"); }
    note.addEventListener("mouseenter", on);
    note.addEventListener("mouseleave", off);
    label.addEventListener("mouseenter", on);
    label.addEventListener("mouseleave", off);
  });

  var GAP = 6;

  function layout() {
    notes.forEach(function (n) { n.style.top = ""; });
    if (getComputedStyle(notes[0]).position !== "absolute") return;

    var last = { left: -Infinity, right: -Infinity };
    notes.forEach(function (note) {
      var label = labelOf(note);
      var parent = note.offsetParent;
      if (!label || !parent) return;

      var side = note.offsetLeft < 0 ? "left" : "right";
      var lr = label.getBoundingClientRect();
      var pr = parent.getBoundingClientRect();
      var top = lr.top - pr.top;
      var pageTop = lr.top + window.scrollY;

      var min = last[side] + GAP;
      if (pageTop < min) { top += min - pageTop; pageTop = min; }

      note.style.top = top + "px";
      last[side] = pageTop + note.offsetHeight;
    });
  }

  var timer = null;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(layout, 100);
  });
  window.addEventListener("load", layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  layout();
})();
