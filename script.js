
/* =========================================
   MIVORA - FIREBASE GOOGLE LOGIN
   Complete App Version 3.0
========================================= */

const STORAGE_KEY = "mivora_data_v1";
const SESSION_KEY = "mivora_demo_session_v1";

/* FIREBASE CONFIG */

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

let firebaseAuth = null;
let firebaseReady = false;

try {
  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }

    firebaseAuth = firebase.auth();
    firebaseReady = true;
  }
} catch (error) {
  console.error("Firebase initialization error:", error);
}

/* DEFAULT DATA */

const defaultData = {
  contacts: [],
  statuses: [],
  messages: {},
  profile: {
    name: "MIVORA User",
    phone: "",
    id: "",
    photo: ""
  },
  theme: "dark",
  callHistory: []
};

function cloneDefault() {
  return JSON.parse(JSON.stringify(defaultData));
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefault();

    const data = JSON.parse(raw);

    return {
      ...defaultData,
      ...data,
      contacts: Array.isArray(data.contacts) ? data.contacts : [],
      statuses: Array.isArray(data.statuses) ? data.statuses : [],
      messages: data.messages || {},
      profile: {
        ...defaultData.profile,
        ...(data.profile || {})
      },
      callHistory: Array.isArray(data.callHistory)
        ? data.callHistory : []
    };
  } catch (error) {
    return cloneDefault();
  }
}

let savedData = loadData();
let activeContactId = null;

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedData));
  } catch (error) {
    alert("Storage full. Please create a backup.");
  }
}

function getElement(id) {
  return document.getElementById(id);
}

function on(id, event, callback) {
  const element = getElement(id);
  if (element) element.addEventListener(event, callback);
}

function setText(id, value) {
  const element = getElement(id);
  if (element) element.textContent = value;
}

function message(text) {
  alert(text);
}

function formatTime(value) {
  const date = new Date(value);
  return isNaN(date.getTime()) ? "" : date.toLocaleString();
}

/* PROFILE ID */

if (!savedData.profile.id) {
  savedData.profile.id =
    "MIVORA" + Math.floor(100000 + Math.random() * 900000);
  saveData();
}

/* STYLE */

const style = document.createElement("style");

style.textContent = `
.chat-item,.contact-item {
  display:flex;
  align-items:center;
  gap:12px;
  padding:14px;
  margin:10px 0;
  border-radius:16px;
  background:var(--card);
  color:var(--text);
  border:1px solid var(--border);
  width:100%;
  text-align:left;
}
.chat-item { min-height:72px; }
.mivora-avatar {
  width:46px;
  height:46px;
  min-width:46px;
  border-radius:50%;
  background:linear-gradient(135deg,#087b59,#27c58e);
  color:white;
  display:flex;
  align-items:center;
  justify-content:center;
  font-weight:bold;
  overflow:hidden;
}
.mivora-avatar img {
  width:100%;
  height:100%;
  object-fit:cover;
}
.mivora-chat-info,.contact-info {
  flex:1;
  min-width:0;
}
.mivora-chat-name {
  font-weight:bold;
  margin-bottom:5px;
}
.mivora-last-message,.contact-info p {
  font-size:12px;
  color:var(--muted);
  overflow:hidden;
  text-overflow:ellipsis;
}
.mivora-message {
  max-width:82%;
  width:fit-content;
  padding:12px;
  margin:8px 0;
  border-radius:15px;
  background:var(--card);
  overflow-wrap:anywhere;
}
.mivora-message.mine {
  margin-left:auto;
  background:#087b59;
  color:white;
}
.mivora-message small {
  display:block;
  font-size:10px;
  margin-top:5px;
}
#messages {
  display:flex;
  flex-direction:column;
  max-height:55vh;
  overflow-y:auto;
}
.status-item,#callHistory p {
  background:var(--card);
  padding:14px;
  border-radius:12px;
  margin:10px 0;
}
#profileSetting { position:relative; }
#profileAvatar {
  position:absolute;
  right:18px;
  top:18px;
}
#profileAvatar img {
  width:45px;
  height:45px;
  border-radius:50%;
  object-fit:cover;
}
.mivora-profile-photo {
  width:100px;
  height:100px;
  border-radius:50%;
  object-fit:cover;
  margin:12px auto;
  display:block;
}
.mivora-profile-id {
  padding:12px;
  background:var(--bg);
  border-radius:12px;
  overflow-wrap:anywhere;
}
#loginScreen {
  max-width:480px;
  margin:25px auto;
}
#loginScreen .detail-card {
  padding:24px 18px;
  text-align:center;
}
#loginScreen button {
  width:100%;
  min-height:48px;
  margin:8px 0;
}
#googleLoginButton {
  background:white;
  color:#26332d;
}
#phoneLoginButton {
  background:linear-gradient(135deg,#087b59,#20bd8b);
  color:white;
}
#phoneLoginBox {
  padding-top:15px;
  margin-top:15px;
  border-top:1px solid var(--border);
}
#otpBox {
  padding:12px;
  margin-top:12px;
}
`;

