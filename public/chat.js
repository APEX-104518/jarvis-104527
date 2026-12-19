/**
 * JARVIS 0.1
 * Persistent Conversation Memory
 */

const chatMessages = document.getElementById("chat-messages");
const userInput = document.getElementById("user-input");
const sendButton = document.getElementById("send-button");
const typingIndicator = document.getElementById("typing-indicator");
const STORAGE_KEY = "jarvis_memory_v1";
const PASSWORD_KEY = "jarvis_password_v1";

// Ask for the password once and remember it in this browser
function getPassword() {
    let password = localStorage.getItem(PASSWORD_KEY);

    if (!password) {
        password = prompt("Enter your JARVIS password, sir:") || "";

        if (password) {
            localStorage.setItem(PASSWORD_KEY, password);
        }
    }

    return password;
}

// JARVIS Personal Memory
const PERSONAL_MEMORY_KEY = "jarvis_personal_memory_v1";

// Load personal memories
function loadPersonalMemories() {
    try {
        return JSON.parse(
            localStorage.getItem(PERSONAL_MEMORY_KEY)
        ) || [];
    } catch (error) {
        console.error("Memory loading error:", error);
        return [];
    }
}

// Save personal memories
function savePersonalMemories(memories) {
    localStorage.setItem(
        PERSONAL_MEMORY_KEY,
        JSON.stringify(memories)
    );
}
// Ignore capitals, extra spaces and ending punctuation
function normalizeFact(text) {
    return text
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[\s.!?]+$/, "");
}
// Remember a new fact
function rememberFact(fact) {
    const memories = loadPersonalMemories();

    if (!memories.includes(fact)) {
        memories.push(fact);
        savePersonalMemories(memories);
    }
}

const GREETING = {
    role: "assistant",
    content: "Hello, sir. JARVIS online. How may I assist you?"
};

let conversations = [];
let activeId = null;
let chatHistory = [];
let isProcessing = false;

// Load saved memory
function loadMemory() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

        if (saved && Array.isArray(saved.conversations)) {
            conversations = saved.conversations;
            activeId = saved.activeId;
        }
    } catch (error) {
        console.error("Memory loading failed:", error);
    }

    if (!conversations.some(c => c.id === activeId)) {
        createNewChat();
    } else {
        restoreChat(activeId);
    }

    updateConversationSelector();
}

// Save memory
function saveMemory() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            conversations,
            activeId
        }));
    } catch (error) {
        console.error("Memory saving failed:", error);
    }
}

// Create a new conversation
function createNewChat() {
    const conversation = {
        id: crypto.randomUUID(),
        title: "New Conversation",
        updatedAt: Date.now(),
        messages: []
    };

    conversations.push(conversation);
    activeId = conversation.id;
    chatHistory = [];

    renderChat();
    saveMemory();
    updateConversationSelector();
}

// Get active conversation
function getActiveChat() {
    return conversations.find(c => c.id === activeId);
}

// Restore conversation
function restoreChat(id) {
    const conversation = conversations.find(c => c.id === id);

    if (!conversation) return;

    activeId = id;
    chatHistory = [...conversation.messages];

    renderChat();
    saveMemory();
    updateConversationSelector();
}

// Render messages
function renderChat() {
    chatMessages.replaceChildren();

    const messages = chatHistory.length
        ? chatHistory
        : [GREETING];

    messages.forEach((message, index) => {
        addMessageToChat(
            message.role,
            message.content,
            chatHistory.length ? index : null
        );
    });
}

// Save current messages
function persistConversation() {
    const conversation = getActiveChat();

    if (!conversation) return;

    conversation.messages = [...chatHistory];
    conversation.updatedAt = Date.now();

    if (conversation.title === "New Conversation") {
        const firstMessage = chatHistory.find(m => m.role === "user");

        if (firstMessage) {
            conversation.title = firstMessage.content.slice(0, 35);
        }
    }

    saveMemory();
    updateConversationSelector();
}

// Conversation selector (the elements live in index.html)
function setupMemoryControls() {
    const selector = document.getElementById("conversation-selector");
    const newButton = document.getElementById("new-chat-button");

    newButton.addEventListener("click", createNewChat);
    document.getElementById("clear-chat-button").addEventListener("click", clearChat);
    document.getElementById("delete-chat-button").addEventListener("click", deleteChat);

    selector.addEventListener("change", event => {
        restoreChat(event.target.value);
    });

    updateConversationSelector();
}

