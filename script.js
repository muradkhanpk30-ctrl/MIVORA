
/* =========================================
   MIVORA VERSION 7.0
   Firebase Login + REAL TIME CHAT
   REAL VOICE MESSAGES
========================================= */

/* FIREBASE CONFIG */

const firebaseConfig = {
  apiKey: "AIzaSyAZszubi0Z4Y8BIpihxTWEbNj9Jq2DyfCI",
  authDomain: "mivora-1001a.firebaseapp.com",
  databaseURL: "https://mivora-1001a-default-rtdb.firebaseio.com",
  projectId: "mivora-1001a",
  storageBucket: "mivora-1001a.firebasestorage.app",
  messagingSenderId: "389121856409",
  appId: "1:389121856409:web:07a5c61fe47ce111d8f908",
  measurementId: "G-MPS8VLT1HF"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.database();

/* STORAGE */

const STORAGE_KEY = "mivora_data_v7";

const defaultData = {
  contacts: [],
  statuses: [],
  calls: [],
  theme: "dark"
};

let savedData;

try {
  const oldData = JSON.parse(
    localStorage.getItem(STORAGE_KEY) ||
    localStorage.getItem("mivora_data_v6") ||
    localStorage.getItem("mivora_data_v5") ||
    "{}"
  );

  savedData = {
    ...defaultData,
    ...oldData
  };
} catch (error) {
  savedData = { ...defaultData };
}

/* APP STATE */

let currentUser = null;
let currentProfile = null;
let activeContact = null;
let activeChatId = null;

let inboxListener = null;
let inboxRef = null;

let messageListener = null;
let activeMessagesRef = null;

/* VOICE STATE */

let voiceRecorder = null;
let voiceChunks = [];
let voiceStream = null;
let voiceURL = null;
let voiceBlob = null;
let voiceStartedAt = 0;
let voiceDurationSeconds = 0;
let voiceDurationTimer = null;

const MAX_VOICE_SECONDS = 15;
const MAX_VOICE_BYTES = 130000;

/* HELPERS */

function el(id) {
  return document.getElementById(id);
}

function saveData() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(savedData)
  );
}

function setText(id, value) {
  const item = el(id);

  if (item) {
    item.textContent = value;
  }
}

function notify(message) {
  alert(message);
}

function connect(id, event, callback) {
  const item = el(id);

  if (item) {
    item.addEventListener(event, callback);
  }
}

/* GOOGLE LOGIN */

async function googleLogin() {
  try {
    setText("loginMessage", "Opening Google Login...");

    const provider =
      new firebase.auth.GoogleAuthProvider();

    await auth.signInWithRedirect(provider);

  } catch (error) {
    console.error(error);
    setText("loginMessage", error.message);
  }
}

/* USER PROFILE */

async function createProfile(user) {
  const ref = db.ref("users/" + user.uid);

  const snapshot = await ref.once("value");
  const old = snapshot.val() || {};

  currentProfile = {
    name: (
      old.name ||
      user.displayName ||
      "MIVORA User"
    ).substring(0, 40),

    mivoraId:
      old.mivoraId ||
      ("MV" + user.uid
        .replace(/[^a-zA-Z0-9]/g, "")
        .substring(0, 12)
        .toUpperCase())
  };

  await ref.set(currentProfile);
}

function updateProfileDisplay() {
  if (!currentProfile) return;

  setText(
    "profileDisplayName",
    currentProfile.name
  );

  setText(
    "profileDisplayPhone",
    "MIVORA ID: " + currentProfile.mivoraId
  );

  setText(
    "profileAvatar",
    currentProfile.name.charAt(0).toUpperCase()
  );
}

/* LOGIN STATE */

async function handleLogin(user) {
  try {
    currentUser = user;

    await createProfile(user);

    const loginScreen = el("loginScreen");
    const appScreen = el("appScreen");
    const bottomNav = el("bottomNav");

    if (loginScreen) loginScreen.hidden = true;
    if (appScreen) appScreen.hidden = false;
    if (bottomNav) bottomNav.hidden = false;

    updateProfileDisplay();
    applyTheme();

    listenToInbox();
    showScreen("homeScreen");

  } catch (error) {
    console.error(error);

    setText(
      "loginMessage",
      "Profile error: " + error.message
    );
  }
}

