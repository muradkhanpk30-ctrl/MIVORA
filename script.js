
/* =========================================
   MIVORA VERSION 5.0
   Firebase Login + Profile + MIVORA ID
========================================= */

const firebaseConfig = {
  apiKey: "AIzaSyAZszubi0Z4Y8BIpihxTWEbNjJ9q2DyfCI",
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

const STORAGE_KEY = "mivora_data_v5";

const defaultData = {
  contacts: [],
  statuses: [],
  messages: {},
  calls: [],
  theme: "dark"
};

let savedData;

try {
  savedData = {
    ...defaultData,
    ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")
  };
} catch {
  savedData = { ...defaultData };
}

let currentUser = null;
let currentProfile = null;
let activeContact = null;

function el(id) {
  return document.getElementById(id);
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(savedData));
}

function setText(id, value) {
  const item = el(id);
  if (item) item.textContent = value;
}

function notify(message) {
  alert(message);
}

/* =========================
   GOOGLE LOGIN
========================= */

async function googleLogin() {
  try {
    setText("loginMessage", "Connecting to Google...");

    const provider = new firebase.auth.GoogleAuthProvider();

    await auth.signInWithPopup(provider);

  } catch (error) {
    console.error(error);

    if (
      error.code === "auth/popup-blocked" ||
      error.code === "auth/popup-closed-by-user"
    ) {
      try {
        await auth.signInWithRedirect(
          new firebase.auth.GoogleAuthProvider()
        );
      } catch (e) {
        setText("loginMessage", e.message);
      }
    } else {
      setText("loginMessage", error.message);
    }
  }
}

/* =========================
   FIREBASE PROFILE
========================= */

async function createProfile(user) {
  const ref = db.ref("users/" + user.uid);
  const snapshot = await ref.once("value");

  const old = snapshot.val() || {};

  const profile = {
    name: (
      old.name ||
      user.displayName ||
      "MIVORA User"
    ).substring(0, 40),

    mivoraId:
      old.mivoraId ||
      ("MV" + user.uid.replace(/[^a-zA-Z0-9]/g, "")
        .substring(0, 12).toUpperCase())
  };

  await ref.set(profile);

  currentProfile = profile;
}

function updateProfileDisplay() {
  if (!currentProfile) return;

  setText("profileDisplayName", currentProfile.name);
  setText(
    "profileDisplayPhone",
    "MIVORA ID: " + currentProfile.mivoraId
  );

  const avatar = el("profileAvatar");

  if (avatar) {
    avatar.textContent =
      currentProfile.name.charAt(0).toUpperCase();
  }
}

async function handleLogin(user) {
  try {
    currentUser = user;

    await createProfile(user);

    el("loginScreen").hidden = true;
    el("appScreen").hidden = false;
    el("bottomNav").hidden = false;

    updateProfileDisplay();
    applyTheme();
    showScreen("homeScreen");

  } catch (error) {
    console.error(error);
    setText("loginMessage", "Profile error: " + error.message);
  }
}

auth.onAuthStateChanged(user => {
  if (user) {
    handleLogin(user);
  } else {
    currentUser = null;
    currentProfile = null;

    el("loginScreen").hidden = false;
    el("appScreen").hidden = true;
    el("bottomNav").hidden = true;
  }
});

/* =========================
   NAVIGATION
========================= */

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
      screen.classList.toggle("hidden", screenId !== id);
    }
  });

  const mainTabs = [
    "homeScreen",
    "contactsScreen",
    "statusScreen",
    "callsScreen",
    "settingsScreen"
  ];

  el("bottomNav").hidden = !mainTabs.includes(id);

  if (id === "homeScreen") renderChats();
  if (id === "contactsScreen") renderContacts();
  if (id === "statusScreen") renderStatuses();
  if (id === "callsScreen") renderCalls();
}

window.showScreen = showScreen;

/* =========================
   ADD CONTACT - FIXED FORM
========================= */

function prepareAddContact() {
  const nameInput = el("newContactName");
  const phoneInput = el("newContactPhone");

  // Hide old fields
  if (nameInput) nameInput.hidden = true;
  if (phoneInput) phoneInput.hidden = true;

  // Hide their labels/text
  const heading = el("addContactScreen").querySelector("h2");

  let oldInfo = el("oldContactInfo");

  if (!oldInfo) {
    oldInfo = document.createElement("p");
    oldInfo.id = "oldContactInfo";
    oldInfo.textContent =
      "Find registered MIVORA users using their MIVORA ID.";

    heading.insertAdjacentElement("afterend", oldInfo);
  }

  let idInput = el("newContactMivoraId");

  if (!idInput) {
    idInput = document.createElement("input");
    idInput.id = "newContactMivoraId";
    idInput.placeholder = "Enter MIVORA ID";
    idInput.autocomplete = "off";

    oldInfo.insertAdjacentElement("afterend", idInput);
  }

  idInput.value = "";

  showScreen("addContactScreen");
}

