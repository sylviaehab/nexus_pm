"use strict";
var studentsObj  = {};   
var teamsObj     = {};   
var pendingObj   = {};   
var currentUser  = null; 
var STORAGE_KEY  = "nexusState";
var API_URL      = "/api/data";

function applyState(state) {
  studentsObj = state && state.studentsObj && typeof state.studentsObj === "object" ? state.studentsObj : {};
  teamsObj    = state && state.teamsObj && typeof state.teamsObj === "object" ? state.teamsObj : {};
  pendingObj  = state && state.pendingObj && typeof state.pendingObj === "object" ? state.pendingObj : {};
}

async function loadState() {
  try {
    var response = await fetch(API_URL, { headers: { "Accept": "application/json" } });
    if (!response.ok) {
      throw new Error("Backend unavailable");
    }
    applyState(await response.json());
    return;
  } catch (backendError) {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      applyState(JSON.parse(raw));
    } catch (storageError) {
      applyState(null);
    }
  }
}

async function saveState() {
  var state = {
    studentsObj: studentsObj,
    teamsObj: teamsObj,
    pendingObj: pendingObj
  };

  try {
    var response = await fetch(API_URL, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state)
    });
    if (!response.ok) {
      throw new Error("Backend save failed");
    }
    localStorage.removeItem(STORAGE_KEY);
    return;
  } catch (backendError) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (storageError) {
    }
  }
}
function toast(msg, type) {
  var c = document.getElementById("toastContainer");
  var t = document.createElement("div");
  t.className = "nexus-toast " + (type || "");
  t.innerHTML = (type === "success" ? "✅ " : type === "error" ? "❌ " : "ℹ️ ") + msg;
  c.appendChild(t);
  setTimeout(function() { t.remove(); }, 3500);
}

function setCurrentDate() {
  var el = document.getElementById("currentDate");
  if (el) el.textContent = new Date().toLocaleDateString("en-US", {weekday:"long",year:"numeric",month:"long",day:"numeric"});
}
setCurrentDate();
var REGEX = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  phone: /^[0-9+\-.\s]{7,15}$/,
  gpa:   /^([0-3](\.\d{1,2})?|4(\.0{1,2})?)$/,
  id:    /^\d{6}$/
};

function validateStudentInput(d) {
  var e = [];
  if (!d.name.trim())            e.push("Name is required.");
  if (!REGEX.email.test(d.email))e.push("Invalid email address.");
  if (!REGEX.phone.test(d.phone))e.push("Invalid phone number.");
  if (!d.major.trim())           e.push("Major is required.");
  if (!REGEX.gpa.test(d.gpa))   e.push("GPA must be 0.00 – 4.00.");
  if (!REGEX.id.test(d.id))     e.push("Student ID must be exactly 6 digits.");
  if (!d.password)               e.push("Password is required.");
  return e;
}
var loginScreen = document.getElementById("loginScreen");

function showLogin() {
  if (loginScreen) {
    loginScreen.style.display = "block";
  }
  var errEl = document.getElementById("loginError");
  if (errEl) errEl.classList.add("d-none");
}

function hideLogin() {
  if (loginScreen) {
    loginScreen.style.display = "none";
  }
}

loadState().then(function() {
  showLogin();
}).catch(function() {
  showLogin();
});

document.getElementById("loginBtn").addEventListener("click", function() {
  var email = document.getElementById("loginEmail").value.trim();
  var password = document.getElementById("loginPassword").value;
  var role = document.getElementById("loginRole").value;
  var errEl = document.getElementById("loginError");
  var user = null;

  if (role === "instructor") {
    if (email === "instructor@university.edu" && password === "password") {
      user = { email: email, role: "instructor", name: "Instructor" };
    }
  } else {
    for (var sid in studentsObj) {
      if (studentsObj[sid].email === email && studentsObj[sid].password === password) {
        user = Object.assign({}, studentsObj[sid], { role: "student" });
        break;
      }
    }
  }

  if (user) {
    currentUser = user;
    hideLogin();
    if (errEl) errEl.classList.add("d-none");
    updateUI();
    toast("Welcome, " + user.name + "!", "success");
  } else {
    if (errEl) {
      errEl.textContent = "Invalid credentials. Please try again.";
      errEl.classList.remove("d-none");
    }
  }
});

