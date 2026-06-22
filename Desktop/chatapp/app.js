// Global Error Handler for debugging
window.addEventListener('error', (e) => {
    alert('JS Error: ' + e.message + ' at ' + e.filename + ':' + e.lineno);
});
window.addEventListener('unhandledrejection', (e) => {
    alert('Unhandled Rejection: ' + e.reason);
});

// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
    getDatabase,
    ref,
    push,
    onChildAdded,
    onChildChanged,
    onChildRemoved,
    update,
    remove,
    serverTimestamp,
    off,
    set,
    onValue,
    onDisconnect
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

// TODO: Replace with your Firebase project configuration
// Make sure this config includes the "databaseURL" if your project uses Realtime Database outside of the default US region.
const firebaseConfig = {
    apiKey: "AIzaSyDI70w-hhDKZmwCUXU-9p3Bq694K7sbPWs",
    authDomain: "chatapp-f1594.firebaseapp.com",
    projectId: "chatapp-f1594",
    storageBucket: "chatapp-f1594.firebasestorage.app",
    messagingSenderId: "255696076072",
    appId: "1:255696076072:web:da0c64530db3a6a059a41d",
    measurementId: "G-8F2NMV6KK3",
    databaseURL: "https://chatapp-f1594-default-rtdb.firebaseio.com"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// DOM Elements
const loginView = document.getElementById('login-view');
const chatView = document.getElementById('chat-view');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('login-btn');
const loginError = document.getElementById('login-error');
const logoutBtn = document.getElementById('logout-btn');

const chatWithName = document.getElementById('chat-with-name');
const headerAvatar = document.getElementById('header-avatar');
const messagesContainer = document.getElementById('messages-container');
const messageForm = document.getElementById('message-form');
const messageInput = document.getElementById('message-input');

const replyPreviewContainer = document.getElementById('reply-preview-container');
const replyPreviewUser = document.getElementById('reply-preview-user');
const replyPreviewText = document.getElementById('reply-preview-text');
const cancelReplyBtn = document.getElementById('cancel-reply-btn');

const headerStatusDot = document.getElementById('header-status-dot');
const chatStatus = document.getElementById('chat-status');

const voiceRecordBtn = document.getElementById('voice-record-btn');
const recordTimerContainer = document.getElementById('record-timer-container');
const recordTimerText = document.getElementById('record-timer-text');
const cancelRecordBtn = document.getElementById('cancel-record-btn');

// Image upload and lightbox references
const imageAttachBtn = document.getElementById('image-attach-btn');
const imageInputFile = document.getElementById('image-input-file');
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxClose = document.getElementById('lightbox-close');

// View Once references
const viewOnceBtn = document.getElementById('view-once-btn');
const viewOnceModal = document.getElementById('view-once-modal');
const viewOnceClose = document.getElementById('view-once-close');
const viewOnceContent = document.getElementById('view-once-content');
const viewOnceBackBtn = document.getElementById('view-once-back-btn');

// Archive Panel references
const archiveToggleBtn = document.getElementById('archive-toggle-btn');
const archivePanel = document.getElementById('archive-panel');
const archiveCloseBtn = document.getElementById('archive-close-btn');
const archiveList = document.getElementById('archive-list');

// State
let currentUser = null;
let otherUser = null;
let unsubscribe = null;
let replyingTo = null;
let isViewOnce = false;
let archiveListener = null;
let currentViewingMessage = null;

let connectedListener = null;
let statusListener = null;
let typingListener = null;
let typingTimeout = null;

let mediaRecorder = null;
let audioChunks = [];
let recordingInterval = null;
let recordingSeconds = 0;
let isRecording = false;

// Users Map
const users = {
    fayas: { password: "safa", partner: "safa" },
    safa: { password: "fayas", partner: "fayas" }
};

// --- Reply Helper Functions ---
function setReplyState(id, sender, text) {
    replyingTo = { id, sender, text };
    replyPreviewUser.textContent = sender === currentUser ? 'yourself' : (sender.charAt(0).toUpperCase() + sender.slice(1));
    replyPreviewText.textContent = text;
    replyPreviewContainer.classList.remove('hidden');
    messageInput.focus();
}

function clearReplyState() {
    replyingTo = null;
    replyPreviewContainer.classList.add('hidden');
    replyPreviewUser.textContent = '';
    replyPreviewText.textContent = '';
}

cancelReplyBtn.addEventListener('click', clearReplyState);

// --- View Once Helper Functions & Event Listeners ---
function toggleViewOnce() {
    isViewOnce = !isViewOnce;
    if (isViewOnce) {
        viewOnceBtn.classList.add('active');
        messageInput.placeholder = "Type a view-once message...";
    } else {
        viewOnceBtn.classList.remove('active');
        messageInput.placeholder = "Type a message...";
    }
}

function resetViewOnce() {
    isViewOnce = false;
    viewOnceBtn.classList.remove('active');
    messageInput.placeholder = "Type a message...";
}

function openViewOnceModal(data, key) {
    currentViewingMessage = { ...data, key };
    viewOnceContent.innerHTML = '';
    
    if (data.imageUrl) {
        const img = document.createElement('img');
        img.src = data.imageUrl;
        img.classList.add('view-once-image');
        img.alt = "View once image";
        viewOnceContent.appendChild(img);
    } else if (data.audioUrl) {
        const voiceDiv = document.createElement('div');
        voiceDiv.classList.add('view-once-voice');
        
        const audioEl = document.createElement('audio');
        audioEl.src = data.audioUrl;
        audioEl.controls = true;
        audioEl.autoplay = true;
        
        voiceDiv.appendChild(audioEl);
        viewOnceContent.appendChild(voiceDiv);
    } else {
        const textSpan = document.createElement('span');
        textSpan.textContent = data.text;
        textSpan.classList.add('view-once-text');
        viewOnceContent.appendChild(textSpan);
    }
    
    viewOnceModal.classList.add('active');
}

function closeViewOnceModal() {
    if (!viewOnceModal.classList.contains('active')) return;
    
    viewOnceModal.classList.remove('active');
    
    const audios = viewOnceContent.querySelectorAll('audio');
    audios.forEach(a => a.pause());
    viewOnceContent.innerHTML = '';
    
    if (currentViewingMessage) {
        const { key, ...messageData } = currentViewingMessage;
        messageData.opened = true;
        
        set(ref(db, `viewed_messages/${key}`), messageData)
            .then(() => {
                return remove(ref(db, `messages/${key}`));
            })
            .catch(err => {
                console.error("Failed to copy/delete view once message:", err);
            });
            
        currentViewingMessage = null;
    }
}

function openArchivePanel() {
    archiveList.innerHTML = '<div class="archive-empty">Loading archive...</div>';
    archivePanel.classList.add('active');
    
    const archiveRef = ref(db, 'viewed_messages');
    archiveListener = onValue(archiveRef, (snapshot) => {
        archiveList.innerHTML = '';
        const data = snapshot.val();
        if (!data) {
            archiveList.innerHTML = `
                <div class="archive-empty">
                    <svg viewBox="0 0 24 24" width="48" height="48" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="21 8 21 21 3 21 3 8"></polyline>
                        <rect x="1" y="3" width="22" height="5"></rect>
                        <line x1="10" y1="12" x2="14" y2="12"></line>
                    </svg>
                    <span>No archived messages found</span>
                </div>
            `;
            return;
        }
        
        const items = [];
        Object.keys(data).forEach(key => {
            items.push({ key, ...data[key] });
        });
        items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        
        items.forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.classList.add('archive-item');
            
            const meta = document.createElement('div');
            meta.classList.add('archive-item-meta');
            
            const sender = document.createElement('span');
            sender.classList.add('archive-item-sender');
            sender.textContent = item.sender === currentUser ? 'You' : item.sender;
            
            let timeStr = "";
            if (item.timestamp) {
                const date = new Date(item.timestamp);
                timeStr = date.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
            }
            const timeSpan = document.createElement('span');
            timeSpan.classList.add('archive-item-time');
            timeSpan.textContent = timeStr;
            
            meta.appendChild(sender);
            meta.appendChild(timeSpan);
            itemDiv.appendChild(meta);
            
            const body = document.createElement('div');
            body.classList.add('archive-item-body');
            
            if (item.imageUrl) {
                const img = document.createElement('img');
                img.src = item.imageUrl;
                img.classList.add('archive-item-image');
                img.alt = "Archived photo";
                img.addEventListener('click', () => {
                    lightboxImg.src = item.imageUrl;
                    lightboxModal.classList.add('active');
                });
                body.appendChild(img);
            } else if (item.audioUrl) {
                const audio = document.createElement('audio');
                audio.src = item.audioUrl;
                audio.controls = true;
                audio.classList.add('archive-item-audio');
                body.appendChild(audio);
            } else {
                const textSpan = document.createElement('span');
                textSpan.textContent = item.text;
                body.appendChild(textSpan);
            }
            
            itemDiv.appendChild(body);
            archiveList.appendChild(itemDiv);
        });
    }, (error) => {
        console.error("Failed to load archive:", error);
        archiveList.innerHTML = '<div class="archive-empty">Error loading archive messages.</div>';
    });
}