auth.onAuthStateChanged(user => {
  if (user) {
    handleLogin(user);
  } else {
    if (inboxRef && inboxListener) {
      inboxRef.off("value", inboxListener);
    }

    if (activeMessagesRef && messageListener) {
      activeMessagesRef.off(
        "value",
        messageListener
      );
    }

    currentUser = null;
    currentProfile = null;
    activeContact = null;
    activeChatId = null;

    inboxRef = null;
    inboxListener = null;

    activeMessagesRef = null;
    messageListener = null;

    const loginScreen = el("loginScreen");
    const appScreen = el("appScreen");
    const bottomNav = el("bottomNav");

    if (loginScreen) loginScreen.hidden = false;
    if (appScreen) appScreen.hidden = true;
    if (bottomNav) bottomNav.hidden = true;
  }
});

/* NAVIGATION */

function showScreen(id) {
  const screens = [
    "homeScreen",
    "contactsScreen",
    "addContactScreen",
    "statusScreen",
    "chatScreen",
    "callsScreen",
    "callDetailsScreen",
    "settingsScreen",
    "settingsDetailScreen",
    "backupScreen"
  ];

  screens.forEach(screenId => {
    const screen = el(screenId);

    if (screen) {
      screen.classList.toggle(
        "hidden",
        screenId !== id
      );
    }
  });

  const mainTabs = [
    "homeScreen",
    "contactsScreen",
    "statusScreen",
    "callsScreen",
    "settingsScreen"
  ];

  const nav = el("bottomNav");

  if (nav) {
    nav.hidden = !mainTabs.includes(id);
  }

  if (id === "homeScreen") renderChats();
  if (id === "contactsScreen") renderContacts();
  if (id === "statusScreen") renderStatuses();
  if (id === "callsScreen") renderCalls();
}

window.showScreen = showScreen;

/* ADD CONTACT */

function prepareAddContact() {
  const nameInput = el("newContactName");
  const phoneInput = el("newContactPhone");

  if (nameInput) nameInput.hidden = true;
  if (phoneInput) phoneInput.hidden = true;

  const screen = el("addContactScreen");
  if (!screen) return;

  const heading = screen.querySelector("h2");
  if (!heading) return;

  let info = el("oldContactInfo");

  if (!info) {
    info = document.createElement("p");
    info.id = "oldContactInfo";

    info.textContent =
      "Find registered MIVORA users using their MIVORA ID.";

    heading.insertAdjacentElement(
      "afterend",
      info
    );
  }

  let input = el("newContactMivoraId");

  if (!input) {
    input = document.createElement("input");
    input.id = "newContactMivoraId";
    input.placeholder = "Enter MIVORA ID";
    input.autocomplete = "off";

    info.insertAdjacentElement(
      "afterend",
      input
    );
  }

  input.value = "";

  showScreen("addContactScreen");
}

/* SEARCH USER */

async function searchMivoraUser(id) {
  if (!currentUser) {
    notify("Please login first.");
    return null;
  }

  const cleanId = id.trim().toUpperCase();

  if (!cleanId) {
    notify("Please enter a MIVORA ID.");
    return null;
  }

  try {
    const snapshot = await db.ref("users")
      .orderByChild("mivoraId")
      .equalTo(cleanId)
      .once("value");

    let found = null;

    snapshot.forEach(child => {
      if (child.key !== currentUser.uid) {
        found = {
          uid: child.key,
          name: child.val().name,
          mivoraId: child.val().mivoraId
        };
      }
    });

    if (!found) {
      notify("User not found. Check their MIVORA ID.");
    }

    return found;

  } catch (error) {
    console.error(error);
    notify("Search error: " + error.message);
    return null;
  }
}

/* SAVE CONTACT */