document.getElementById("logoutBtn").addEventListener("click", function(e) {
  e.preventDefault();
  currentUser = null;
  showLogin();
  toast("Logged out successfully.");
});
function updateUI() {
  if (!currentUser) return;
  var isInstructor = currentUser.role === "instructor";
  document.getElementById("btnCreateText").textContent = isInstructor ? "Add Student" : "Register Student";
  document.getElementById("modalTitle").textContent    = isInstructor ? "Add New Student" : "Register Student";
  updateStats();
  renderStudentTable(studentsObj);
  renderTeamsPage();
  renderTeamsGrid();
}

function updateStats() {
  document.getElementById("statStudents").textContent = Object.keys(studentsObj).length;
  document.getElementById("statTeams").textContent    = Object.keys(teamsObj).length;
  document.getElementById("statPending").textContent  = Object.keys(pendingObj).length;
  document.getElementById("statFull").textContent     = Object.values(teamsObj).filter(function(t){ return t.members.length >= t.maxSize; }).length;
}
document.getElementById("sidebar").addEventListener("click", function(e) {
  var link = e.target.closest("[data-page]");
  if (!link) return;
  e.preventDefault();
  var pageId = link.dataset.page;
  document.querySelectorAll(".sb-link").forEach(function(l){ l.classList.remove("active"); });
  link.classList.add("active");
  showPage(pageId);
});

function showPage(id) {
  document.querySelectorAll(".page").forEach(function(p){ p.classList.remove("active"); });
  var target = document.getElementById(id);
  if (target) target.classList.add("active");
  if (id === "dashboard") { updateStats(); renderStudentTable(studentsObj); }
  if (id === "teams")     { renderTeamsPage(); }
  if (id === "courses")   { renderTeamsGrid(); }
}
document.getElementById("saveStudentBtn").addEventListener("click", function(e) {
  e.preventDefault();
  var data = {
    id:       document.getElementById("studentID").value.trim(),
    name:     document.getElementById("studentName").value.trim(),
    email:    document.getElementById("studentEmail").value.trim(),
    phone:    document.getElementById("studentPhone").value.trim(),
    major:    document.getElementById("studentMajor").value.trim(),
    gpa:      document.getElementById("studentGPA").value.trim(),
    skills:   document.getElementById("studentSkills").value.split(",").map(function(s){ return s.trim(); }).filter(Boolean),
    password: document.getElementById("studentPassword").value,
    enrolled: new Date().toLocaleDateString("en-US", {month:"short", day:"numeric", year:"numeric"})
  };

  var errors   = validateStudentInput(data);
  var errorBox = document.getElementById("formError");

  if (errors.length) {
    errorBox.textContent = errors.join(" ");
    errorBox.classList.remove("d-none");
    return;
  }
  if (studentsObj[data.id]) {
    errorBox.textContent = "A student with this ID already exists.";
    errorBox.classList.remove("d-none");
    return;
  }
  var emailExists = Object.values(studentsObj).some(function(s){ return s.email === data.email; });
  if (emailExists) {
    errorBox.textContent = "A student with this email already exists.";
    errorBox.classList.remove("d-none");
    return;
  }

  errorBox.classList.add("d-none");
  studentsObj[data.id] = data;
  saveState();

  bootstrap.Modal.getInstance(document.getElementById("addStudentModal")).hide();
  ["studentName","studentEmail","studentPhone","studentMajor","studentGPA","studentID","studentSkills","studentPassword"].forEach(function(fid){ document.getElementById(fid).value = ""; });
  if (currentUser && currentUser.role === "instructor") {
    updateUI();
    toast("Student " + data.name + " added successfully!", "success");
  } else {
    currentUser = Object.assign({}, data, { role: "student" });
    loginModal.hide();
    updateUI();
    toast("Registered & logged in as " + data.name + "!", "success");
  }
});
function renderStudentTable(obj) {
  var tbody = document.getElementById("studentTableBody");
  tbody.innerHTML = "";

  if (!currentUser || currentUser.role !== "instructor") {
    tbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted py-4">Login as Instructor to manage students.</td></tr>';
    return;
  }

  var arr = Object.values(obj);
  var filter = document.getElementById("filterInput").value.toLowerCase();
  if (filter) arr = arr.filter(function(s){ return s.name.toLowerCase().includes(filter) || s.email.toLowerCase().includes(filter); });

  if (!arr.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted py-4">No students found.</td></tr>';
    return;
  }

  tbody.innerHTML = arr.map(function(s, i) {
    return '<tr>' +
      '<td>' + (i+1) + '</td>' +
      '<td><strong>' + s.name + '</strong></td>' +
      '<td><a href="mailto:' + s.email + '" style="color:var(--indigo)">' + s.email + '</a></td>' +
      '<td>' + s.phone + '</td>' +
      '<td>' + s.major + '</td>' +
      '<td><span style="color:var(--teal);font-weight:600">' + s.gpa + '</span></td>' +
      '<td>' + s.id + '</td>' +
      '<td>' + (s.skills ? s.skills.join(", ") : "") + '</td>' +
      '<td>' + s.enrolled + '</td>' +
      '<td><button class="btn-del" data-id="' + s.id + '"><i class="bi bi-trash"></i></button></td>' +
    '</tr>';
  }).join("");

  tbody.querySelectorAll(".btn-del").forEach(function(btn) {
    btn.addEventListener("click", function(e) {
      var id = e.currentTarget.dataset.id;
      Object.values(teamsObj).forEach(function(t) {
        var idx = t.members.indexOf(id);
        if (idx > -1) t.members.splice(idx, 1);
        if (t.leader === id) t.leader = t.members[0] || null;
      });
      Object.keys(pendingObj).forEach(function(k) {
        if (pendingObj[k].studentId === id) delete pendingObj[k];
      });
      delete studentsObj[id];
      saveState();
      updateUI();
      toast("Student removed.", "");
    });
  });
}