document.head.appendChild(style);

/* AVATAR */

function makeAvatar(name, photo) {
  const avatar = document.createElement("div");
  avatar.className = "mivora-avatar";

  if (photo) {
    const img = document.createElement("img");
    img.src = photo;
    img.alt = "Profile";
    avatar.appendChild(img);
  } else {
    avatar.textContent =
      (name || "M").trim().charAt(0).toUpperCase();
  }

  return avatar;
}

/* NAVIGATION */

function showScreen(screenId) {
  document.querySelectorAll("#appScreen section").forEach(section => {
    section.classList.add("hidden");
    section.hidden = true;
  });

  const target = getElement(screenId);

  if (target) {
    target.classList.remove("hidden");
    target.hidden = false;
  }

  const tabs = {
    homeScreen: "chats",
    contactsScreen: "contacts",
    statusScreen: "status",
    callsScreen: "calls",
    settingsScreen: "settings"
  };

  document.querySelectorAll("#bottomNav button").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.tab === tabs[screenId]
    );
  });

  if (screenId === "homeScreen") renderChats();
  if (screenId === "contactsScreen") renderContacts();
  if (screenId === "statusScreen") renderStatuses();
  if (screenId === "callsScreen") renderCallHistory();
  if (screenId === "settingsScreen") renderProfile();
}

/* LOGIN */

const loginScreen = getElement("loginScreen");
const appScreen = getElement("appScreen");
const bottomNav = getElement("bottomNav");

function showApp() {
  if (loginScreen) loginScreen.hidden = true;
  if (appScreen) appScreen.hidden = false;
  if (bottomNav) bottomNav.hidden = false;

  showScreen("homeScreen");
  renderProfile();
}

function showLogin() {
  if (loginScreen) loginScreen.hidden = false;
  if (appScreen) appScreen.hidden = true;
  if (bottomNav) bottomNav.hidden = true;
}

function enterMivora(method) {
  localStorage.setItem(SESSION_KEY, method);
  showApp();
  setText("loginMessage", "Welcome to MIVORA!");
}

/* REAL GOOGLE LOGIN */

on("googleLoginButton", "click", async () => {
  if (!firebaseReady || !firebaseAuth) {
    setText("loginMessage", "Firebase could not start. Check internet and reload.");
    return;
  }

  const button = getElement("googleLoginButton");
  if (button) button.disabled = true;

  setText("loginMessage", "Connecting to Google...");

  try {
    const provider = new firebase.auth.GoogleAuthProvider();

    const result = await firebaseAuth.signInWithPopup(provider);
    const user = result.user;

    if (!user) {
      throw new Error("Google user not found.");
    }

    savedData.profile.name = user.displayName || "MIVORA User";
    savedData.profile.photo = user.photoURL || "";
    savedData.profile.firebaseUid = user.uid;

    saveData();

    localStorage.removeItem(SESSION_KEY);

    showApp();
    setText("loginMessage", "Google login successful!");

  } catch (error) {
    console.error("Google login error:", error);

    let errorText = "Google login failed: " + error.message;

    if (error.code === "auth/popup-blocked" ||
        error.code === "auth/popup-closed-by-user") {
      errorText = "Google popup was blocked or closed. Try opening MIVORA in Chrome.";
    }

    if (error.code === "auth/unauthorized-domain") {
      errorText = "This domain is not authorized in Firebase.";
    }

    if (error.code === "auth/operation-not-allowed") {
      errorText = "Google provider is not enabled in Firebase.";
    }

    setText("loginMessage", errorText);

  } finally {
    if (button) button.disabled = false;
  }
});

