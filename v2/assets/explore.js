/* Live-only adapter for the existing Old Palm renderer. It stays unloaded until
   requested, and owns its keyboard shortcuts, styles and GPU in a separate frame. */
(() => {
  'use strict';

  // The renderer wires its own buttons and image elements. Keep those elements
  // offscreen and use its native camera paths, collision detection and gestures.
  const shell = `<!doctype html><html lang="en">
    <base href="../"><meta name="viewport" content="width=device-width,initial-scale=1">
    <style>
      html,body,#stage,#stage canvas,#touch{width:100%;height:100%;margin:0;overflow:hidden}
      body{background:#1c3029;overscroll-behavior:none}
      canvas{display:block} #touch{position:fixed;inset:0;touch-action:none;cursor:grab}
      #touch.drag{cursor:grabbing}
    </style>
    <body>
      <div id="stage"></div>
      <div id="touch" aria-label="Drag to look around. Use W, A, S and D to move."></div>
      <div hidden>
        <div id="proj"></div><span id="brandProduct"></span><i id="brandSep"></i>
        <div id="credit"></div><div id="status"></div><div id="loading"></div>
        <img id="stillGlass" alt=""><img id="stillFence" alt="">
        <div id="dock"><span id="capLabel"></span><p id="capText"></p><p id="capSub"></p></div>
        <div id="stops"></div><div id="wall"></div><div id="hint"></div>
        <button id="prev"></button><button id="next"></button>
        <button id="play"></button><button id="back"></button>
        <div id="media"><div id="videoView"><video id="video"></video></div>
          <div id="gifView"><img id="gif" alt=""></div><div id="mediaLabel"></div>
          <button id="save"></button></div>
        <div id="views"><button data-view="tour"></button><p id="viewsTip"></p></div>
      </div>
    </body></html>`;

  // In the single-file edition, local data/ paths are packed as object URLs.
  // Only the embedded document needs these two translations. Its renderer is
  // otherwise identical to the hosted edition, with no change to walk.js.
  function usePackedData(frame, asset) {
    const local = path => typeof path === 'string' && path.startsWith('data/') ? asset(path) : path;
    const fetchFile = frame.fetch.bind(frame);
    frame.fetch = (input, init) => fetchFile(local(input), init);
    const prototype = frame.HTMLImageElement.prototype;
    const src = Object.getOwnPropertyDescriptor(prototype, 'src');
    Object.defineProperty(prototype, 'src', {
      ...src,
      set(path) { src.set.call(this, local(path)); }
    });
  }

  window.openWalk = function openWalk(host, options = {}) {
    const asset = window.asset || (path => path);
    const iframe = document.createElement('iframe');
    iframe.title = 'Old Palm Golf Club interactive 3D walk';
    iframe.style.cssText = 'width:100%;height:100%;display:block;border:0';
    const failure = '3D is unavailable in this browser. You can still explore all six rendered views.';
    let index = options.index ?? 0, fence = Boolean(options.fence);
    let frame, doc, observer, poll, watchdog, controls, ready = false, closed = false;

    function stopWaiting() {
      observer?.disconnect();
      clearInterval(poll);
      clearTimeout(watchdog);
    }

    function destroy() {
      if (closed) return;
      closed = true;
      stopWaiting();
      window.removeEventListener('blur', releaseKeys);
      iframe.remove();
      frame = doc = controls = observer = null;
    }

    function fail() {
      if (closed) return;
      destroy();
      options.onError?.(failure);
    }

    function focus() {
      if (ready && !closed) frame.focus();
    }

    function goto(next, useFence = fence) {
      if (closed || !Number.isInteger(next) || next < 0 || next >= (controls?.length ?? 6)) return;
      const newStop = next !== index, newWall = fence !== Boolean(useFence);
      index = next;
      fence = Boolean(useFence);
      if (controls) {
        if (newWall) setWall();
        // An enclosure change alone keeps the exact point of view.
        if (newStop) controls[index].click();
        focus();
      }
      if (newStop || newWall) options.onChange?.(index, fence);
    }

    function setWall() {
      doc.querySelector(fence ? '#wall [data-v="fence"]' : '#wall [data-v="glass"]')?.click();
    }

    function reset() {
      if (!ready || closed) return;
      const state = frame.__walk.state();
      if (state.mode !== 'fly') doc.getElementById('back').click();
      focus();
    }

    function move(key, down) {
      if (!ready || closed || !['w', 'a', 's', 'd', 'shift'].includes(key)) return;
      frame.dispatchEvent(new frame.KeyboardEvent(down ? 'keydown' : 'keyup', {key}));
    }
    function releaseKeys() {
      for (const key of ['w', 'a', 's', 'd', 'shift']) move(key, false);
    }

    function handleKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!['Escape', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) return;
      event.preventDefault();
      // Disable the legacy spacebar slideshow, whose controls are hidden.
      event.stopImmediatePropagation();
      if (event.key === 'Escape') options.onExit?.();
      if (controls && !event.repeat && event.key.startsWith('Arrow')) {
        const n = controls.length;
        goto((index + (event.key === 'ArrowLeft' ? n - 1 : 1)) % n);
      }
    }

    function checkReady() {
      if (closed) return;
      const api = frame.__walk;
      if (api?.error || api?.liveError) return fail();
      if (!api?.ready) return;
      const canvas = doc.querySelector('#stage canvas');
      if (!api.live || !canvas || !controls) return fail();
      stopWaiting();
      ready = true;
      canvas.addEventListener('webglcontextlost', fail, {once:true});
      focus();
      options.onReady?.();
    }

    iframe.addEventListener('load', () => {
      if (closed) return;
      try {
        frame = iframe.contentWindow;
        doc = iframe.contentDocument;
        frame.addEventListener('keydown', handleKey, true);
        window.addEventListener('blur', releaseKeys);
        const source = asset('assets/walk.js');
        if (/^(blob|data):/.test(source)) usePackedData(frame, asset);

        // The buttons are created in a single pass before GPU initialization.
        // Choosing a stop here starts there without a flight from the aerial.
        observer = new MutationObserver(() => {
          if (closed) return;
          controls = doc.querySelectorAll('#stops button');
          if (!controls.length) return;
          observer.disconnect();
          if (!controls[index]) index = 0;
          controls[index].click();
          setWall();
        });
        observer.observe(doc.getElementById('stops'), {childList:true});
        const script = doc.createElement('script');
        script.type = 'module';
        script.addEventListener('error', fail, {once:true});
        script.src = source;
        doc.head.append(script);
        poll = setInterval(checkReady, 90);
      } catch {
        fail();
      }
    }, {once:true});

    watchdog = setTimeout(fail, 90000);
    iframe.srcdoc = shell;
    host.append(iframe);
    return {goto, reset, move, destroy};
  };
})();