async function saveNewContact() {
  const input = el("newContactMivoraId");
  if (!input) return;

  const user = await searchMivoraUser(input.value);
  if (!user) return;

  const exists = savedData.contacts.some(
    contact => contact.uid === user.uid
  );

  if (exists) {
    notify("This contact is already added.");
    return;
  }

  savedData.contacts.push(user);
  saveData();

  notify(user.name + " added successfully!");

  renderContacts();
  showScreen("contactsScreen");
}

/* CHAT ID */

function getChatId(uid1, uid2) {
  return [uid1, uid2].sort().join("_");
}

/* OPEN REAL CHAT */

async function openChat(contact) {
  if (!currentUser || !contact || !contact.uid) {
    return;
  }

  activeContact = contact;

  activeChatId = getChatId(
    currentUser.uid,
    contact.uid
  );

  try {
    const membersRef = db.ref(
      "chats/" + activeChatId + "/members"
    );

    const snapshot = await membersRef.once("value");

    if (!snapshot.exists()) {
      const members = {};

      members[currentUser.uid] = true;
      members[contact.uid] = true;

      await membersRef.set(members);

    } else {
      const members = snapshot.val();

      if (
        !members ||
        members[currentUser.uid] !== true ||
        members[contact.uid] !== true
      ) {
        throw new Error(
          "Chat membership could not be verified."
        );
      }
    }

    const myIndex = {
      peerUid: contact.uid,
      peerName: contact.name,
      updatedAt: Date.now()
    };

    const theirIndex = {
      peerUid: currentUser.uid,
      peerName: currentProfile.name,
      updatedAt: Date.now()
    };

    await db.ref(
      "userChats/" +
      currentUser.uid +
      "/" +
      activeChatId
    ).set(myIndex);

    await db.ref(
      "userChats/" +
      contact.uid +
      "/" +
      activeChatId
    ).set(theirIndex);

    setText("chatTitle", contact.name);

    showScreen("chatScreen");

    listenToMessages();

  } catch (error) {
    console.error(error);
    notify("Chat error: " + error.message);
  }
}

/* REAL-TIME INBOX */

function listenToInbox() {
  if (!currentUser) return;

  if (inboxRef && inboxListener) {
    inboxRef.off("value", inboxListener);
  }

  inboxRef = db.ref(
    "userChats/" + currentUser.uid
  );

  inboxListener = async snapshot => {
    const jobs = [];

    snapshot.forEach(child => {
      const data = child.val();

      if (!data || !data.peerUid) return;

      jobs.push(
        db.ref("users/" + data.peerUid)
          .once("value")
          .then(profileSnapshot => {
            const profile = profileSnapshot.val();
            if (!profile) return;

            const contact = {
              uid: data.peerUid,
              name: profile.name,
              mivoraId: profile.mivoraId
            };

            const index =
              savedData.contacts.findIndex(
                item => item.uid === contact.uid
              );

            if (index === -1) {
              savedData.contacts.push(contact);
            } else {
              savedData.contacts[index] = contact;
            }
          })
          .catch(console.error)
      );
    });

    await Promise.all(jobs);

    saveData();
    renderChats();
    renderContacts();
  };

  inboxRef.on(
    "value",
    inboxListener,
    error => {
      console.error(error);
      notify("Inbox error: " + error.message);
    }
  );
}

/* REAL-TIME TEXT + VOICE MESSAGES */

function listenToMessages() {
  if (!activeChatId) return;

  if (activeMessagesRef && messageListener) {
    activeMessagesRef.off(
      "value",
      messageListener
    );
  }

  activeMessagesRef = db.ref(
    "chats/" + activeChatId + "/messages"
  );

  messageListener = snapshot => {
    const box = el("messages");
    if (!box) return;

    box.innerHTML = "";

    if (!snapshot.exists()) {
      box.textContent =
        "No messages yet. Send your first message!";

      return;
    }

    snapshot.forEach(child => {
      const message = child.val();

      const item = document.createElement("div");
      item.className = "message";

      const sender = document.createElement("strong");

      sender.textContent =
        message.senderId === currentUser.uid
          ? "You: "
          : (message.senderName ||
             activeContact.name) + ": ";

      item.appendChild(sender);

      if (
        message.type === "voice" &&
        message.audioData
      ) {
        const label = document.createElement("p");
        label.textContent =
          "🎙️ Voice Message (" +
          (message.duration || 0) +
          " sec)";

        const player = document.createElement("audio");
        player.controls = true;
        player.preload = "none";

        player.src =
          "data:" +
          message.mimeType +
          ";base64," +
          message.audioData;

        item.append(label, player);

      } else {
        const content = document.createElement("span");
        content.textContent = message.text || "";
        item.appendChild(content);
      }

      box.appendChild(item);
    });

    box.scrollTop = box.scrollHeight;
  };

  activeMessagesRef.on(
    "value",
    messageListener,
    error => {
      console.error(error);
      notify("Message loading error: " + error.message);
    }
  );
}

