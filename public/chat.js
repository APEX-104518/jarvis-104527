
/**
 * JARVIS 0.1
 * Persistent Conversation Memory
 */

const chatMessages = document.getElementById("chat-messages");
const userInput = document.getElementById("user-input");
const sendButton = document.getElementById("send-button");
const typingIndicator = document.getElementById("typing-indicator");
const STORAGE_KEY = "jarvis_memory_v1";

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
    content: "Hello, APEX. JARVIS online. How may I assist you?"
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

    messages.forEach(message => {
        addMessageToChat(message.role, message.content);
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

// Conversation selector
function setupMemoryControls() {
    const controls = document.createElement("div");

    controls.style.cssText =
        "display:flex;gap:10px;margin-bottom:12px;";

    const selector = document.createElement("select");
    selector.id = "conversation-selector";
    selector.style.cssText =
        "flex:1;padding:10px;border:1px solid #ddd;border-radius:5px;";

    const newButton = document.createElement("button");
    newButton.textContent = "+ New Chat";
    newButton.id = "new-chat-button";
    newButton.style.cssText =
        "padding:10px;border:0;border-radius:5px;cursor:pointer;";

    newButton.addEventListener("click", createNewChat);

    selector.addEventListener("change", event => {
        restoreChat(event.target.value);
    });

    controls.append(selector, newButton);

    chatMessages.parentElement.before(controls);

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
function addMessageToChat(role, content) {
    const messageEl = document.createElement("div");
    messageEl.className = `message ${role}-message`;

    const paragraph = document.createElement("p");
    paragraph.textContent = content;

    messageEl.appendChild(paragraph);
    chatMessages.appendChild(messageEl);

    chatMessages.scrollTop = chatMessages.scrollHeight;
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
            reply = `I'll remember that, APEX: ${fact}`;
        }

        if (forgetMatch) {
            const fact = forgetMatch[1].trim();

            const memories = loadPersonalMemories();
            const updatedMemories = memories.filter(
                memory => normalizeFact(memory) !== normalizeFact(fact)
            );

            savePersonalMemories(updatedMemories);

            reply = updatedMemories.length < memories.length
                ? `I've forgotten that, APEX.`
                : `I couldn't find that memory, APEX.`;
        }

        chatHistory.push(
            { role: "user", content: message },
            { role: "assistant", content: reply }
        );

        addMessageToChat("user", message);
        addMessageToChat("assistant", reply);

        userInput.value = "";
        userInput.style.height = "auto";

        persistConversation();
        return;
    }

    isProcessing = true;
    userInput.disabled = true;
    sendButton.disabled = true;
    document.getElementById("conversation-selector").disabled = true;
    document.getElementById("new-chat-button").disabled = true;

    chatHistory.push({
        role: "user",
        content: message
    });

    addMessageToChat("user", message);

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
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messages: chatHistory,
                memories: loadPersonalMemories()
            })
        });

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
                        assistantTextEl.textContent = responseText;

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

        if (responseText.length > 0) {
            chatHistory.push({
                role: "assistant",
                content: responseText
            });

            persistConversation();
        }

    } catch (error) {
        console.error("Error:", error);

        assistantTextEl.textContent =
            "Sorry, APEX. I encountered an error processing your request.";

    } finally {
        typingIndicator.classList.remove("visible");

        isProcessing = false;
        userInput.disabled = false;
        sendButton.disabled = false;
        document.getElementById("conversation-selector").disabled = false;
        document.getElementById("new-chat-button").disabled = false;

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

// Initialize JARVIS memory
setupMemoryControls();
loadMemory();
