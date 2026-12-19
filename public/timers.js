// JARVIS timers and reminders. They run in this page, so the JARVIS tab must stay open.
(() => {
    const KEY = "jarvis_timers_v1";
    const MAX_SECONDS = 24 * 60 * 60;
    const NS = "http://www.w3.org/2000/svg";
    const RADIUS = 24;
    const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

    const panel = document.getElementById("timers");
    const list = document.getElementById("timer-list");
    const toggle = document.getElementById("timers-button");
    const countLabel = document.getElementById("timers-count");
    const form = document.getElementById("timer-form");
    const minutesInput = document.getElementById("timer-minutes");
    const labelInput = document.getElementById("timer-label");

    let timers = [];
    let refs = new Map();
    let audio = null;
    const originalTitle = document.title;

    // ---------- saving ----------

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(timers));
        } catch (error) {}
    }

    function load() {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY));

            if (Array.isArray(saved)) {
                timers = saved.filter(t => t && typeof t.end === "number" && typeof t.total === "number");
            }
        } catch (error) {}

        // Timers that ran out while the page was closed
        const now = Date.now();

        timers = timers.filter(t => t.done || t.end > now || now - t.end < 10 * 60 * 1000);

        for (const t of timers) {
            if (!t.done && t.end <= now) {
                t.done = true;
                t.missed = true;
            }
        }
    }

    // ---------- helpers ----------

    function say(text, isError) {
        if (typeof addNote === "function") addNote(text, isError);
    }

    function describe(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        const parts = [];

        if (h) parts.push(h + (h === 1 ? " hour" : " hours"));
        if (m) parts.push(m + (m === 1 ? " minute" : " minutes"));
        if (s && !h) parts.push(s + (s === 1 ? " second" : " seconds"));

        return parts.join(" ");
    }

    function clock(ms) {
        const total = Math.max(0, Math.ceil(ms / 1000));
        const h = Math.floor(total / 3600);
        const m = Math.floor((total % 3600) / 60);
        const s = total % 60;
        const two = n => String(n).padStart(2, "0");

        return h ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`;
    }

    // ---------- sound and alerts ----------

    function unlockAudio() {
        try {
            const Context = window.AudioContext || window.webkitAudioContext;

            if (!audio && Context) audio = new Context();
            if (audio && audio.state === "suspended") audio.resume();
        } catch (error) {}
    }

    function beep() {
        if (!audio) return;

        try {
            for (let i = 0; i < 3; i++) {
                const start = audio.currentTime + i * 0.35;
                const oscillator = audio.createOscillator();
                const gain = audio.createGain();

                oscillator.type = "sine";
                oscillator.frequency.value = 880;
                gain.gain.setValueAtTime(0.0001, start);
                gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
                oscillator.connect(gain).connect(audio.destination);
                oscillator.start(start);
                oscillator.stop(start + 0.3);
            }
        } catch (error) {}
    }

    function alarm(t) {
        const message = t.label ? `Sir, a reminder: ${t.label}.` : "Sir, your timer is up.";

        beep();
        say(t.missed ? `While you were away: ${t.label || "a timer"} finished.` : `Time is up: ${t.label || "timer"}.`);

        if (typeof speak === "function") speak(message);

        document.title = "Time is up - JARVIS";

        try {
            if ("Notification" in window && Notification.permission === "granted") {
                new Notification("JARVIS", { body: t.label || "Your timer is up." });
            }
        } catch (error) {}
    }

    document.addEventListener("click", () => {
        if (!timers.some(t => t.done)) document.title = originalTitle;
    });

    // ---------- the timer list ----------

    function add(seconds, label) {
        unlockAudio();

        const now = Date.now();

        timers.push({
            id: now + "-" + Math.random().toString(36).slice(2, 7),
            label: (label || "").slice(0, 60),
            total: seconds * 1000,
            end: now + seconds * 1000,
            done: false
        });

        save();
        render();
    }

    function remove(id) {
        timers = timers.filter(t => t.id !== id);
        save();
        render();
        if (!timers.some(t => t.done)) document.title = originalTitle;
    }

    function addMinute(t) {
        const now = Date.now();

        if (t.done) {
            t.done = false;
            t.missed = false;
            t.total = 60000;
            t.end = now + 60000;
        } else {
            t.total += 60000;
            t.end += 60000;
        }

        save();
        render();
    }

    function button(text, label, onClick) {
        const b = document.createElement("button");

        b.type = "button";
        b.textContent = text;
        b.setAttribute("aria-label", label);
        b.addEventListener("click", onClick);

        return b;
    }

    function render() {
        refs = new Map();

        if (!timers.length) {
            const empty = document.createElement("li");

            empty.className = "timers-empty";
            empty.textContent = "No timers running.";
            list.replaceChildren(empty);
        } else {
            list.replaceChildren(...timers.map(t => {
                const item = document.createElement("li");
                item.className = "timer" + (t.done ? " done" : "");

                const svg = document.createElementNS(NS, "svg");
                svg.setAttribute("viewBox", "0 0 56 56");
                svg.setAttribute("aria-hidden", "true");

                const track = document.createElementNS(NS, "circle");
                const bar = document.createElementNS(NS, "circle");

                for (const [circle, cls] of [[track, "track"], [bar, "bar"]]) {
                    circle.setAttribute("class", cls);
                    circle.setAttribute("cx", "28");
                    circle.setAttribute("cy", "28");
                    circle.setAttribute("r", String(RADIUS));
                    circle.setAttribute("fill", "none");
                    circle.setAttribute("stroke-width", "4");
                    svg.appendChild(circle);
                }

                bar.setAttribute("stroke-dasharray", String(CIRCUMFERENCE));

                const info = document.createElement("div");
                const time = document.createElement("div");
                const name = document.createElement("div");
                const actions = document.createElement("div");

                time.className = "time";
                name.className = "name";
                name.textContent = t.label || "Timer";
                actions.className = "acts";

                actions.append(
                    button("+1 min", `Add one minute to ${t.label || "timer"}`, () => addMinute(t)),
                    button(t.done ? "Dismiss" : "Cancel", `${t.done ? "Dismiss" : "Cancel"} ${t.label || "timer"}`, () => remove(t.id))
                );

                info.append(time, name, actions);
                item.append(svg, info);
                refs.set(t.id, { time, bar });

                return item;
            }));
        }

        update();
    }

    function update() {
        const now = Date.now();
        let running = 0;

        for (const t of timers) {
            const ref = refs.get(t.id);

            if (!t.done) running++;
            if (!ref) continue;

            if (t.done) {
                ref.time.textContent = "Time is up";
                ref.bar.setAttribute("stroke-dashoffset", "0");
            } else {
                const left = t.end - now;

                ref.time.textContent = clock(left);
                ref.bar.setAttribute(
                    "stroke-dashoffset",
                    String(CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, left / t.total))))
                );
            }
        }

        countLabel.textContent = running ? `(${running})` : "";
    }

    function tick() {
        const now = Date.now();
        const finished = timers.filter(t => !t.done && t.end <= now);

        for (const t of finished) {
            t.done = true;
            alarm(t);
        }

        if (finished.length) {
            save();
            render();
        } else {
            update();
        }
    }

    // ---------- the controls ----------

    function setOpen(open) {
        panel.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", String(open));
    }

    toggle.addEventListener("click", () => setOpen(!panel.classList.contains("open")));
    document.getElementById("timers-close").addEventListener("click", () => {
        setOpen(false);
        toggle.focus();
    });
    panel.addEventListener("keydown", event => {
        if (event.key === "Escape") setOpen(false);
    });

    for (const preset of panel.querySelectorAll("[data-min]")) {
        preset.addEventListener("click", () => add(Number(preset.dataset.min) * 60, labelInput.value.trim()));
    }

    form.addEventListener("submit", event => {
        event.preventDefault();

        const minutes = Number(minutesInput.value);

        if (!minutes || minutes < 0.1 || minutes * 60 > MAX_SECONDS) {
            minutesInput.focus();
            return;
        }

        add(Math.round(minutes * 60), labelInput.value.trim());
        minutesInput.value = "";
        labelInput.value = "";

        try {
            if ("Notification" in window && Notification.permission === "default") {
                Notification.requestPermission();
            }
        } catch (error) {}
    });

    // ---------- JARVIS can set timers by voice ----------
    // set_timer argument:  "in:600|tea is ready"  (seconds)  or  "at:19:30|call mom"  (24-hour clock)

    function parseArgument(argument) {
        const [whenRaw, ...rest] = String(argument || "").split("|");
        const label = rest.join("|").trim().slice(0, 60);
        const when = whenRaw.trim().toLowerCase();
        let seconds = null;
        let match;

        if ((match = when.match(/^(?:in:)?(\d+)$/))) {
            seconds = Number(match[1]);
        } else if ((match = when.match(/^at:(\d{1,2}):(\d{2})$/))) {
            if (Number(match[1]) > 23 || Number(match[2]) > 59) return null;

            const target = new Date();
            target.setHours(Number(match[1]), Number(match[2]), 0, 0);

            if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);

            seconds = Math.round((target.getTime() - Date.now()) / 1000);
        }

        if (!seconds || seconds < 1 || seconds > MAX_SECONDS) return null;

        return { seconds, label };
    }

    // chat.js calls this first for every action. Return true when it was handled here.
    window.jarvisClientAction = item => {
        if (item.action === "set_timer") {
            const parsed = parseArgument(item.argument);

            if (!parsed) {
                say("I could not understand that timer, sir.", true);
                return true;
            }

            add(parsed.seconds, parsed.label);
            say(`Timer set for ${describe(parsed.seconds)}${parsed.label ? ": " + parsed.label : ""}.`);
            return true;
        }

        if (item.action === "cancel_timer") {
            const wanted = String(item.argument || "").trim().toLowerCase();
            const everything = !wanted || wanted === "all";
            const before = timers.length;

            timers = timers.filter(t => !(everything || t.label.toLowerCase().includes(wanted)));

            const removed = before - timers.length;

            save();
            render();
            say(removed ? `Cancelled ${removed} timer${removed === 1 ? "" : "s"}.` : "I could not find a matching timer.", !removed);
            return true;
        }

        return false;
    };

    load();
    render();
    setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    save();
    if (timers.some(t => t.missed)) timers.filter(t => t.missed).forEach(alarm);
})();