/* DEMO PHONE LOGIN */

on("phoneLoginButton", "click", () => {
  const box = getElement("phoneLoginBox");
  if (box) box.hidden = !box.hidden;
});

on("sendDemoOtpButton", "click", () => {
  const phone = getElement("demoPhone")?.value.trim() || "";

  if (!phone) {
    setText("loginMessage", "Enter a demo phone number first.");
    return;
  }

  const otpBox = getElement("otpBox");
  if (otpBox) otpBox.hidden = false;

  setText("loginMessage", "Demo OTP ready. No SMS was sent.");
});

on("verifyDemoOtpButton", "click", () => {
  const otp = getElement("demoOtp")?.value.trim() || "";

  if (otp !== "123456") {
    setText("loginMessage", "Incorrect OTP. Use 123456.");
    return;
  }

  enterMivora("phone_demo");
});

/* BOTTOM NAVIGATION */

document.querySelectorAll("#bottomNav button").forEach(button => {
  button.addEventListener("click", () => {
    const screens = {
      chats: "homeScreen",
      contacts: "contactsScreen",
      status: "statusScreen",
      calls: "callsScreen",
      settings: "settingsScreen"
    };

    if (screens[button.dataset.tab]) {
      showScreen(screens[button.dataset.tab]);
    }
  });
});

/* CHATS */

function renderChats() {
  const list = getElement("chatList");
  if (!list) return;

  list.innerHTML = "";

  const search =
    (getElement("chatSearch")?.value || "").toLowerCase();

  const contacts = savedData.contacts.filter(contact =>
    String(contact.name).toLowerCase().includes(search)
  );

  if (!contacts.length) {
    list.textContent = "No chats yet. Add a contact to get started.";
    return;
  }

  contacts.forEach(contact => {
    const button = document.createElement("button");
    button.className = "chat-item";

    const avatar = makeAvatar(contact.name);

    const info = document.createElement("div");
    info.className = "mivora-chat-info";

    const name = document.createElement("div");
    name.className = "mivora-chat-name";
    name.textContent = contact.name;

    const messages = savedData.messages[contact.id] || [];
    const last = messages[messages.length - 1];

    const preview = document.createElement("div");
    preview.className = "mivora-last-message";
    preview.textContent = last ? last.text : "Start a conversation";

    info.append(name, preview);
    button.append(avatar, info);

    button.addEventListener("click", () => openChat(contact.id));
    list.appendChild(button);
  });
}

function openChat(id) {
  const contact = savedData.contacts.find(item => item.id === id);
  if (!contact) return;

  activeContactId = id;
  setText("chatTitle", contact.name);

  const input = getElement("messageInput");
  if (input) input.value = "";

  renderMessages();
  showScreen("chatScreen");
}

function renderMessages() {
  const area = getElement("messages");
  if (!area || !activeContactId) return;

  area.innerHTML = "";
  const messages = savedData.messages[activeContactId] || [];

  if (!messages.length) {
    area.textContent = "No messages yet.";
    return;
  }

  messages.forEach(item => {
    const bubble = document.createElement("div");
    bubble.className =
      "mivora-message " + (item.sender === "me" ? "mine" : "theirs");

    const content = document.createElement("div");
    content.textContent = item.text;

    const time = document.createElement("small");
    time.textContent = new Date(item.time).toLocaleTimeString();

    bubble.append(content, time);
    area.appendChild(bubble);
  });

  area.scrollTop = area.scrollHeight;
}