// Update conversation list
function updateConversationSelector() {
    const selector = document.getElementById("conversation-selector");

    if (!selector) return;

    selector.replaceChildren();

    conversations
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .forEach(conversation => {
            const option = document.createElement("option");

            option.value = conversation.id;
            option.textContent = conversation.title;
            option.selected = conversation.id === activeId;

            selector.appendChild(option);
        });
}

// Add message to interface
function addMessageToChat(role, content, index = null) {
    const messageEl = document.createElement("div");
    messageEl.className = `message ${role}-message`;

    const paragraph = document.createElement("p");
    paragraph.textContent = content;

    messageEl.appendChild(paragraph);
    chatMessages.appendChild(messageEl);

    if (typeof index === "number") attachDeleteButton(messageEl, index);

    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Small x on a message that deletes it from the chat and from saved history
function attachDeleteButton(messageEl, index) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "msg-delete";
    button.textContent = "\u00d7";
    button.title = "Delete this message";
    button.setAttribute("aria-label", "Delete this message");

    button.addEventListener("click", () => deleteMessage(messageEl));

    messageEl.appendChild(button);
}

// Delete one message (position is read from the screen, so it stays correct)
function deleteMessage(messageEl) {
    if (isProcessing) return;

    const tagged = Array.from(
        chatMessages.querySelectorAll(".message:has(.msg-delete)")
    );
    const index = tagged.indexOf(messageEl);

    if (index < 0 || index >= chatHistory.length) return;

    chatHistory.splice(index, 1);
    persistConversation();
    renderChat();
}

// Remove every message in this conversation, keep the conversation itself
function clearChat() {
    if (isProcessing || !chatHistory.length) return;

    if (!confirm("Clear all messages in this chat, sir?")) return;

    chatHistory = [];

    const conversation = getActiveChat();

    if (conversation) conversation.title = "New Conversation";

    persistConversation();
    renderChat();
}

// Delete the whole conversation from the history list
function deleteChat() {
    if (isProcessing) return;

    const conversation = getActiveChat();

    if (!conversation) return;

    if (!confirm(`Delete the chat "${conversation.title}", sir? This cannot be undone.`)) return;

    conversations = conversations.filter(c => c.id !== conversation.id);

    if (conversations.length === 0) {
        createNewChat();
        return;
    }

    const next = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)[0];

    restoreChat(next.id);
}

// Input resizing
userInput.addEventListener("input", function () {
    this.style.height = "auto";
    this.style.height = this.scrollHeight + "px";
});

// Enter to send
userInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
});

sendButton.addEventListener("click", sendMessage);

// ============================================================
// PC HELPER (JARVIS 0.5) - runs actions on your own computer
// ============================================================

const HELPER_URL = "http://127.0.0.1:8765";
const HELPER_TOKEN_KEY = "jarvis_helper_token_v1";

// Must match ACTIONS in helper.py. The helper checks again on its side.
const ALLOWED_ACTIONS = new Set([
    "open_calculator", "open_notepad", "open_spotify", "open_claude",
    "open_site", "open_ms_app", "open_app", "type_text", "press_key", "list_apps",
    "set_timer", "cancel_timer",
    "search_google", "search_youtube", "search_spotify",
    "search_amazon", "search_github", "play_youtube",
    "media_play_pause", "media_next", "media_previous",
    "volume_up", "volume_down", "volume_mute"
]);

const ACTION_TAG = /\[\[ACTION:\s*(\{[^\]]*?\})\s*\]\]/g;

// Text to show while streaming: hide the ACTION tag, even a half-typed one
function visibleText(raw) {
    // Hide any "thinking" text some models print before the answer
    const answer = raw
        .replace(/<think>[\s\S]*?<\/think>/g, "")
        .replace(/<think>[\s\S]*$/, "");

    const cut = answer.indexOf("[[");
    let text = cut === -1 ? answer : answer.slice(0, cut);

    if (cut === -1 && text.endsWith("[")) text = text.slice(0, -1);

    return text.trim();
}

// Pull the actions out of the finished reply
function extractActions(raw) {
    const actions = [];

    for (const match of raw.matchAll(ACTION_TAG)) {
        try {
            const parsed = JSON.parse(match[1]);
            const name = String(parsed.action || "");

            if (ALLOWED_ACTIONS.has(name) && actions.length < 2) {
                actions.push({
                    action: name,
                    argument: String(parsed.argument || "").slice(0, 3000)
                });
            }
        } catch (error) {
            console.error("Bad action tag ignored:", match[1]);
        }
    }

    return actions;
}

function getHelperToken() {
    let token = localStorage.getItem(HELPER_TOKEN_KEY);

    if (!token) {
        token = (prompt(
            "Paste the token shown in your JARVIS PC Helper window, sir:"
        ) || "").trim();

        if (token) localStorage.setItem(HELPER_TOKEN_KEY, token);
    }

    return token;
}