/* =========================
   SEARCH USER BY MIVORA ID
========================= */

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

    if (!snapshot.exists()) {
      notify("User not found. They must register on MIVORA first.");
      return null;
    }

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
      notify("You cannot add your own account.");
      return null;
    }

    return found;

  } catch (error) {
    console.error(error);
    notify("Search error: " + error.message);
    return null;
  }
}

/* =========================
   SAVE CONTACT
========================= */

async function saveNewContact() {
  const input = el("newContactMivoraId");

  if (!input) {
    notify("MIVORA ID field is missing.");
    return;
  }

  const user = await searchMivoraUser(input.value);

  if (!user) return;

  const alreadyAdded = savedData.contacts.some(
    contact => contact.uid === user.uid
  );

  if (alreadyAdded) {
    notify("This contact is already added.");
    return;
  }

  savedData.contacts.push(user);
  saveData();

  notify(user.name + " added successfully!");

  showScreen("contactsScreen");
}

function renderContacts() {
  const list = el("contactsList");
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
    id.textContent = contact.mivoraId;

    const button = document.createElement("button");
    button.textContent = "Open Chat";
    button.onclick = () => openChat(contact);

    item.append(name, id, button);
    list.appendChild(item);
  });
}

/* =========================
   CHAT - LOCAL DEMO
========================= */