function sendMessage() {
  const input = getElement("messageInput");
  const text = input?.value.trim() || "";

  if (!text || !activeContactId) return;

  if (!savedData.messages[activeContactId]) {
    savedData.messages[activeContactId] = [];
  }

  savedData.messages[activeContactId].push({
    text,
    sender: "me",
    time: Date.now()
  });

  input.value = "";
  saveData();
  renderMessages();
  renderChats();
}

on("sendMessageButton", "click", sendMessage);

on("messageInput", "keydown", event => {
  if (event.key === "Enter") sendMessage();
});

on("backFromChat", "click", () => showScreen("homeScreen"));
on("chatSearch", "input", renderChats);

/* CONTACTS */

function renderContacts() {
  const list = getElement("contactsList");
  if (!list) return;

  list.innerHTML = "";

  const search =
    (getElement("contactSearch")?.value || "").toLowerCase();

  const contacts = savedData.contacts.filter(contact =>
    String(contact.name).toLowerCase().includes(search) ||
    String(contact.phone).toLowerCase().includes(search)
  );

  if (!contacts.length) {
    list.textContent = "No contacts found.";
    return;
  }

  contacts.forEach(contact => {
    const item = document.createElement("div");
    item.className = "contact-item";

    const avatar = makeAvatar(contact.name);

    const info = document.createElement("div");
    info.className = "contact-info";

    const name = document.createElement("strong");
    name.textContent = contact.name;

    const phone = document.createElement("p");
    phone.textContent = contact.phone;

    const chat = document.createElement("button");
    chat.textContent = "Chat";
    chat.addEventListener("click", () => openChat(contact.id));

    info.append(name, phone);
    item.append(avatar, info, chat);
    list.appendChild(item);
  });
}

on("contactSearch", "input", renderContacts);

on("addContactButton", "click", () => {
  if (getElement("newContactName")) getElement("newContactName").value = "";
  if (getElement("newContactPhone")) getElement("newContactPhone").value = "";
  showScreen("addContactScreen");
});

on("saveContactButton", "click", () => {
  const name = getElement("newContactName")?.value.trim() || "";
  const phone = getElement("newContactPhone")?.value.trim() || "";

  if (!name || !phone) {
    message("Enter contact name and phone number.");
    return;
  }

  savedData.contacts.push({
    id: "contact_" + Date.now(),
    name,
    phone
  });

  saveData();
  showScreen("contactsScreen");
  message("Contact saved successfully!");
});

on("cancelContactButton", "click", () => {
  showScreen("contactsScreen");
});

/* STATUS */

function renderStatuses() {
  const list = getElement("statusList");
  if (!list) return;

  list.innerHTML = "";

  if (!savedData.statuses.length) {
    list.textContent = "No status updates yet.";
    return;
  }

  savedData.statuses.slice().reverse().forEach(status => {
    const item = document.createElement("div");
    item.className = "status-item";

    const text = document.createElement("p");
    text.textContent = status.text;

    const time = document.createElement("small");
    time.textContent = formatTime(status.time);

    item.append(text, time);
    list.appendChild(item);
  });
}

on("addStatusButton", "click", () => {
  const composer = getElement("statusComposer");
  if (composer) composer.hidden = false;
});

on("publishStatusButton", "click", () => {
  const input = getElement("statusText");
  const text = input?.value.trim() || "";

  if (!text) {
    message("Write something first.");
    return;
  }

  savedData.statuses.push({
    text,
    time: Date.now()
  });

  input.value = "";
  if (getElement("statusComposer")) {
    getElement("statusComposer").hidden = true;
  }

  saveData();
  renderStatuses();
  message("Status published!");
});

/* DEMO CALLS */

function startDemoCall(type) {
  const contact = savedData.contacts[0];

  if (!contact) {
    message("Add a contact first.");
    return;
  }

  setText("callTypeText", type + " Call");
  setText("callContactName", contact.name);

  savedData.callHistory.push({
    type,
    name: contact.name,
    time: Date.now()
  });

  saveData();
  showScreen("callDetailsScreen");
}