function closeArchivePanel() {
    archivePanel.classList.remove('active');
    if (archiveListener) {
        off(ref(db, 'viewed_messages'), 'value', archiveListener);
        archiveListener = null;
    }
    archiveList.innerHTML = '';
}

viewOnceBtn.addEventListener('click', toggleViewOnce);
viewOnceClose.addEventListener('click', closeViewOnceModal);
viewOnceBackBtn.addEventListener('click', closeViewOnceModal);
viewOnceModal.addEventListener('click', (e) => {
    if (e.target === viewOnceModal) {
        closeViewOnceModal();
    }
});

archiveToggleBtn.addEventListener('click', () => {
    if (archivePanel.classList.contains('active')) {
        closeArchivePanel();
    } else {
        openArchivePanel();
    }
});
archiveCloseBtn.addEventListener('click', closeArchivePanel);
archivePanel.addEventListener('click', (e) => {
    if (e.target === archivePanel) {
        closeArchivePanel();
    }
});

// --- Voice Helper Functions ---
function formatDuration(secs) {
    if (isNaN(secs) || secs === Infinity) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioChunks = [];
        
        let options = { mimeType: 'audio/webm' };
        if (!MediaRecorder.isTypeSupported('audio/webm')) {
            options = { mimeType: 'audio/ogg' };
            if (!MediaRecorder.isTypeSupported('audio/ogg')) {
                options = {}; 
            }
        }

        mediaRecorder = new MediaRecorder(stream, options);
        mediaRecorder.addEventListener('dataavailable', (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        });

        mediaRecorder.addEventListener('stop', async () => {
            stream.getTracks().forEach(track => track.stop());

            if (audioChunks.length === 0) return;

            if (!isRecording) {
                audioChunks = [];
                return;
            }

            const audioBlob = new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
            audioChunks = [];

            // Show loading spinner
            voiceRecordBtn.disabled = true;
            voiceRecordBtn.innerHTML = `
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" style="animation: spin 1s linear infinite;">
                    <line x1="12" y1="2" x2="12" y2="6"></line>
                    <line x1="12" y1="18" x2="12" y2="22"></line>
                    <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
                    <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
                    <line x1="2" y1="12" x2="6" y2="12"></line>
                    <line x1="18" y1="12" x2="22" y2="12"></line>
                    <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
                    <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
                </svg>
            `;

            try {
                // Convert blob to Base64 data URL
                const reader = new FileReader();
                reader.readAsDataURL(audioBlob);
                reader.onloadend = async () => {
                    try {
                        const base64Audio = reader.result;

                        // Send message
                        const messagesRef = ref(db, 'messages');
                        const payload = {
                            sender: currentUser,
                            audioUrl: base64Audio,
                            timestamp: serverTimestamp(),
                            seen: false
                        };

                        if (isViewOnce) {
                            payload.viewOnce = true;
                            payload.opened = false;
                        }

                        // Add reply if present
                        if (replyingTo) {
                            payload.replyTo = {
                                id: replyingTo.id,
                                sender: replyingTo.sender,
                                text: replyingTo.text
                            };
                            clearReplyState();
                        }

                        // Reset typing status
                        if (currentUser) {
                            set(ref(db, `typing/${currentUser}`), false);
                        }

                        await push(messagesRef, payload);
                    } catch (error) {
                        console.error("Audio send error:", error);
                        alert("Failed to send voice message.");
                    } finally {
                        voiceRecordBtn.disabled = false;
                        voiceRecordBtn.innerHTML = `
                            <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                        `;
                        resetRecordingUI();
                        resetViewOnce();
                    }
                };
            } catch (err) {
                console.error("Audio conversion error:", err);
                alert("Failed to process voice message.");
                voiceRecordBtn.disabled = false;
                voiceRecordBtn.innerHTML = `
                    <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
                `;
                resetRecordingUI();
            }
        });

        mediaRecorder.start();
        isRecording = true;

        // Update UI components
        messageInput.style.display = 'none';
        document.getElementById('send-btn').style.display = 'none';
        recordTimerContainer.classList.remove('hidden');
        voiceRecordBtn.classList.add('recording');
        voiceRecordBtn.title = 'Stop and Send';
        voiceRecordBtn.innerHTML = `
            <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="3" fill="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2" ry="2"></rect></svg>
        `;

        // Start Timer
        recordingSeconds = 0;
        recordTimerText.textContent = "0:00";
        recordingInterval = setInterval(() => {
            recordingSeconds++;
            recordTimerText.textContent = formatDuration(recordingSeconds);
        }, 1000);

    } catch (err) {
        console.error("Microphone access error:", err);
        alert("Cannot access microphone. Please enable microphone permissions in your browser.");
    }
}