/* SEND TEXT MESSAGE */

async function sendMessage() {
  if (
    !activeChatId ||
    !activeContact ||
    !currentUser
  ) {
    notify("Open a chat first.");
    return;
  }

  const input = el("messageInput");
  if (!input) return;

  const value = input.value.trim();

  if (!value) return;

  if (value.length > 4000) {
    notify("Message is too long.");
    return;
  }

  try {
    const messageRef = db.ref(
      "chats/" + activeChatId + "/messages"
    ).push();

    await messageRef.set({
      senderId: currentUser.uid,
      senderName: currentProfile.name,
      text: value,
      createdAt:
        firebase.database.ServerValue.TIMESTAMP
    });

    await db.ref(
      "userChats/" +
      currentUser.uid +
      "/" +
      activeChatId
    ).update({
      updatedAt: Date.now()
    });

    await db.ref(
      "userChats/" +
      activeContact.uid +
      "/" +
      activeChatId
    ).update({
      updatedAt: Date.now()
    });

    input.value = "";

  } catch (error) {
    console.error(error);
    notify("Message could not be sent: " + error.message);
  }
}

/* RENDER CONTACTS */

function renderContacts() {
  const list = el("contactsList");
  if (!list) return;

  list.innerHTML = "";

  if (!savedData.contacts.length) {
    list.textContent = "No contacts yet.";
    return;
  }

  savedData.contacts.forEach(contact => {
    const item = document.createElement("div");
    item.className = "contact-item";

    const name = document.createElement("h3");
    name.textContent = contact.name;

    const id = document.createElement("p");
    id.textContent = contact.mivoraId || "";

    const button = document.createElement("button");
    button.textContent = "Open Chat";
    button.onclick = () => openChat(contact);

    item.append(name, id, button);
    list.appendChild(item);
  });
}

/* RENDER CHATS */

function renderChats() {
  const list = el("chatList");
  if (!list) return;

  list.innerHTML = "";

  if (!savedData.contacts.length) {
    list.textContent =
      "No chats yet. Add a contact first.";

    return;
  }

  savedData.contacts.forEach(contact => {
    const item = document.createElement("div");
    item.className = "chat-item";

    const name = document.createElement("h3");
    name.textContent = contact.name;

    const button = document.createElement("button");
    button.textContent = "Open Chat";
    button.onclick = () => openChat(contact);

    item.append(name, button);
    list.appendChild(item);
  });
}

/* STATUS - LOCAL DEMO */

function renderStatuses() {
  const list = el("statusList");
  if (!list) return;

  list.innerHTML = "";

  if (!savedData.statuses.length) {
    list.textContent = "No statuses yet.";
    return;
  }

  savedData.statuses.forEach(status => {
    const item = document.createElement("div");
    item.className = "status-item";
    item.textContent = status.text;
    list.appendChild(item);
  });
}

function publishStatus() {
  const input = el("statusText");
  if (!input) return;

  const value = input.value.trim();
  if (!value) return;

  savedData.statuses.unshift({
    text: value,
    time: Date.now()
  });

  saveData();
  input.value = "";

  const composer = el("statusComposer");
  if (composer) composer.hidden = true;

  renderStatuses();
}

/* CALLS - DEMO */

function renderCalls() {
  const list = el("callHistory");
  if (!list) return;

  list.innerHTML = "";

  if (!savedData.calls.length) {
    list.textContent = "No calls yet.";
    return;
  }

  savedData.calls.forEach(call => {
    const item = document.createElement("div");
    item.className = "call-item";
    item.textContent = call.type + " - " + call.name;
    list.appendChild(item);
  });
}