function addNote(text, isError) {
    const el = document.createElement("div");
    el.className = "message action-note" + (isError ? " error" : "");
    el.textContent = text;
    chatMessages.appendChild(el);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function runPcAction(item) {
    // Timers run inside this page, not on the PC helper
    if (typeof window.jarvisClientAction === "function" && window.jarvisClientAction(item)) return;

    const token = getHelperToken();

    if (!token) {
        addNote("No helper token entered, so I could not do that.", true);
        return;
    }

    try {
        const response = await fetch(HELPER_URL + "/action", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Jarvis-Token": token
            },
            body: JSON.stringify(item)
        });

        if (response.status === 401) {
            localStorage.removeItem(HELPER_TOKEN_KEY);
            addNote("The helper did not accept that token. I will ask again next time.", true);
            return;
        }

        const result = await response.json();
        addNote(result.message || "Done.", !result.ok);
    } catch (error) {
        console.error("Helper unreachable:", error);
        addNote(
            "I could not reach the PC helper. Is helper.py running on your computer, " +
            "and did you allow this site to connect to it?",
            true
        );
    }
}

async function runPcActions(actions) {
    for (const item of actions) {
        await runPcAction(item);
    }
}

// Send message
async function sendMessage() {
    const message = userInput.value.trim();

    if (!message || isProcessing) return;

    // JARVIS Memory Commands
    const rememberMatch = message.match(/^remember that\s+(.+)$/i);
    const forgetMatch = message.match(/^forget that\s+(.+)$/i);

    if (rememberMatch || forgetMatch) {
        let reply = "";

        if (rememberMatch) {
            const fact = rememberMatch[1].trim();

            rememberFact(fact);
            reply = `I'll remember that, sir: ${fact}`;
        }

        if (forgetMatch) {
            const fact = forgetMatch[1].trim();

            const memories = loadPersonalMemories();
            const updatedMemories = memories.filter(
                memory => normalizeFact(memory) !== normalizeFact(fact)
            );

            savePersonalMemories(updatedMemories);

            reply = updatedMemories.length < memories.length
                ? `I've forgotten that, sir.`
                : `I couldn't find that memory, sir.`;
        }

        chatHistory.push(
            { role: "user", content: message },
            { role: "assistant", content: reply }
        );

        addMessageToChat("user", message, chatHistory.length - 2);
        addMessageToChat("assistant", reply, chatHistory.length - 1);

        userInput.value = "";
        userInput.style.height = "auto";

        persistConversation();
        speak(reply);
        return;
    }

    isProcessing = true;
    refreshOrb();
    userInput.disabled = true;
    sendButton.disabled = true;
    micButton.disabled = true;
    document.getElementById("conversation-selector").disabled = true;
    document.getElementById("new-chat-button").disabled = true;
    document.getElementById("clear-chat-button").disabled = true;
    document.getElementById("delete-chat-button").disabled = true;

    chatHistory.push({
        role: "user",
        content: message
    });

    addMessageToChat("user", message, chatHistory.length - 1);

    userInput.value = "";
    userInput.style.height = "auto";

    persistConversation();

    typingIndicator.classList.add("visible");

    const assistantMessageEl = document.createElement("div");
    assistantMessageEl.className = "message assistant-message";

    const assistantTextEl = document.createElement("p");
    assistantMessageEl.appendChild(assistantTextEl);

    chatMessages.appendChild(assistantMessageEl);

    let responseText = ""; 

    try {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "x-jarvis-password": getPassword()
            },
            body: JSON.stringify({
                messages: chatHistory,
                memories: loadPersonalMemories()
            })
        });

        if (response.status === 401) {
            localStorage.removeItem(PASSWORD_KEY);
            throw new Error("WRONG_PASSWORD");
        }

        if (!response.ok || !response.body) {
            throw new Error("Failed to get response");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let finished = false;

        function processEvents(events) {
            for (const data of events) {
                if (data === "[DONE]") {
                    finished = true;
                    break;
                }

                try {
                    const json = JSON.parse(data);

                    let content = "";

                    if (typeof json.response === "string") {
                        content = json.response;
                    } else if (json.choices?.[0]?.delta?.content) {
                        content = json.choices[0].delta.content;
                    }

                    if (content) {
                        responseText += content;
                        assistantTextEl.textContent = visibleText(responseText);

                        chatMessages.scrollTop =
                            chatMessages.scrollHeight;
                    }
                } catch (error) {
                    console.error("SSE parsing error:", error);
                }
            }
        }

        while (!finished) {
            const { done, value } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const parsed = consumeSseEvents(buffer);

            buffer = parsed.buffer;

            processEvents(parsed.events);
        }

        buffer += decoder.decode();

        if (buffer.trim()) {
            const parsed = consumeSseEvents(buffer + "\n\n");
            processEvents(parsed.events);
        }

        const actions = extractActions(responseText);
        let replyText = visibleText(responseText);

        if (!replyText && actions.length) replyText = "Very good, sir.";

        assistantTextEl.textContent = replyText;

        // "@reply" means: type exactly what is shown in the chat
        const typesReply = actions.some(
            a => a.action === "type_text" && a.argument.trim() === "@reply"
        );

        if (replyText.length > 0) {
            chatHistory.push({
                role: "assistant",
                content: replyText
            });

            attachDeleteButton(assistantMessageEl, chatHistory.length - 1);

            persistConversation();
            speak(typesReply ? "Typing that now, sir." : replyText);
        }

        for (const item of actions) {
            if (item.action === "type_text" && item.argument.trim() === "@reply") {
                item.argument = replyText;
            }
        }

        if (actions.length) {
            await runPcActions(actions);
        }

    } catch (error) {
        console.error("Error:", error);

        assistantTextEl.textContent =
            error.message === "WRONG_PASSWORD"
                ? "That password was not accepted, sir. Send your message again and I will ask for it once more."
                : "Sorry, sir. I encountered an error processing your request.";

    } finally {
        typingIndicator.classList.remove("visible");

        isProcessing = false;
        refreshOrb();
        userInput.disabled = false;
        sendButton.disabled = false;
        micButton.disabled = !SpeechRecognitionAPI;
        document.getElementById("conversation-selector").disabled = false;
        document.getElementById("new-chat-button").disabled = false;
        document.getElementById("clear-chat-button").disabled = false;
        document.getElementById("delete-chat-button").disabled = false;

        userInput.focus();
    }
}