document.getElementById("filterInput").addEventListener("input", function() { renderStudentTable(studentsObj); });
function renderTeamsPage() {
  if (!currentUser) return;

  var myTeam = null;
  if (currentUser.role === "student") {
    myTeam = Object.values(teamsObj).find(function(t){ return t.members.includes(currentUser.id); });
  }
  var pill = document.getElementById("memberPill");
  if (myTeam) {
    var filled = myTeam.members.length;
    var max    = myTeam.maxSize;
    var isFull = filled >= max;
    var avHtml = myTeam.members.slice(0, 3).map(function(id) {
      return '<div class="mini-av" style="background-image:url(\'https://i.pravatar.cc/32?img=' + id.slice(-2) + '\')"></div>';
    }).join("");
    for (var s = filled; s < Math.min(max, filled+2); s++) {
      avHtml += '<div class="mini-av question">?</div>';
    }
    pill.innerHTML =
      '<div class="mini-avatars">' + avHtml + '</div>' +
      '<div>' +
        '<p class="pill-count">' + filled + '/' + max + ' Members</p>' +
        '<p class="pill-looking"><span class="' + (isFull ? "dot-red" : "dot-green") + '"></span>' + (isFull ? "Team is full" : "Looking for more") + '</p>' +
      '</div>';
    pill.style.display = "flex";
    document.getElementById("teamsPageTitle").textContent = myTeam.name;
    document.getElementById("teamsPageSub").textContent   = "Leader: " + (studentsObj[myTeam.leader] ? studentsObj[myTeam.leader].name : "—");
  } else {
    pill.style.display = "none";
    document.getElementById("teamsPageTitle").textContent = "Team Overview";
    document.getElementById("teamsPageSub").textContent   = "You are not in any team yet.";
  }
  var membersEl = document.getElementById("membersList");
  var countBadge= document.getElementById("memberCountBadge");
  if (!myTeam) {
    membersEl.innerHTML = '<p class="text-center text-muted py-4">You are not in any team yet. Go to <strong>Courses</strong> to join or create one.</p>';
    countBadge.textContent = "0 ACTIVE";
    document.getElementById("pendingList").innerHTML = "";
    return;
  }

  countBadge.textContent = myTeam.members.length + " ACTIVE";
  membersEl.innerHTML = myTeam.members.map(function(id) {
    var s = studentsObj[id];
    if (!s) return "";
    var isLeader = id === myTeam.leader;
    var tags = s.skills ? s.skills.map(function(sk){ return '<span class="skill-tag">' + sk + '</span>'; }).join("") : "";
    return '<div class="member-section">' +
      '<div class="d-flex justify-content-between align-items-center mb-1">' +
        '<p class="member-section-label mb-0">' + (isLeader ? "LEADER" : "MEMBER") + '</p>' +
        '<span class="member-badge ' + (isLeader ? "leader" : "member") + '">' + (isLeader ? "Leader" : "Member") + '</span>' +
      '</div>' +
      '<div class="member-card">' +
        '<div class="member-av" style="background-image:url(\'https://i.pravatar.cc/40?img=' + id.slice(-2) + '\')"></div>' +
        '<div class="flex-grow-1">' +
          '<p class="member-name">' + s.name + '</p>' +
          '<p class="member-role">' + s.major + '</p>' +
          '<div>' + tags + '</div>' +
        '</div>' +
        '<i class="bi bi-three-dots-vertical" style="color:var(--muted)"></i>' +
      '</div>' +
    '</div>';
  }).join("");
  var pendingEl = document.getElementById("pendingList");
  if (myTeam.leader === currentUser.id) {
    var pendings = Object.keys(pendingObj).filter(function(k){ return pendingObj[k].teamId === myTeam.id; });
    var isFull   = myTeam.members.length >= myTeam.maxSize;

    var pendHtml = pendings.map(function(k) {
      var p = pendingObj[k];
      var s = studentsObj[p.studentId];
      if (!s) return "";
      var tags = s.skills ? s.skills.map(function(sk){ return '<span class="skill-tag">' + sk + '</span>'; }).join("") : "";
      return '<div class="request-card">' +
        (isFull ? '<div class="alert-full alert-warning-nexus"><i class="bi bi-exclamation-triangle-fill"></i> Team is full — accept will be disabled</div>' : "") +
        '<div class="d-flex gap-2 align-items-center mb-1">' +
          '<div class="member-av" style="background-image:url(\'https://i.pravatar.cc/40?img=' + p.studentId.slice(-2) + '\');width:38px;height:38px;flex-shrink:0"></div>' +
          '<div>' +
            '<p class="req-name">' + s.name + '</p>' +
            '<p class="req-role">' + s.major + ' • ' + (tags || "No skills listed") + '</p>' +
          '</div>' +
        '</div>' +
        '<p class="req-quote">"Requesting to join your team"</p>' +
        '<div class="d-flex gap-2 align-items-center">' +
          '<button class="btn-accept" data-key="' + k + '"' + (isFull ? " disabled title='Team is full'" : "") + '>Accept</button>' +
          '<button class="btn-decline" data-key="' + k + '">Decline</button>' +
          '<i class="bi bi-person-plus" style="color:var(--muted);margin-left:auto"></i>' +
        '</div>' +
      '</div>';
    }).join("");

    var slotsLeft = myTeam.maxSize - myTeam.members.length;
    for (var i = 0; i < Math.min(slotsLeft, 2) && !isFull; i++) {
      pendHtml += '<div class="open-slot"><i class="bi bi-person-plus"></i><p class="slot-label">OPEN SLOT</p><p>Waiting for candidates</p><span class="boost-link">Boost Team Listing</span></div>';
    }
    if (isFull) {
      pendHtml += '<div class="alert-full alert-danger-nexus mt-2"><i class="bi bi-lock-fill"></i> Team reached maximum capacity (' + myTeam.maxSize + '/' + myTeam.maxSize + '). No more members can be added.</div>';
    }
    pendingEl.innerHTML = pendHtml || '<p class="text-muted text-center py-3">No pending requests.</p>';
  } else {    var myPending = Object.values(pendingObj).find(function(p){ return p.studentId === currentUser.id && p.teamId === myTeam.id; });
    if (myPending) {
      pendingEl.innerHTML = '<div class="alert-full alert-warning-nexus"><i class="bi bi-hourglass-split"></i> Your join request is pending leader approval.</div>';
    } else {
      pendingEl.innerHTML = '<p class="text-muted text-center py-3">No pending requests for you.</p>';
    }
  }
}