function startDemoCall(type) {
  const name = activeContact
    ? activeContact.name
    : "Demo Contact";

  savedData.calls.unshift({
    type,
    name,
    time: Date.now()
  });

  saveData();

  setText("callTypeText", type + " Call");
  setText("callContactName", name);

  showScreen("callDetailsScreen");
}

/* PROFILE SETTINGS */

function openProfileSettings() {
  if (!currentProfile) return;

  const content = el("settingsDetailContent");
  if (!content) return;

  content.innerHTML = `
    <div class="detail-card">
      <h3>My Profile</h3>
      <p>Profile Name</p>
      <input id="editProfileName" maxlength="40">
      <p>Your MIVORA ID</p>
      <p id="profileIdText"></p>
      <button id="saveProfileButton">Save Profile</button>
    </div>
  `;

  el("editProfileName").value = currentProfile.name;

  setText("profileIdText", currentProfile.mivoraId);
  setText("detailTitle", "My Profile");

  showScreen("settingsDetailScreen");
}

async function saveProfile() {
  if (!currentUser) return;

  const input = el("editProfileName");
  if (!input) return;

  const name = input.value.trim();

  if (!name || name.length > 40) {
    notify("Enter a valid name.");
    return;
  }

  try {
    const profile = {
      name,
      mivoraId: currentProfile.mivoraId
    };

    await db.ref(
      "users/" + currentUser.uid
    ).set(profile);

    currentProfile = profile;
    updateProfileDisplay();

    notify("Profile updated!");
    showScreen("settingsScreen");

  } catch (error) {
    notify("Profile error: " + error.message);
  }
}

/* SETTINGS */

function openSimpleSetting(title, message) {
  setText("detailTitle", title);

  const content = el("settingsDetailContent");

  if (content) {
    content.textContent = message;
  }

  showScreen("settingsDetailScreen");
}

function applyTheme() {
  document.body.classList.toggle(
    "light-theme",
    savedData.theme === "light"
  );

  const toggle = el("themeToggle");

  if (toggle) {
    toggle.checked = savedData.theme === "dark";
  }
}

function changeTheme() {
  const toggle = el("themeToggle");
  if (!toggle) return;

  savedData.theme =
    toggle.checked ? "dark" : "light";

  saveData();
  applyTheme();
}

/* BACKUP */

function createBackup() {
  const input = el("backupText");
  if (!input) return;

  input.value = JSON.stringify(
    savedData,
    null,
    2
  );

  setText("backupMessage", "Backup created.");
}