// Process streaming events
function consumeSseEvents(buffer) {
    let normalized = buffer.replace(/\r/g, "");
    const events = [];

    let eventEndIndex;

    while ((eventEndIndex = normalized.indexOf("\n\n")) !== -1) {
        const rawEvent = normalized.slice(0, eventEndIndex);

        normalized = normalized.slice(eventEndIndex + 2);

        const lines = rawEvent.split("\n");

        const dataLines = lines
            .filter(line => line.startsWith("data:"))
            .map(line => line.slice(5).trimStart());

        if (dataLines.length > 0) {
            events.push(dataLines.join("\n"));
        }
    }

    return {
        events,
        buffer: normalized
    };
}

// ============================================================
// VOICE (JARVIS 0.4)
// ============================================================

const VOICE_LANGUAGE = "en-IN"; // change to "en-US" or "en-GB" if you prefer

const micButton = document.getElementById("mic-button");
const voiceToggle = document.getElementById("voice-toggle");
const stopSpeakingButton = document.getElementById("stop-speaking");
const voiceStatus = document.getElementById("voice-status");
const orbLabel = document.getElementById("orb-label");

const SpeechRecognitionAPI =
    window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let isListening = false;
let heardSpeech = false;
let isSpeaking = false;
let speechToken = 0;

// ---------- The orb: idle / listening / thinking / speaking ----------

const ORB_TEXT = {
    idle: "Standing by",
    listening: "Listening",
    thinking: "Thinking",
    speaking: "Speaking"
};

function refreshOrb() {
    const state = isListening
        ? "listening"
        : isProcessing
            ? "thinking"
            : isSpeaking
                ? "speaking"
                : "idle";

    document.body.dataset.state = state;
    orbLabel.textContent = ORB_TEXT[state];
}

// ---------- Speaking ----------