on("audioCallButton", "click", () => startDemoCall("Audio"));
on("videoCallButton", "click", () => startDemoCall("Video"));
on("endCallButton", "click", () => showScreen("callsScreen"));

function renderCallHistory() {
  const area = getElement("callHistory");
  if (!area) return;

  area.innerHTML = "";

  if (!savedData.callHistory.length) {
    area.textContent = "No call history.";
    return;
  }

  savedData.callHistory.slice().reverse().forEach(call => {
    const item = document.createElement("p");
    item.textContent =
      call.type + " call — " + call.name + " · " + formatTime(call.time);
    area.appendChild(item);
  });
}

/* PROFILE */

function renderProfile() {
  const name = savedData.profile.name || "MIVORA User";

  setText("profileDisplayName", name);
  setText(
    "profileDisplayPhone",
    savedData.profile.phone || "Phone number not added"
  );

  const avatar = getElement("profileAvatar");

  if (avatar) {
    avatar.innerHTML = "";

    if (savedData.profile.photo) {
      const img = document.createElement("img");
      img.src = savedData.profile.photo;
      img.alt = "Profile";
      avatar.appendChild(img);
    } else {
      avatar.textContent = name.charAt(0).toUpperCase();
    }
  }

  let idElement = getElement("profileDisplayId");

  if (!idElement) {
    idElement = document.createElement("p");
    idElement.id = "profileDisplayId";
    getElement("profileSetting")?.appendChild(idElement);
  }

  if (idElement) {
    idElement.className = "mivora-profile-id";
    idElement.textContent = "MIVORA ID: " + savedData.profile.id;
  }
}

function resizePhoto(file, callback) {
  if (!file || !file.type.startsWith("image/")) {
    message("Select an image.");
    return;
  }

  const reader = new FileReader();

  reader.onload = event => {
    const img = new Image();

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const max = 320;

      let width = img.width;
      let height = img.height;

      if (width > height && width > max) {
        height = height * max / width;
        width = max;
      } else if (height > max) {
        width = width * max / height;
        height = max;
      }

      canvas.width = width;
      canvas.height = height;

      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      callback(canvas.toDataURL("image/jpeg", 0.75));
    };

    img.onerror = () => message("Could not open image.");
    img.src = event.target.result;
  };

  reader.onerror = () => message("Could not read image.");
  reader.readAsDataURL(file);
}

on("profileSetting", "click", () => {
  const content = getElement("settingsDetailContent");
  if (!content) return;

  content.innerHTML = `
    <div style="text-align:center">
      <img id="profilePhotoPreview"
        class="mivora-profile-photo" alt="Profile photo">
      <input id="profilePhotoInput" type="file" accept="image/*">
      <button id="removeProfilePhotoButton" type="button">Remove Photo</button>
    </div>

    <p>Profile Name</p>
    <input id="editProfileName" placeholder="Your name">

    <p>Phone Number</p>
    <input id="editProfilePhone" placeholder="Phone number">

    <button id="saveProfileButton" type="button">Save Profile</button>
    <p id="profileIdText"></p>
  `;

  setText("detailTitle", "My Profile");
  showScreen("settingsDetailScreen");

  getElement("editProfileName").value = savedData.profile.name;
  getElement("editProfilePhone").value = savedData.profile.phone;
  setText("profileIdText", "MIVORA ID: " + savedData.profile.id);

  const preview = getElement("profilePhotoPreview");

  if (savedData.profile.photo) {
    preview.src = savedData.profile.photo;
  } else {
    preview.hidden = true;
  }

  on("profilePhotoInput", "change", event => {
    const file = event.target.files[0];

    resizePhoto(file, data => {
      savedData.profile.photo = data;
      preview.src = data;
      preview.hidden = false;
      saveData();
      renderProfile();
    });
  });

  on("removeProfilePhotoButton", "click", () => {
    savedData.profile.photo = "";
    saveData();
    preview.removeAttribute("src");
    preview.hidden = true;
    renderProfile();
  });

  on("saveProfileButton", "click", () => {
    const name = getElement("editProfileName").value.trim();
    const phone = getElement("editProfilePhone").value.trim();

    if (!name) {
      message("Enter your profile name.");
      return;
    }

    savedData.profile.name = name;
    savedData.profile.phone = phone;

    saveData();
    renderProfile();
    message("Profile saved successfully!");
  });
});