function stopRecording(send = true) {
    if (!isRecording) return;
    isRecording = send;
    
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
    }
    
    clearInterval(recordingInterval);
    if (!send) {
        resetRecordingUI();
    }
}

function resetRecordingUI() {
    isRecording = false;
    clearInterval(recordingInterval);
    recordTimerContainer.classList.add('hidden');
    messageInput.style.display = 'block';
    document.getElementById('send-btn').style.display = 'flex';
    voiceRecordBtn.classList.remove('recording');
    voiceRecordBtn.title = 'Record Voice';
    voiceRecordBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
    `;
}

voiceRecordBtn.addEventListener('click', () => {
    if (isRecording) {
        stopRecording(true);
    } else {
        startRecording();
    }
});

cancelRecordBtn.addEventListener('click', () => {
    stopRecording(false);
});

// --- Image Attachment & Lightbox Logic ---

// Trigger file picker when image attach button is clicked
imageAttachBtn.addEventListener('click', () => {
    imageInputFile.click();
});

// Handle file selection and compression
imageInputFile.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || !currentUser) return;

    // Reset input so the same file can be selected again
    imageInputFile.value = '';

    // Verify it is an image
    if (!file.type.startsWith('image/')) {
        alert("Please select a valid image file.");
        return;
    }

    // Show visual loading indicator on the attachment button
    const originalBtnHTML = imageAttachBtn.innerHTML;
    imageAttachBtn.disabled = true;
    imageAttachBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" style="animation: spin 1s linear infinite;">
            <line x1="12" y1="2" x2="12" y2="6"></line>
            <line x1="12" y1="18" x2="12" y2="22"></line>
            <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
            <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
            <line x1="2" y1="12" x2="6" y2="12"></line>
            <line x1="18" y1="12" x2="22" y2="12"></line>
            <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
            <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
        </svg>
    `;

    try {
        const compressedBase64 = await compressImage(file, 800, 0.7);

        // Send message to Firebase
        const messagesRef = ref(db, 'messages');
        const payload = {
            sender: currentUser,
            imageUrl: compressedBase64,
            timestamp: serverTimestamp(),
            seen: false
        };

        if (isViewOnce) {
            payload.viewOnce = true;
            payload.opened = false;
        }

        // Add reply if present
        if (replyingTo) {
            payload.replyTo = {
                id: replyingTo.id,
                sender: replyingTo.sender,
                text: replyingTo.text
            };
            clearReplyState();
        }

        // Reset typing status
        set(ref(db, `typing/${currentUser}`), false);

        await push(messagesRef, payload);

    } catch (err) {
        console.error("Image sending failed:", err);
        alert("Failed to send image: " + err.message);
    } finally {
        imageAttachBtn.disabled = false;
        imageAttachBtn.innerHTML = originalBtnHTML;
        resetViewOnce();
    }
});