function cleanForSpeech(text) {
    return text
        .replace(/```[\s\S]*?```/g, " (code omitted) ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_#`>~|]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

// Voice settings. Change these to taste.
const PREFERRED_VOICE = "";  // optional: part of a voice name, e.g. "Ryan" or "George"
const VOICE_RATE = 1.0;      // 1 is normal speed
const VOICE_PITCH = 0.9;     // 1 is normal; lower sounds deeper (natural voices may ignore it)

const FEMALE_VOICE = /female|woman|sonia|libby|maisie|hazel|susan|zira|mia|samantha|karen|moira|fiona|kate|serena/i;
const MALE_VOICE = /ryan|thomas|george|daniel|arthur|oliver|james|david|mark|guy|eric|christopher|male/i;

// Pick the best British male voice installed. Falls back to any English voice.
function pickVoice() {
    const english = window.speechSynthesis
        .getVoices()
        .filter(v => v.lang.toLowerCase().startsWith("en"));

    if (PREFERRED_VOICE) {
        const chosen = english.find(v =>
            v.name.toLowerCase().includes(PREFERRED_VOICE.toLowerCase())
        );

        if (chosen) return chosen;
    }

    function score(voice) {
        if (FEMALE_VOICE.test(voice.name)) return -100;

        let points = 0;

        if (voice.lang.toLowerCase().replace("_", "-") === "en-gb") points += 10;
        if (/natural|online/i.test(voice.name)) points += 5;
        if (MALE_VOICE.test(voice.name)) points += 3;

        return points;
    }

    const ranked = english
        .map(voice => ({ voice, points: score(voice) }))
        .sort((x, y) => y.points - x.points);

    return ranked.length ? ranked[0].voice : null;
}

function speak(text) {
    if (!("speechSynthesis" in window) || !voiceToggle.checked) return;

    try {
        speakNow(text);
    } catch (error) {
        // A speech problem should never break the chat
        console.error("Speech error:", error);
    }
}

function speakNow(text) {
    window.speechSynthesis.cancel();

    const cleaned = cleanForSpeech(text);

    if (!cleaned) {
        isSpeaking = false;
        refreshOrb();
        return;
    }

    // Chrome stops long speech, so we read it sentence by sentence
    const sentences = cleaned.match(/[^.!?]+[.!?]*/g) || [cleaned];
    const voice = pickVoice();
    const token = ++speechToken;

    sentences.forEach((sentence, index) => {
        const utterance = new SpeechSynthesisUtterance(sentence.trim());

        if (voice) utterance.voice = voice;
        utterance.rate = VOICE_RATE;
        utterance.pitch = VOICE_PITCH;

        if (index === 0) {
            utterance.onstart = () => {
                if (token !== speechToken) return;
                isSpeaking = true;
                refreshOrb();
            };
        }

        if (index === sentences.length - 1) {
            const finished = () => {
                if (token !== speechToken) return;
                isSpeaking = false;
                refreshOrb();
            };

            utterance.onend = finished;
            utterance.onerror = finished;
        }

        window.speechSynthesis.speak(utterance);
    });
}

function stopSpeaking() {
    speechToken++;
    isSpeaking = false;

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }

    refreshOrb();
}

stopSpeakingButton.addEventListener("click", stopSpeaking);

voiceToggle.addEventListener("change", () => {
    if (!voiceToggle.checked) stopSpeaking();
});

// ---------- Listening ----------

function setListeningUI(listening) {
    isListening = listening;
    micButton.classList.toggle("listening", listening);
    voiceStatus.textContent = "";
    refreshOrb();
}

function setupVoiceInput() {
    if (!SpeechRecognitionAPI) {
        micButton.disabled = true;
        micButton.title = "Voice input needs Chrome or Edge";
        voiceStatus.textContent = "Voice input needs Chrome or Edge.";
        return;
    }

    recognition = new SpeechRecognitionAPI();
    recognition.lang = VOICE_LANGUAGE;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => setListeningUI(true);

    recognition.onresult = event => {
        let transcript = "";

        for (let i = 0; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
        }

        userInput.value = transcript;
        heardSpeech = transcript.trim().length > 0;
    };

    recognition.onerror = event => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            voiceStatus.textContent =
                "Microphone blocked. Click the lock icon in the address bar and allow the microphone.";
        } else if (event.error === "no-speech") {
            voiceStatus.textContent = "I did not hear anything, sir.";
        } else if (event.error !== "aborted") {
            voiceStatus.textContent = "Voice error: " + event.error;
        }
    };

    recognition.onend = () => {
        const errorShown = voiceStatus.textContent;

        setListeningUI(false);
        voiceStatus.textContent = errorShown;

        if (errorShown) {
            // keep the error message visible
            return;
        }

        if (heardSpeech && userInput.value.trim()) {
            sendMessage();
        }
    };
}

micButton.addEventListener("click", () => {
    if (!recognition || isProcessing) return;

    if (isListening) {
        recognition.stop();
        return;
    }

    stopSpeaking(); // so JARVIS does not hear himself
    heardSpeech = false;
    voiceStatus.textContent = "";
    userInput.value = "";

    try {
        recognition.start();
    } catch (error) {
        console.error("Could not start microphone:", error);
    }
});

// Voices load a moment after the page opens
if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
}

setupVoiceInput();

// Initialize JARVIS memory
setupMemoryControls();
loadMemory();