/* SETTINGS */

function openSetting(title, html) {
  setText("detailTitle", title);

  const content = getElement("settingsDetailContent");
  if (content) content.innerHTML = html;

  showScreen("settingsDetailScreen");
}

on("accountSetting", "click", () => {
  openSetting("Account", `
    <p>Your MIVORA account</p>
    <p id="accountId"></p>
    <button id="logoutButton" type="button">Log Out</button>
  `);

  setText("accountId", "MIVORA ID: " + savedData.profile.id);

  on("logoutButton", "click", async () => {
    try {
      if (firebaseAuth && firebaseAuth.currentUser) {
        await firebaseAuth.signOut();
      }

      localStorage.removeItem(SESSION_KEY);
      showLogin();
      message("You have logged out.");

    } catch (error) {
      message("Logout failed: " + error.message);
    }
  });
});

on("privacySetting", "click", () => {
  openSetting("Privacy", `
    <p>Privacy information</p>
    <p>This version stores chats and app data on this device.</p>
    <p>Online message syncing has not been connected yet.</p>
  `);
});

on("notificationSetting", "click", () => {
  openSetting("Notifications", `
    <p>Notifications are not connected in this version.</p>
  `);
});

on("aboutSetting", "click", () => {
  openSetting("About MIVORA", `
    <h3>MIVORA 💚</h3>
    <p>Your Private Messaging App</p>
    <p>Firebase Google Login Version 3.0</p>
  `);
});

/* BACKUP SYSTEM */

on("backupButton", "click", () => {
  try {
    const backup = JSON.stringify(savedData, null, 2);
    const area = getElement("backupText");

    if (area) area.value = backup;

    setText("backupMessage", "Backup created successfully!");
    message("MIVORA Backup Created Successfully!");
  } catch (error) {
    message("Backup could not be created.");
  }
});

on("copyBackupButton", "click", async () => {
  const area = getElement("backupText");

  if (!area || !area.value.trim()) {
    message("First create a backup!");
    return;
  }

  try {
    await navigator.clipboard.writeText(area.value);
    message("Backup copied successfully!");
  } catch (error) {
    area.select();
    message("Please copy the selected backup manually.");
  }
});

on("restoreButton", "click", () => {
  const file = getElement("backupFile");
  if (file) file.click();
});

on("backupFile", "change", event => {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const restored = JSON.parse(reader.result);

      if (
        !restored ||
        !Array.isArray(restored.contacts) ||
        !Array.isArray(restored.statuses) ||
        typeof restored.messages !== "object"
      ) {
        throw new Error("Invalid backup");
      }

      savedData = {
        ...defaultData,
        ...restored,
        profile: {
          ...defaultData.profile,
          ...(restored.profile || {})
        }
      };

      saveData();
      renderProfile();
      renderChats();
      renderContacts();
      renderStatuses();
      renderCallHistory();

      message("Backup restored successfully!");
    } catch (error) {
      message("Invalid backup file!");
    }

    event.target.value = "";
  };

  reader.readAsText(file);
});

/* RESTORE SESSION */

window.addEventListener("load", () => {
  if (!firebaseReady || !firebaseAuth) {
    if (localStorage.getItem(SESSION_KEY) === "phone_demo") {
      showApp();
    } else {
      showLogin();
    }

    setText("loginMessage", "Firebase is not available. Check your connection.");
    return;
  }

  firebaseAuth.onAuthStateChanged(user => {
    if (user) {
      savedData.profile.name = user.displayName || "MIVORA User";
      savedData.profile.photo = user.photoURL || "";
      savedData.profile.firebaseUid = user.uid;

      saveData();
      showApp();
    } else if (localStorage.getItem(SESSION_KEY) === "phone_demo") {
      showApp();
    } else {
      showLogin();
    }
  });
});