// Canvas image compression helper
function compressImage(file, maxDimension, quality) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                // Scale dimensions if larger than maxDimension
                if (width > maxDimension || height > maxDimension) {
                    if (width > height) {
                        height = Math.round((height * maxDimension) / width);
                        width = maxDimension;
                    } else {
                        width = Math.round((width * maxDimension) / height);
                        height = maxDimension;
                    }
                }

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Export to JPEG with specified quality (0.0 to 1.0)
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                resolve(dataUrl);
            };
            img.onerror = (err) => reject(new Error("Failed to load image object."));
        };
        reader.onerror = (err) => reject(new Error("Failed to read image file."));
    });
}

// Lightbox Close event handlers
lightboxClose.addEventListener('click', () => {
    lightboxModal.classList.remove('active');
});

lightboxModal.addEventListener('click', (e) => {
    if (e.target === lightboxModal) {
        lightboxModal.classList.remove('active');
    }
});

// --- Authentication ---

loginBtn.addEventListener('click', handleLogin);
passwordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleLogin();
});

function handleLogin() {
    const user = usernameInput.value.trim().toLowerCase();
    const pass = passwordInput.value.trim().toLowerCase();

    if (users[user] && users[user].password === pass) {
        currentUser = user;
        otherUser = users[user].partner;
        loginError.textContent = '';
        localStorage.setItem('chatUser', currentUser);
        showChatView();
    } else {
        loginError.textContent = 'Invalid username or password.';
    }
}

logoutBtn.addEventListener('click', () => {
    if (currentUser) {
        // Set offline/not-typing state in DB before clearing variables
        set(ref(db, `status/${currentUser}`), "offline");
        set(ref(db, `typing/${currentUser}`), false);
    }

    // Unsubscribe database listeners
    if (statusListener) {
        off(ref(db, `status/${otherUser}`), 'value', statusListener);
        statusListener = null;
    }
    if (typingListener) {
        off(ref(db, `typing/${otherUser}`), 'value', typingListener);
        typingListener = null;
    }
    if (connectedListener) {
        off(ref(db, ".info/connected"), 'value', connectedListener);
        connectedListener = null;
    }
    if (typingTimeout) {
        clearTimeout(typingTimeout);
        typingTimeout = null;
    }

    currentUser = null;
    otherUser = null;
    usernameInput.value = '';
    passwordInput.value = '';

    if (unsubscribe) {
        unsubscribe(); // Stop listening to new messages when logged out
        unsubscribe = null;
    }

    clearReplyState();
    localStorage.removeItem('chatUser');

    // Hide archive toggle on logout
    archiveToggleBtn.style.display = 'none';
    closeArchivePanel();

    loginView.classList.add('active');
    chatView.classList.remove('active');
});