function downloadBackup() {
  createBackup();

  const blob = new Blob(
    [JSON.stringify(savedData, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "mivora-backup.json";
  link.click();

  URL.revokeObjectURL(url);
}

function copyBackup() {
  const input = el("backupText");

  if (!input || !input.value) {
    notify("Create a backup first.");
    return;
  }

  navigator.clipboard.writeText(input.value)
    .then(() => notify("Backup copied."))
    .catch(() => notify("Please copy manually."));
}

function restoreBackupText() {
  try {
    const input = el("restoreText");
    if (!input) return;

    const data = JSON.parse(input.value);

    savedData = {
      ...defaultData,
      ...data
    };

    saveData();
    notify("Backup restored.");
    showScreen("homeScreen");

  } catch (error) {
    notify("Invalid backup data.");
  }
}

function restoreBackupFile(file) {
  if (!file) return;

  const reader = new FileReader();

  reader.onload =() => {
     try {
      savedData = {
        ...defaultData,
        ...JSON.parse(reader.result)
      };

      saveData();
      notify("Backup restored.");
      showScreen("homeScreen");

    } catch (error) {
      notify("Invalid backup file.");
    }
  };

  reader.readAsText(file);
}

/* SEARCH FILTER */

function filterList(inputId, itemClass) {
  const input = el(inputId);
  if (!input) return;

  const query = input.value.toLowerCase();

  document.querySelectorAll(
    "." + itemClass
  ).forEach(item => {
    item.style.display =
      item.textContent.toLowerCase().includes(query)
        ? ""
        : "none";
  });
}

/* =========================================
   VOICE RECORDER UI
========================================= */

function createVoiceRecorderUI() {
  const chat = el("chatScreen");

  if (!chat || el("voiceRecorderBox")) return;

  const box = document.createElement("div");
  box.id = "voiceRecorderBox";

  box.innerHTML = `
    <hr>
    <h3>🎙️ Voice Message</h3>

    <button id="startVoiceButton" type="button">
      Start Recording
    </button>

    <button id="stopVoiceButton" type="button" disabled>
      Stop Recording
    </button>

    <button id="sendVoiceButton" type="button" disabled>
      Send Voice Message
    </button>

    <p id="voiceStatus">Ready to record</p>

    <audio id="voicePlayback" controls hidden></audio>
  `;

  chat.appendChild(box);

  connect(
    "startVoiceButton",
    "click",
    startVoiceRecording
  );

  connect(
    "stopVoiceButton",
    "click",
    stopVoiceRecording
  );

  connect(
    "sendVoiceButton",
    "click",
    sendVoiceMessage
  );
}

/* START VOICE RECORDING */

async function startVoiceRecording() {
  try {
    if (!currentUser || !activeChatId) {
      notify("Open a chat first.");
      return;
    }

    if (
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      throw new Error(
        "Open MIVORA using HTTPS in Chrome."
      );
    }

    if (typeof MediaRecorder === "undefined") {
      throw new Error(
        "Voice recording is not supported by this browser."
      );
    }

    if (voiceRecorder &&
        voiceRecorder.state === "recording") {
      return;
    }

    voiceBlob = null;
    voiceChunks = [];
    voiceDurationSeconds = 0;

    if (voiceURL) {
      URL.revokeObjectURL(voiceURL);
      voiceURL = null;
    }

    const oldPlayer = el("voicePlayback");

    if (oldPlayer) {
      oldPlayer.pause();
      oldPlayer.removeAttribute("src");
      oldPlayer.hidden = true;
    }

    voiceStream =
      await navigator.mediaDevices.getUserMedia({
        audio: true
      });

    let mimeType = "";

    if (
      MediaRecorder.isTypeSupported(
        "audio/webm;codecs=opus"
      )
    ) {
      mimeType = "audio/webm;codecs=opus";
    } else if (
      MediaRecorder.isTypeSupported("audio/webm")
    ) {
      mimeType = "audio/webm";
    }

    voiceRecorder = mimeType
      ? new MediaRecorder(voiceStream, {
          mimeType
        })
      : new MediaRecorder(voiceStream);

    voiceRecorder.ondataavailable = event => {
      if (event.data && event.data.size > 0) {
        voiceChunks.push(event.data);
      }
    };

    voiceRecorder.onstop = () => {
      clearInterval(voiceDurationTimer);

      const elapsed = Math.ceil(
        (Date.now() - voiceStartedAt) / 1000
      );

      voiceDurationSeconds = Math.min(
        MAX_VOICE_SECONDS,
        Math.max(1, elapsed)
      );

      const blob = new Blob(
        voiceChunks,
        {
          type:
            voiceRecorder.mimeType ||
            "audio/webm"
        }
      );

      if (voiceStream) {
        voiceStream.getTracks().forEach(track => {
          track.stop();
        });
      }

      voiceStream = null;

      const startButton = el("startVoiceButton");
      const stopButton = el("stopVoiceButton");
      const sendButton = el("sendVoiceButton");

      if (startButton) startButton.disabled = false;
      if (stopButton) stopButton.disabled = true;

      if (blob.size > MAX_VOICE_BYTES) {
        voiceBlob = null;

        if (sendButton) sendButton.disabled = true;

        setText(
          "voiceStatus",
          "Recording too large. Please record a shorter message."
        );

        voiceChunks = [];
        return;
      }

      voiceBlob = blob;

      if (voiceURL) {
        URL.revokeObjectURL(voiceURL);
      }

      voiceURL = URL.createObjectURL(blob);

      const player = el("voicePlayback");

      if (player) {
        player.src = voiceURL;
        player.hidden = false;
      }

      if (sendButton) sendButton.disabled = false;

      setText(
        "voiceStatus",
        "Ready! " +
        voiceDurationSeconds +
        " seconds. Listen or send."
      );
    };

    voiceStartedAt = Date.now();

    voiceRecorder.start();

    const startButton = el("startVoiceButton");
    const stopButton = el("stopVoiceButton");
    const sendButton = el("sendVoiceButton");

    if (startButton) startButton.disabled = true;
    if (stopButton) stopButton.disabled = false;
    if (sendButton) sendButton.disabled = true;

    setText("voiceStatus", "Recording... 0 seconds");

    voiceDurationTimer = setInterval(() => {
      const seconds = Math.floor(
        (Date.now() - voiceStartedAt) / 1000
      );

      setText(
        "voiceStatus",
        "Recording... " + seconds + " seconds"
      );

      if (seconds >= MAX_VOICE_SECONDS) {
        stopVoiceRecording();
      }
    }, 500);

  } catch (error) {
    console.error(error);

    clearInterval(voiceDurationTimer);

    if (voiceStream) {
      voiceStream.getTracks().forEach(track => {
        track.stop();
      });

      voiceStream = null;
    }

    notify("Microphone error: " + error.message);
  }
}

/* STOP VOICE RECORDING */

function stopVoiceRecording() {
  clearInterval(voiceDurationTimer);

  if (
    voiceRecorder &&
    voiceRecorder.state === "recording"
  ) {
    voiceRecorder.stop();
  }

  const stopButton = el("stopVoiceButton");

  if (stopButton) {
    stopButton.disabled = true;
  }
}

/* SEND VOICE MESSAGE */

async function sendVoiceMessage() {
  if (
    !currentUser ||
    !activeChatId ||
    !activeContact
  ) {
    notify("Open a chat first.");
    return;
  }

  if (!voiceBlob) {
    notify("Please record a voice message first.");
    return;
  }

  if (voiceBlob.size > MAX_VOICE_BYTES) {
    notify("Voice message is too large.");
    return;
  }

  const sendButton = el("sendVoiceButton");

  if (sendButton) {
    sendButton.disabled = true;
  }

  setText("voiceStatus", "Sending voice message...");

  try {
    const audioData = await new Promise(
      (resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
          const result = String(reader.result);
          const base64 = result.split(",")[1];

          if (!base64) {
            reject(new Error("Audio conversion failed."));
            return;
          }

          resolve(base64);
        };

        reader.onerror = () => {
          reject(new Error("Could not read audio."));
        };

        reader.readAsDataURL(voiceBlob);
      }
    );

    if (audioData.length > 180000) {
      throw new Error(
        "Audio is too large for the current database rule."
      );
    }

    const messageRef = db.ref(
      "chats/" + activeChatId + "/messages"
    ).push();

    await messageRef.set({
      senderId: currentUser.uid,
      senderName: currentProfile.name,
      type: "voice",
      audioData: audioData,
      mimeType: voiceBlob.type || "audio/webm",
      duration: voiceDurationSeconds,
      createdAt:
        firebase.database.ServerValue.TIMESTAMP
    });

    await db.ref(
      "userChats/" +
      currentUser.uid +
      "/" +
      activeChatId
    ).update({
      updatedAt: Date.now()
    });

    await db.ref(
      "userChats/" +
      activeContact.uid +
      "/" +
      activeChatId
    ).update({
      updatedAt: Date.now()
    });

    voiceBlob = null;
    voiceChunks = [];

    if (voiceURL) {
      URL.revokeObjectURL(voiceURL);
      voiceURL = null;
    }

    const player = el("voicePlayback");

    if (player) {
      player.pause();
      player.removeAttribute("src");
      player.hidden = true;
    }

    setText(
      "voiceStatus",
      "Voice Message sent successfully!"
    );

    notify("Voice Message sent!");

  } catch (error) {
    console.error(error);

    notify(
      "Voice Message failed: " + error.message
    );

    if (sendButton && voiceBlob) {
      sendButton.disabled = false;
    }

    setText(
      "voiceStatus",
      "Sending failed. You can try again."
    );
  }
}

/* =========================================
   BUTTON CONNECTIONS
========================================= */

function initializeUI() {
  connect(
    "googleLoginButton",
    "click",
    googleLogin
  );

  connect(
    "phoneLoginButton",
    "click",
    () => {
      const box = el("phoneLoginBox");

      if (box) {
        box.hidden = !box.hidden;
      }
    }
  );

  connect(
    "addContactButton",
    "click",
    prepareAddContact
  );

  connect(
    "saveContactButton",
    "click",
    saveNewContact
  );

  connect(
    "cancelContactButton",
    "click",
    () => showScreen("contactsScreen")
  );

  connect(
    "sendMessageButton",
    "click",
    sendMessage
  );

  createVoiceRecorderUI();

  connect(
    "messageInput",
    "keydown",
    event => {
      if (event.key === "Enter") {
        sendMessage();
      }
    }
  );

  connect(
    "backFromChat",
    "click",
    () => showScreen("homeScreen")
  );

  connect(
    "addStatusButton",
    "click",
    () => {
      const composer = el("statusComposer");

      if (composer) composer.hidden = false;
    }
  );

  connect(
    "publishStatusButton",
    "click",
    publishStatus
  );

  connect(
    "audioCallButton",
    "click",
    () => startDemoCall("Audio")
  );

  connect(
    "videoCallButton",
    "click",
    () => startDemoCall("Video")
  );

  connect(
    "endCallButton",
    "click",
    () => showScreen("callsScreen")
  );

  connect(
    "profileSetting",
    "click",
    openProfileSettings
  );

  document.addEventListener("click", event => {
    if (event.target.id === "saveProfileButton") {
      saveProfile();
    }
  });

  connect(
    "backFromSettings",
    "click",
    () => showScreen("settingsScreen")
  );

  connect(
    "accountSetting",
    "click",
    () => {
      openSimpleSetting(
        "Account",
        "Your account uses Google Login."
      );
    }
  );

  connect(
    "privacySetting",
    "click",
    () => {
      openSimpleSetting(
        "Privacy",
        "Your account is connected to Google."
      );
    }
  );

  connect(
    "notificationSetting",
    "click",
    () => {
      openSimpleSetting(
        "Notifications",
        "Notification settings will be added later."
      );
    }
  );

  connect(
    "aboutSetting",
    "click",
    () => {
      openSimpleSetting(
        "About MIVORA",
        "MIVORA messaging app project."
      );
    }
  );

  connect(
    "themeToggle",
    "change",
    changeTheme
  );

  connect(
    "backupButton",
    "click",
    downloadBackup
  );

  connect(
    "copyBackupButton",
    "click",
    copyBackup
  );

  connect(
    "restoreNowButton",
    "click",
    restoreBackupText
  );

  connect(
    "restoreButton",
    "click",
    () => {
      const file = el("backupFile");

      if (file) file.click();
    }
  );

  connect(
    "backupFile",
    "change",
    event => {
      restoreBackupFile(
        event.target.files[0]
      );
    }
  );

  connect(
    "contactSearch",
    "input",
    () => filterList(
      "contactSearch",
      "contact-item"
    )
  );

  connect(
    "chatSearch",
    "input",
    () => filterList(
      "chatSearch",
      "chat-item"
    )
  );

  document.querySelectorAll(
    "#bottomNav button"
  ).forEach(button => {
    button.addEventListener("click", () => {
      document.querySelectorAll(
        "#bottomNav button"
      ).forEach(item => {
        item.classList.remove("active");
      });

      button.classList.add("active");

      const tabs = {
        chats: "homeScreen",
        contacts: "contactsScreen",
        status: "statusScreen",
        calls: "callsScreen",
        settings: "settingsScreen"
      };

      const target = tabs[button.dataset.tab];

      if (target) {
        showScreen(target);
      }
    });
  });
}

/* START APP */

document.addEventListener(
  "DOMContentLoaded",
  () => {
    initializeUI();
    applyTheme();
  }
);
     