document.getElementById("pendingList").addEventListener("click", function(e) {
  var acceptBtn  = e.target.closest(".btn-accept");
  var declineBtn = e.target.closest(".btn-decline");

  if (acceptBtn) {
    var key  = acceptBtn.dataset.key;
    var p    = pendingObj[key];
    if (!p) return;
    var team = teamsObj[p.teamId];
    if (!team) return;
    if (team.members.length >= team.maxSize) {
      toast("Cannot accept: team is already full (" + team.maxSize + "/" + team.maxSize + ").", "error");
      return;
    }

    team.members.push(p.studentId);
    delete pendingObj[key];

    var isFull = team.members.length >= team.maxSize;
    toast(studentsObj[p.studentId].name + " added to the team!" + (isFull ? " Team is now full." : ""), isFull ? "error" : "success");
    if (isFull) {
      Object.keys(pendingObj).forEach(function(k) {
        if (pendingObj[k].teamId === team.id) {
          toast(studentsObj[pendingObj[k].studentId]?.name + "'s request auto-declined (team full).", "error");
          delete pendingObj[k];
        }
      });
    }

    saveState();
    updateUI();
  }

  if (declineBtn) {
    var key = declineBtn.dataset.key;
    var p   = pendingObj[key];
    if (p && studentsObj[p.studentId]) {
      toast(studentsObj[p.studentId].name + "'s request declined.", "");
    }
    delete pendingObj[key];
    saveState();
    updateUI();
  }
});