function showChatView() {
    loginView.classList.remove('active');
    chatView.classList.add('active');

    chatWithName.textContent = `Chatting with ${otherUser.charAt(0).toUpperCase() + otherUser.slice(1)}`;
    headerAvatar.textContent = otherUser.charAt(0).toUpperCase();

    // Show archive button only for fayas
    if (currentUser === 'fayas') {
        archiveToggleBtn.style.display = 'inline-flex';
    } else {
        archiveToggleBtn.style.display = 'none';
    }

    loadMessages();
    initPresence();
}

// --- Chat Logic ---

// Check if user is already logged in
const savedUser = localStorage.getItem('chatUser');
if (savedUser && users[savedUser]) {
    currentUser = savedUser;
    otherUser = users[savedUser].partner;
    showChatView();
} else {
    // Initial Focus if not logged in
    usernameInput.focus();
}

function loadMessages() {
    messagesContainer.innerHTML = ''; // Clear container

    try {
        const messagesRef = ref(db, 'messages');

        // Listen for new messages being added
        const unsubscribeAdded = onChildAdded(messagesRef, (snapshot) => {
            displayMessage(snapshot.val(), snapshot.key);
            scrollToBottom();
        }, (error) => {
            console.error("Firebase Read Error:", error);
            if (error.message && error.message.includes('permission_denied')) {
                displaySystemMessage("Error: Missing Database Permissions. Did you set the Realtime Database rules to true?");
            } else {
                displaySystemMessage("Error: Could not connect to Firebase.");
            }
        });

        // Listen for changes (e.g. seen status update)
        const unsubscribeChanged = onChildChanged(messagesRef, (snapshot) => {
            const data = snapshot.val();
            const key = snapshot.key;
            if (data.sender === currentUser) {
                const statusSpan = document.getElementById(`status-${key}`);
                if (statusSpan) {
                    updateTickUI(statusSpan, data.seen);
                }
            }
        });

        // Listen for deleted/archived view-once messages
        const unsubscribeRemoved = onChildRemoved(messagesRef, (snapshot) => {
            const key = snapshot.key;
            const wrapper = document.getElementById(`msg-wrapper-${key}`);
            if (wrapper) {
                wrapper.remove();
            }
        });

        unsubscribe = () => {
            unsubscribeAdded();
            unsubscribeChanged();
            unsubscribeRemoved();
        };
    } catch (err) {
        console.error(err);
        displaySystemMessage("Error: Firebase is not configured properly in app.js");
    }
}

function updateTickUI(element, isSeen) {
    if (isSeen === true) {
        element.classList.add('seen');
        element.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="tick-blue" style="display: block;">
                <path d="M3 12l4 4 10-10" />
                <path d="M9 12l4 4 10-10" />
            </svg>
        `;
    } else {
        element.classList.remove('seen');
        element.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="tick-grey" style="display: block;">
                <path d="M5 12l5 5L20 7" />
            </svg>
        `;
    }
}

