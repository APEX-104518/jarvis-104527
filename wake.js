// Wake word: say "Jarvis" while this tab is open. Uses the functions in chat.js.
(() => {
    const toggle = document.getElementById("wake-toggle");
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const SAVE_KEY = "jarvis_wake_v1";
    const WAKE = /\b(?:jarvis|jervis)\b[\s,.!?]*(.*)/i;

    if (!Recognition) {
        toggle.disabled = true;
        return;
    }

    let wake = null;      // the background listener, when running
    let holdUntil = 0;    // short pause while the mic button takes over

    const busy = () =>
        isListening || isProcessing || window.speechSynthesis?.speaking || Date.now() < holdUntil;

    function stop() {
        if (wake) wake.abort();
    }

    function heard(command) {
        holdUntil = Date.now() + 1500;
        stop();

        if (command) {
            userInput.value = command;
            sendMessage();
        } else {
            // Just "Jarvis": open the mic for the command
            setTimeout(() => micButton.click(), 300);
        }
    }

    function start() {
        const session = new Recognition();
        let used = false;

        session.lang = VOICE_LANGUAGE;
        session.continuous = true;
        session.interimResults = false;

        session.onresult = event => {
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const match = event.results[i][0].transcript.match(WAKE);

                if (match && !used && !busy()) {
                    used = true;
                    heard(match[1].trim());
                }
            }
        };

        session.onerror = event => {
            if (event.error === "not-allowed" || event.error === "service-not-allowed") {
                toggle.checked = false;
                voiceStatus.textContent = "Microphone blocked, so the wake word is off.";
            } else if (event.error === "network") {
                holdUntil = Date.now() + 10000;
            }
        };

        session.onend = () => {
            if (wake === session) wake = null;
        };

        wake = session;

        try {
            session.start();
        } catch (error) {
            wake = null;
        }
    }

    // Start or stop the background listener as JARVIS gets busy or free
    setInterval(() => {
        if (!toggle.checked || busy()) stop();
        else if (!wake) start();
    }, 500);

    micButton.addEventListener("click", () => {
        holdUntil = Date.now() + 1500;
        stop();
    }, true);

    try { toggle.checked = localStorage.getItem(SAVE_KEY) === "on"; } catch (error) {}

    toggle.addEventListener("change", () => {
        try { localStorage.setItem(SAVE_KEY, toggle.checked ? "on" : "off"); } catch (error) {}
        if (!toggle.checked) stop();
    });
})();