document.getElementById("btnBecomeLeader").addEventListener("click", function() {
  if (!currentUser || currentUser.role !== "student") {
    toast("You must be logged in as a student to create a team.", "error");
    return;
  }
  var alreadyInTeam = Object.values(teamsObj).find(function(t){ return t.members.includes(currentUser.id); });
  if (alreadyInTeam) {
    toast("You are already in team \"" + alreadyInTeam.name + "\". Leave it first to create a new one.", "error");
    return;
  }

  var teamId = "t" + Date.now();
  teamsObj[teamId] = {
    id:       teamId,
    name:     currentUser.name + "'s Team",
    desc:     "A new collaborative project team led by " + currentUser.name + ".",
    leader:   currentUser.id,
    members:  [currentUser.id],           
    maxSize:  4,                          
    category: "PROJECT",
    tags:     ["New", currentUser.major]
  };

  saveState();
  toast("🎉 You are now a Team Leader! Your team has been created.", "success");
  updateUI();
  renderTeamsGrid();
  showPage("teams");
  document.querySelectorAll(".sb-link").forEach(function(l){ l.classList.remove("active"); });
  document.querySelector("[data-page='teams']").classList.add("active");
});
function renderTeamsGrid(filterMajor, filterSkill) {
  var grid = document.getElementById("teamsGrid");
  var teams = Object.values(teamsObj);
  if (filterMajor || filterSkill) {
    teams = teams.filter(function(t) {
      var leader = studentsObj[t.leader];
      if (!leader) return false;
      var okMajor = !filterMajor || leader.major.toLowerCase().includes(filterMajor);
      var okSkill = !filterSkill || (leader.skills && leader.skills.some(function(s){ return s.toLowerCase().includes(filterSkill); }));
      return okMajor && okSkill;
    });
  }

  if (!teams.length) {
    grid.innerHTML = '<div class="col-12 text-center text-muted py-4">No teams found. Be the first to create one!</div>';
    return;
  }

  var myId = currentUser ? currentUser.id : null;

  grid.innerHTML = teams.map(function(t) {
    var isFull    = t.members.length >= t.maxSize;
    var pct       = (t.members.length / t.maxSize) * 100;
    var isMember  = myId && t.members.includes(myId);
    var hasPending= myId && Object.values(pendingObj).some(function(p){ return p.studentId === myId && p.teamId === t.id; });

    var tagHtml = t.tags ? t.tags.map(function(tag){
      return '<span class="tc-tag" style="background:#e8f4ff;color:#0d6efd">' + tag + '</span>';
    }).join("") : "";

    var avHtml = t.members.slice(0, 3).map(function(id){
      return '<div class="tc-av" style="background-image:url(\'https://i.pravatar.cc/24?img=' + id.slice(-2) + '\')"></div>';
    }).join("");

    var headerBadge = isFull
      ? '<span class="closed-badge">Full</span>'
      : '<div class="tc-avatars">' + avHtml + '</div>';

    var action;
    if (isMember)      action = '<span class="full-team-label" style="color:var(--teal)">✅ Your Team</span>';
    else if (isFull)   action = '<span class="full-team-label">Team Full</span>';
    else if (hasPending) action = '<span class="full-team-label" style="color:var(--amber)">⏳ Pending…</span>';
    else               action = '<button class="btn-join" data-team-id="' + t.id + '"><i class="bi bi-send-fill me-1"></i>Request to Join</button>';

    return '<div class="col-md-6">' +
      '<div class="team-card' + (isFull && !isMember ? " closed" : "") + '">' +
        '<div class="tc-header">' +
          '<p class="tc-category">' + (t.category || "PROJECT") + '</p>' +
          headerBadge +
        '</div>' +
        '<p class="tc-name">' + t.name + '</p>' +
        '<p class="tc-desc">' + t.desc + '</p>' +
        '<div class="tc-tags">' + tagHtml + '</div>' +
        '<div class="tc-footer">' +
          '<span class="tc-slot">' + t.members.length + ' / ' + t.maxSize + '</span>' +
          '<div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:' + pct + '%"></div></div>' +
          action +
        '</div>' +
      '</div>' +
    '</div>';
  }).join("");
}
document.getElementById("teamsGrid").addEventListener("click", function(e) {
  var btn = e.target.closest(".btn-join");
  if (!btn) return;

  if (!currentUser || currentUser.role !== "student") {
    toast("You must be logged in as a student to join a team.", "error");
    return;
  }

  var teamId = btn.dataset.teamId;
  var team   = teamsObj[teamId];
  if (!team) return;
  var alreadyInTeam = Object.values(teamsObj).find(function(t){ return t.members.includes(currentUser.id); });
  if (alreadyInTeam) {
    toast("You are already in team \"" + alreadyInTeam.name + "\". Leave it first to join another.", "error");
    return;
  }
  if (team.members.length >= team.maxSize) {
    toast("Cannot request: team is already full (" + team.maxSize + "/" + team.maxSize + ").", "error");
    return;
  }

  var alreadyRequested = Object.values(pendingObj).some(function(p){ return p.studentId === currentUser.id && p.teamId === teamId; });
  if (alreadyRequested) {
    toast("You have already requested to join this team.", "error");
    return;
  }

  var pendingKey = Date.now() + "_" + currentUser.id;
  pendingObj[pendingKey] = { teamId: teamId, studentId: currentUser.id, type: "join" };

  saveState();
  toast("Request sent to " + team.name + "! Wait for leader approval.", "success");
  updateUI();
});

document.getElementById("btnFilterTeams").addEventListener("click", function() {
  var filterMajor = document.getElementById("filterMajor").value.toLowerCase().trim();
  var filterSkill = document.getElementById("filterSkill").value.toLowerCase().trim();
  renderTeamsGrid(filterMajor, filterSkill);
});

document.getElementById("btnClearFilter").addEventListener("click", function() {
  document.getElementById("filterMajor").value = "";
  document.getElementById("filterSkill").value = "";
  renderTeamsGrid();
});

showLogin();