function displayMessage(data, key) {
    // Only show messages from fayas and safa (just in case)
    if (data.sender !== "fayas" && data.sender !== "safa") return;

    // View Once handling
    if (data.viewOnce === true) {
        if (currentUser && data.sender !== currentUser && data.seen !== true) {
            setTimeout(() => {
                update(ref(db, `messages/${key}`), { seen: true }).catch(err => {
                    console.error("Failed to update seen status for message " + key, err);
                });
            }, 100);
        }

        const wrapper = document.createElement('div');
        wrapper.classList.add('message-wrapper');
        if (data.sender === currentUser) {
            wrapper.classList.add('sent');
        } else {
            wrapper.classList.add('received');
        }
        wrapper.id = `msg-wrapper-${key}`;

        const msgDiv = document.createElement('div');
        msgDiv.classList.add('message', 'view-once');
        if (data.sender === currentUser) {
            msgDiv.classList.add('sent', 'view-once-sent');
        } else {
            msgDiv.classList.add('received', 'view-once-received');
        }
        msgDiv.id = `msg-${key}`;

        const bubbleContent = document.createElement('div');
        bubbleContent.classList.add('view-once-bubble-content');

        const iconSvg = `
            <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" class="view-once-bubble-icon">
                <circle cx="12" cy="12" r="10" stroke-dasharray="3 3"></circle>
                <path d="M11 9h1v6m-2 0h4" stroke-width="2.5"></path>
            </svg>
        `;

        let typeLabel = "Message";
        if (data.imageUrl) typeLabel = "Photo";
        else if (data.audioUrl) typeLabel = "Voice Note";

        const labelSpan = document.createElement('span');
        labelSpan.classList.add('view-once-bubble-text');
        if (data.sender === currentUser) {
            labelSpan.textContent = `View Once ${typeLabel}`;
        } else {
            labelSpan.textContent = `View Once ${typeLabel} (Tap to view)`;
        }

        bubbleContent.innerHTML = iconSvg;
        bubbleContent.appendChild(labelSpan);
        msgDiv.appendChild(bubbleContent);

        const metaContainer = document.createElement('div');
        metaContainer.classList.add('message-meta');
        let timeStr = "";
        if (data.timestamp) {
            const date = new Date(data.timestamp);
            timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } else {
            timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        const timeSpanNode = document.createElement('span');
        timeSpanNode.classList.add('message-time');
        timeSpanNode.textContent = timeStr;
        metaContainer.appendChild(timeSpanNode);

        if (data.sender === currentUser) {
            const statusSpan = document.createElement('span');
            statusSpan.classList.add('message-status');
            statusSpan.id = `status-${key}`;
            updateTickUI(statusSpan, data.seen);
            metaContainer.appendChild(statusSpan);
        }
        msgDiv.appendChild(metaContainer);

        if (data.sender !== currentUser) {
            msgDiv.addEventListener('click', (e) => {
                e.stopPropagation();
                openViewOnceModal(data, key);
            });
        }

        wrapper.appendChild(msgDiv);
        messagesContainer.appendChild(wrapper);
        return;
    }

    // Mark received messages as seen in database (deferred to prevent event interleaving during initial load)
    if (currentUser && data.sender !== currentUser && data.seen !== true) {
        setTimeout(() => {
            update(ref(db, `messages/${key}`), { seen: true }).catch(err => {
                console.error("Failed to update seen status for message " + key, err);
            });
        }, 100);
    }

    // Create message wrapper
    const wrapper = document.createElement('div');
    wrapper.classList.add('message-wrapper');
    if (data.sender === currentUser) {
        wrapper.classList.add('sent');
    } else {
        wrapper.classList.add('received');
    }
    wrapper.id = `msg-wrapper-${key}`;

    // Create message bubble
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message');
    if (data.sender === currentUser) {
        msgDiv.classList.add('sent');
    } else {
        msgDiv.classList.add('received');
    }
    msgDiv.id = `msg-${key}`;

    // If message is a reply, render the quoted section
    if (data.replyTo) {
        const replyPreview = document.createElement('div');
        replyPreview.classList.add('message-reply-preview');
        
        const senderSpan = document.createElement('span');
        senderSpan.classList.add('reply-sender');
        senderSpan.textContent = data.replyTo.sender === currentUser ? 'You' : (data.replyTo.sender.charAt(0).toUpperCase() + data.replyTo.sender.slice(1));
        
        const textSpan = document.createElement('span');
        textSpan.classList.add('reply-text');
        textSpan.textContent = data.replyTo.text;

        replyPreview.appendChild(senderSpan);
        replyPreview.appendChild(textSpan);

        // Click to scroll to and highlight original message
        replyPreview.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent other click logic if any
            const targetMsg = document.getElementById(`msg-${data.replyTo.id}`);
            if (targetMsg) {
                targetMsg.scrollIntoView({ behavior: 'smooth', block: 'center' });
                targetMsg.classList.add('highlight-pulse');
                setTimeout(() => {
                    targetMsg.classList.remove('highlight-pulse');
                }, 1200);
            }
        });

        msgDiv.appendChild(replyPreview);
    }

    // Render text content or custom voice note player
    if (data.audioUrl) {
        const voiceContainer = document.createElement('div');
        voiceContainer.classList.add('voice-message');

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.classList.add('voice-play-btn');
        const PLAY_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
        const PAUSE_SVG = `<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
        playBtn.innerHTML = PLAY_SVG;

        // Avatar container with microphone badge
        const avatarContainer = document.createElement('div');
        avatarContainer.classList.add('voice-avatar-container');
        
        const avatarDiv = document.createElement('div');
        avatarDiv.classList.add('voice-avatar');
        avatarDiv.textContent = data.sender.charAt(0).toUpperCase();
        
        const micBadge = document.createElement('div');
        micBadge.classList.add('voice-mic-badge');
        micBadge.innerHTML = `
            <svg viewBox="0 0 24 24" width="6" height="6" fill="currentColor"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>
        `;
        
        avatarContainer.appendChild(avatarDiv);
        avatarContainer.appendChild(micBadge);

        // Progress Bar
        const progressBar = document.createElement('input');
        progressBar.type = 'range';
        progressBar.classList.add('voice-progress-bar');
        progressBar.value = 0;
        progressBar.min = 0;
        progressBar.max = 100;

        // Duration Span
        const durationSpan = document.createElement('span');
        durationSpan.classList.add('voice-duration');
        durationSpan.textContent = "0:00";

        // Append everything directly for a single-line flow (WhatsApp order: Play, Progress, Duration, Avatar)
        voiceContainer.appendChild(playBtn);
        voiceContainer.appendChild(progressBar);
        voiceContainer.appendChild(durationSpan);
        voiceContainer.appendChild(avatarContainer);

        msgDiv.appendChild(voiceContainer);

        // Audio controls logic
        let audio = null;
        let isPlaying = false;

        playBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // prevent other clicks
            
            if (!audio) {
                audio = new Audio(data.audioUrl);

                audio.addEventListener('timeupdate', () => {
                    if (audio.duration) {
                        const pct = (audio.currentTime / audio.duration) * 100;
                        progressBar.value = pct;
                    }
                    durationSpan.textContent = formatDuration(audio.currentTime);
                });

                audio.addEventListener('loadedmetadata', () => {
                    durationSpan.textContent = formatDuration(audio.duration);
                });

                audio.addEventListener('ended', () => {
                    playBtn.innerHTML = PLAY_SVG;
                    progressBar.value = 0;
                    isPlaying = false;
                    durationSpan.textContent = formatDuration(audio.duration);
                });

                // Read duration initially if already cached
                if (audio.readyState >= 1) {
                    durationSpan.textContent = formatDuration(audio.duration);
                }
            }

            if (isPlaying) {
                audio.pause();
                playBtn.innerHTML = PLAY_SVG;
                isPlaying = false;
            } else {
                audio.play();
                playBtn.innerHTML = PAUSE_SVG;
                isPlaying = true;
            }
        });

        // Seek capability on slider input
        progressBar.addEventListener('input', (e) => {
            if (audio && audio.duration) {
                const newTime = (progressBar.value / 100) * audio.duration;
                audio.currentTime = newTime;
            }
        });

    } else if (data.imageUrl) {
        // Image message content
        const imgNode = document.createElement('img');
        imgNode.classList.add('message-image');
        imgNode.src = data.imageUrl;
        imgNode.alt = "Shared image";
        imgNode.loading = "lazy";

        // Open lightbox on click
        imgNode.addEventListener('click', (e) => {
            e.stopPropagation();
            lightboxImg.src = data.imageUrl;
            lightboxModal.classList.add('active');
        });

        msgDiv.appendChild(imgNode);
    } else {
        // Main text content of the message
        const textSpanNode = document.createElement('span');
        textSpanNode.classList.add('message-text');
        textSpanNode.textContent = data.text;
        msgDiv.appendChild(textSpanNode);
    }

    // Message Metadata (Time and Status Ticks)
    const metaContainer = document.createElement('div');
    metaContainer.classList.add('message-meta');

    // Message Time stamp
    let timeStr = "";
    if (data.timestamp) {
        const date = new Date(data.timestamp);
        timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else {
        timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    const timeSpanNode = document.createElement('span');
    timeSpanNode.classList.add('message-time');
    timeSpanNode.textContent = timeStr;
    metaContainer.appendChild(timeSpanNode);

    // Message Status (Ticks) for sent messages
    if (data.sender === currentUser) {
        const statusSpan = document.createElement('span');
        statusSpan.classList.add('message-status');
        statusSpan.id = `status-${key}`;
        updateTickUI(statusSpan, data.seen);
        metaContainer.appendChild(statusSpan);
    }

    msgDiv.appendChild(metaContainer);

    // Create reply button (hover button)
    const replyBtn = document.createElement('button');
    replyBtn.type = 'button';
    replyBtn.classList.add('reply-action-btn');
    replyBtn.title = 'Reply';
    replyBtn.innerHTML = `
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="9 17 4 12 9 7"></polyline>
            <path d="M20 18v-2a4 4 0 0 0-4-4H4"></path>
        </svg>
    `;

    replyBtn.addEventListener('click', () => {
        let previewText = data.text;
        if (data.imageUrl) previewText = "📷 Photo";
        else if (data.audioUrl) previewText = "🎵 Voice Message";
        setReplyState(key, data.sender, previewText);
    });

    wrapper.appendChild(msgDiv);
    wrapper.appendChild(replyBtn);
    messagesContainer.appendChild(wrapper);
}

function displaySystemMessage(text) {
    const div = document.createElement('div');
    div.classList.add('message');
    div.style.alignSelf = "center";
    div.style.background = "rgba(239, 68, 68, 0.2)";
    div.style.color = "#ef4444";
    div.style.border = "1px solid #ef4444";
    div.style.fontSize = "12px";
    div.textContent = text;
    messagesContainer.appendChild(div);
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

messageForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const text = messageInput.value.trim();
    if (!text || !currentUser) return;

    messageInput.value = '';

    try {
        const messagesRef = ref(db, 'messages');
        const payload = {
            sender: currentUser,
            text: text,
            timestamp: serverTimestamp(),
            seen: false
        };

        if (isViewOnce) {
            payload.viewOnce = true;
            payload.opened = false;
        }

        // Add reply details if replying to a message
        if (replyingTo) {
            payload.replyTo = {
                id: replyingTo.id,
                sender: replyingTo.sender,
                text: replyingTo.text
            };
            clearReplyState();
        }

        // Reset typing indicator immediately upon send
        if (currentUser) {
            const myTypingRef = ref(db, `typing/${currentUser}`);
            set(myTypingRef, false);
            clearTimeout(typingTimeout);
        }

        await push(messagesRef, payload);
        resetViewOnce();
    } catch (error) {
        console.error("Error writing to database: ", error);
        alert("Failed to send message. Check Firebase config and rules.");
    }
});

// --- Presence & Typing Status Realtime Logic ---
function initPresence() {
    if (!currentUser || !otherUser) return;

    // 1. Connection presence monitoring
    const connectedRef = ref(db, ".info/connected");
    const myStatusRef = ref(db, `status/${currentUser}`);
    
    connectedListener = onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            // Set online status in database
            set(myStatusRef, "online").catch(err => {
                console.error("Firebase set status error:", err);
                if (err.message && err.message.includes('permission_denied')) {
                    displaySystemMessage("Database warning: Writing to 'status/' path denied. Have you set your Firebase Realtime Database rules to allow global read/writes?");
                }
            });
            // Set disconnect trigger in database
            onDisconnect(myStatusRef).set("offline").catch(err => {
                console.error("Firebase onDisconnect register error:", err);
            });
        }
    }, (error) => {
        console.error("Connected monitor error:", error);
    });

    // 2. Listen to partner status
    const partnerStatusRef = ref(db, `status/${otherUser}`);
    statusListener = onValue(partnerStatusRef, (snap) => {
        const status = snap.val() || "offline";
        if (status === "online") {
            headerStatusDot.classList.add('online');
            headerStatusDot.classList.remove('offline');
            // Update status text (only if not currently typing)
            if (!chatStatus.classList.contains('typing')) {
                chatStatus.textContent = "Active now";
                chatStatus.className = "chat-status active";
            }
        } else {
            headerStatusDot.classList.add('offline');
            headerStatusDot.classList.remove('online');
            if (!chatStatus.classList.contains('typing')) {
                chatStatus.textContent = "Offline";
                chatStatus.className = "chat-status";
            }
        }
    }, (error) => {
        console.error("Status read error:", error);
        if (error.message && error.message.includes('permission_denied')) {
            displaySystemMessage("Database warning: Reading from 'status/' path denied. Please check your Firebase Database rules.");
        }
    });

    // 3. Listen to partner typing status
    const partnerTypingRef = ref(db, `typing/${otherUser}`);
    typingListener = onValue(partnerTypingRef, (snap) => {
        const isTyping = snap.val() === true;
        if (isTyping) {
            chatStatus.innerHTML = `Typing<span class="typing-dots"><span>.</span><span>.</span><span>.</span></span>`;
            chatStatus.className = "chat-status typing";
        } else {
            // Fall back to active status
            const status = headerStatusDot.classList.contains('online') ? "online" : "offline";
            if (status === "online") {
                chatStatus.textContent = "Active now";
                chatStatus.className = "chat-status active";
            } else {
                chatStatus.textContent = "Offline";
                chatStatus.className = "chat-status";
            }
        }
    }, (error) => {
        console.error("Typing status read error:", error);
    });

    // 4. Set up my typing listener
    messageInput.addEventListener('input', handleTypingInput);
}

function handleTypingInput() {
    if (!currentUser) return;
    const myTypingRef = ref(db, `typing/${currentUser}`);
    
    // Set typing state to true in database
    set(myTypingRef, true).catch(err => {
        console.error("Firebase set typing error:", err);
    });
    
    // Debounce: clear state after 1.5 seconds of inactivity
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        set(myTypingRef, false).catch(err => {
            console.error("Firebase reset typing error:", err);
        });
    }, 1500);
}