function renderChats() {
  const list = el("chatList");
  list.innerHTML = "";

  if (!savedData.contacts.length) {
    list.textContent = "No chats yet. Add a contact first.";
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

function openChat(contact) {
  activeContact = contact;
  setText("chatTitle", contact.name);
  showScreen("chatScreen");
  renderMessages();
}

function renderMessages() {
  const box = el("messages");
  box.innerHTML = "";

  if (!activeContact) return;

  const messages =
    savedData.messages[activeContact.uid] || [];

  if (!messages.length) {
    box.textContent = "No messages yet. Local demo only.";
    return;
  }

  messages.forEach(message => {
    const item = document.createElement("div");
    item.className = "message";
    item.textContent = message.sender + ": " + message.text;
    box.appendChild(item);
  });
}

function sendMessage() {
  if (!activeContact) return;

  const input = el("messageInput");
  const value = input.value.trim();

  if (!value) return;

  const key = activeContact.uid;

  if (!savedData.messages[key]) {
    savedData.messages[key] = [];
  }

  savedData.messages[key].push({
    sender: "You",
    text: value,
    time: Date.now()
  });

  saveData();
  input.value = "";
  renderMessages();
}

/* =========================
   STATUS - LOCAL DEMO
========================= */

function renderStatuses() {
  const list = el("statusList");
  list.innerHTML = "";

  savedData.statuses.forEach(status => {
    const item = document.createElement("div");
    item.className = "status-item";
    item.textContent = status.text;
    list.appendChild(item);
  });
}

function publishStatus() {
  const input = el("statusText");
  const value = input.value.trim();

  if (!value) return;

  savedData.statuses.unshift({
    text: value,
    time: Date.now()
  });

  saveData();
  input.value = "";
  el("statusComposer").hidden = true;

  renderStatuses();
}

/* =========================
   CALLS - DEMO
========================= */

function renderCalls() {
  const list = el("callHistory");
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

/* =========================
   PROFILE SETTINGS
========================= */

function openProfileSettings() {
  if (!currentProfile) return;

  const content = el("settingsDetailContent");

  content.innerHTML = `
    <div class="detail-card">
      <h3>My Profile</h3>
      <p>Profile Name</p>
      <input id="editProfileName" maxlength="40">
      <p>Your MIVORA ID</p>
      <p id="profileIdText"></p>
      <button id="saveProfileButton" type="button">
        Save Profile
      </button>
    </div>
  `;

  el("editProfileName").value = currentProfile.name;
  setText("profileIdText", currentProfile.mivoraId);
  setText("detailTitle", "My Profile");

  showScreen("settingsDetailScreen");
}

async function saveProfile() {
  if (!currentUser) return;

  const name = el("editProfileName").value.trim();

  if (!name || name.length > 40) {
    notify("Enter a valid name.");
    return;
  }

  try {
    const profile = {
      name,
      mivoraId: currentProfile.mivoraId
    };

    await db.ref("users/" + currentUser.uid).set(profile);

    currentProfile = profile;
    updateProfileDisplay();

    notify("Profile updated!");
    showScreen("settingsScreen");

  } catch (error) {
    notify("Profile error: " + error.message);
  }
}

/* =========================
   SETTINGS
========================= */

function openSimpleSetting(title, message) {
  setText("detailTitle", title);
  el("settingsDetailContent").textContent = message;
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
  savedData.theme =
    el("themeToggle").checked ? "dark" : "light";

  saveData();
  applyTheme();
}

/* =========================
   BACKUP AND RESTORE
========================= */

function createBackup() {
  el("backupText").value =
    JSON.stringify(savedData, null, 2);

  setText("backupMessage", "Backup created.");
}

function copyBackup() {
  const text = el("backupText").value;

  if (!text) {
    notify("Create a backup first.");
    return;
  }

  navigator.clipboard.writeText(text)
    .then(() => notify("Backup copied."))
    .catch(() => notify("Please copy manually."));
}

function restoreBackupText() {
  try {
    const data = JSON.parse(el("restoreText").value);

    if (!data || typeof data !== "object") {
      throw new Error("Invalid backup");
    }

    savedData = { ...defaultData, ...data };
    saveData();

    notify("Backup restored.");
    showScreen("homeScreen");

  } catch {
    notify("Invalid backup data.");
  }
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

function restoreBackupFile(file) {
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      savedData = {
        ...defaultData,
        ...JSON.parse(reader.result)
      };

      saveData();
      notify("Backup restored.");
      showScreen("homeScreen");

    } catch {
      notify("Invalid backup file.");
    }
  };

  reader.readAsText(file);
}

/* =========================
   SEARCH FILTERS
========================= */

function filterList(inputId, itemClass) {
  const query = el(inputId).value.toLowerCase();

  document.querySelectorAll("." + itemClass).forEach(item => {
    item.style.display =
      item.textContent.toLowerCase().includes(query)
        ? ""
        : "none";
  });
}

/* =========================
   BUTTON CONNECTIONS
========================= */

function connect(id, event, callback) {
  const item = el(id);

  if (item) {
    item.addEventListener(event, callback);
  }
}

function initializeUI() {

  connect("googleLoginButton", "click", googleLogin);

  connect("phoneLoginButton", "click", () => {
    el("phoneLoginBox").hidden =
      !el("phoneLoginBox").hidden;
  });

  connect("addContactButton", "click", prepareAddContact);
  connect("saveContactButton", "click", saveNewContact);

  connect("cancelContactButton", "click", () => {
    showScreen("contactsScreen");
  });

  connect("sendMessageButton", "click", sendMessage);

  connect("messageInput", "keydown", event => {
    if (event.key === "Enter") sendMessage();
  });

  connect("backFromChat", "click", () => {
    showScreen("homeScreen");
  });

  connect("addStatusButton", "click", () => {
    el("statusComposer").hidden = false;
  });

  connect("publishStatusButton", "click", publishStatus);

  connect("audioCallButton", "click", () => {
    startDemoCall("Audio");
  });

  connect("videoCallButton", "click", () => {
    startDemoCall("Video");
  });

  connect("endCallButton", "click", () => {
    showScreen("callsScreen");
  });

  connect("profileSetting", "click", openProfileSettings);

  // Dynamic profile save button
  document.addEventListener("click", event => {
    if (event.target.id === "saveProfileButton") {
      saveProfile();
    }
  });

  connect("backFromSettings", "click", () => {
    showScreen("settingsScreen");
  });

  connect("accountSetting", "click", () => {
    openSimpleSetting(
      "Account",
      "Your account uses Google Login."
    );
  });

  connect("privacySetting", "click", () => {
    openSimpleSetting(
      "Privacy",
      "Your email and phone number are not included in the public MIVORA profile."
    );
  });

  connect("notificationSetting", "click", () => {
    openSimpleSetting(
      "Notifications",
      "Notification settings will be added later."
    );
  });

  connect("aboutSetting", "click", () => {
    openSimpleSetting(
      "About MIVORA",
      "MIVORA messaging app project."
    );
  });

  connect("themeToggle", "change", changeTheme);

  connect("backupButton", "click", downloadBackup);
  connect("copyBackupButton", "click", copyBackup);
  connect("restoreNowButton", "click", restoreBackupText);

  connect("restoreButton", "click", () => {
    el("backupFile").click();
  });

  connect("backupFile", "change", event => {
    restoreBackupFile(event.target.files[0]);
  });

  connect("contactSearch", "input", () => {
    filterList("contactSearch", "contact-item");
  });

  connect("chatSearch", "input", () => {
    filterList("chatSearch", "chat-item");
  });

  document.querySelectorAll("#bottomNav button").forEach(button => {
    button.addEventListener("click", () => {

      document.querySelectorAll("#bottomNav button")
        .forEach(item => item.classList.remove("active"));

      button.classList.add("active");

      const tabs = {
        chats: "homeScreen",
        contacts: "contactsScreen",
        status: "statusScreen",
        calls: "callsScreen",
        settings: "settingsScreen"
      };

      showScreen(tabs[button.dataset.tab]);
    });
  });
}

/* =========================
   START APP
========================= */

document.addEventListener("DOMContentLoaded", () => {
  initializeUI();
  applyTheme();
});
       
