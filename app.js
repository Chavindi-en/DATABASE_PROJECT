const express = require("express");
const mysql = require("mysql2");
const session = require("express-session");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const multer = require("multer"); 

const app = express();
const upload = multer({ limits: { fileSize: 30 * 1024 * 1024 } }); // 30MB Max Attachment stream

app.use(bodyParser.urlencoded({ extended: true, limit: "100mb" })); 
app.use(bodyParser.json({ limit: "100mb" }));

app.use(session({ 
    secret: "fmis_mlef_supreme_2026", 
    resave: false, 
    saveUninitialized: true 
}));

let db; 

// ================= DATABASE BOOTSTRAP ENGINE =================
const init = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "Cav70716#" 
});

init.query("CREATE DATABASE IF NOT EXISTS fms", (err) => {
    if (err) throw err;
    db = mysql.createConnection({
        host: "localhost",
        user: "root",
        password: "Cav70716#", 
        database: "fms"
    });
    db.connect((err) => {
        if (err) throw err;
        console.log("🚀 LEGAL FORENSIC REGISTRY AGENTS ACTIVE");
        createTables();
    });
});

function createTables() {
    db.query(`
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50),
            password VARCHAR(50),
            role VARCHAR(20)
        )
    `);

    db.query(`
        CREATE TABLE IF NOT EXISTS cases (
            id INT AUTO_INCREMENT PRIMARY KEY,
            created_by VARCHAR(50),
            status VARCHAR(50),
            category VARCHAR(30) DEFAULT 'clinical',
            partA LONGTEXT,
            partB LONGTEXT,
            attachments LONGTEXT,
            omr LONGTEXT,
            autopsy_details LONGTEXT,
            mlr_requested_by_police INT DEFAULT 0,
            mlr_request_details LONGTEXT,
            mlr_jmo_details LONGTEXT
        )
    `);

    db.query(`
        INSERT IGNORE INTO users (id, username, password, role) VALUES 
        (1,'police','123','police'),
        (2,'doctor','123','doctor'),
        (3,'jmo','123','jmo'),
        (4,'admin','123','admin')
    `);
}

function auth(roles) {
    return (req, res, next) => {
        if (!req.session.user) return res.redirect("/");
        const allowedRoles = Array.isArray(roles) ? roles : [roles];
        if (!allowedRoles.includes(req.session.user.role)) {
            return res.status(430).send("Access denied");
        }
        next();
    };
}

// ================= ENTRY REGISTRY GATEWAY =================
app.get("/", (req, res) => {
    res.send(`
        <style>body{font-family:'Segoe UI',sans-serif; display:flex; justify-content:center; align-items:center; height:100vh; background:#f0f2f5; margin:0;}</style>
        <div style="background:white; padding:40px; border-radius:12px; box-shadow:0 8px 24px rgba(0,0,0,0.1); width:100%; max-width:400px;">
            <h2 style="text-align:center; color:#2c3e50; margin-bottom:30px;">MLEF & PMR OPERATIONAL PORTAL</h2>
            <form method="POST" action="/login">
                <label style="font-weight:600; color:#555;">Username</label>
                <input name="username" placeholder="Enter username" style="width:100%; padding:12px; margin: 6px 0 16px; border:1px solid #ccc; border-radius:6px; box-sizing:border-box;" required>
                <label style="font-weight:600; color:#555;">Password</label>
                <input type="password" name="password" placeholder="Enter password" style="width:100%; padding:12px; margin: 6px 0 24px; border:1px solid #ccc; border-radius:6px; box-sizing:border-box;" required>
                <button style="width:100%; padding:12px; background:#1a73e8; color:white; border:none; border-radius:6px; font-weight:bold; cursor:pointer;">Login</button>
            </form>
        </div>
    `);
});

app.post("/login", (req, res) => {
    db.query("SELECT * FROM users WHERE username=? AND password=?", [req.body.username, req.body.password], (err, r) => {
        if (!r || !r.length) return res.send("Invalid credentials");
        req.session.user = r[0];
        res.redirect("/" + r[0].role);
    });
});

app.get("/logout", (req, res) => {
    req.session.destroy();
    res.redirect("/");
});

// ================= POLICE CONSOLE MASTER DASHBOARD =================
app.get("/police", auth("police"), (req, res) => {
    const view = req.query.view || "pending"; 

    if (view === "create") {
        return res.send(`
            <style>
                body { font-family: 'Segoe UI', sans-serif; background: #f4f7f6; display: flex; height: 100vh; margin:0; }
                .sidebar { width: 280px; background: #2c3e50; padding: 20px; color: white; box-sizing: border-box; }
                .main-content { flex: 1; padding: 40px; display: flex; justify-content: center; align-items: center; }
                .form-block { background: white; padding: 40px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); width: 100%; max-width: 500px; }
                select, button { width:100%; padding: 12px; margin: 10px 0 20px; border-radius: 4px; border:1px solid #ccc; font-size:14px; box-sizing: border-box; }
                button { background: #1a73e8; color: white; border: none; font-weight: bold; cursor: pointer; }
            </style>
            <div class="sidebar">
                <h2>Operations</h2>
                <a href="/police" style="color: #bdc3c7; text-decoration: none; font-weight: bold;">⬅ Back to Registry</a>
            </div>
            <div class="main-content">
                <div class="form-block">
                    <h3 style="margin-top: 0; color: #2c3e50;">Initialize Legal Forensic Case</h3>
                    <form method="POST" action="/create-case">
                        <label style="font-weight: bold; color: #555;">Workflow Track Category Allocation:</label>
                        <select name="category">
                            <option value="clinical">Clinical Medico-Legal Route (MLEF / MLR)</option>
                            <option value="autopsy">Post-Mortem Autopsy Route (OMR / PMR)</option>
                        </select>
                        <button type="submit">Deploy New Registry Token</button>
                    </form>
                </div>
            </div>
        `);
    }

    db.query("SELECT * FROM cases ORDER BY id DESC", (err, queryResults) => {
        let html = `
        <style>
            body { font-family: 'Segoe UI', sans-serif; margin: 0; display: flex; height: 100vh; background: #f4f7f6; }
            .sidebar { width: 280px; background: #2c3e50; color: white; display: flex; flex-direction: column; padding: 20px 15px; box-sizing: border-box; position: fixed; height: 100vh; margin:0;}
            .sidebar h2 { font-size: 16px; margin: 0 0 25px 5px; border-bottom: 1px solid #4f5d73; padding-bottom: 10px; text-transform: uppercase; color: #ecf0f1; }
            .menu-category { font-size: 11px; font-weight: bold; color: #7f8c8d; text-transform: uppercase; padding-left: 8px; margin-top: 15px; margin-bottom: 8px;}
            .main-menu-item { background: #34495e; color: #fff; padding: 12px; border-radius: 6px; font-weight: bold; font-size: 14px; display: block; text-decoration: none; margin-bottom:20px;}
            .sidebar .logout-btn { margin-top: auto; background: #e74c3c; color: white; text-align: center; font-weight: bold; border-radius: 4px; padding: 12px; text-decoration: none; }
            .main-content { flex: 1; padding: 40px; margin-left: 280px; overflow-y: auto; }
            .case-card { background: white; padding: 22px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center; border-left: 5px solid #e67e22; }
            .case-card.completed { border-left-color: #2ecc71; }
            .case-card.autopsy-track { border-left-color: #9b59b6; }
            .btn-fill { background: #1a73e8; color: white; padding: 10px 20px; border-radius: 4px; text-decoration: none; font-size: 14px; font-weight: bold; display: inline-block; }
            .btn-mlr { background: #e67e22; color: white; padding: 10px 20px; border-radius: 4px; text-decoration: none; font-size: 14px; font-weight: bold; display: inline-block; }
            .btn-pdf { background: #dc2626; color: white; padding: 10px 20px; border-radius: 4px; text-decoration: none; font-size: 14px; font-weight: bold; display: inline-block; }
        </style>

        <div class="sidebar">
            <h2>Police Operations Console</h2>
            <div class="menu-category">Deployment</div>
            <a href="/police?view=create" class="main-menu-item">➕ Create New Case File</a>
            <a href="/logout" class="logout-btn">Logout</a>
        </div>

        <div class="main-content">
            <h2>Active Legal Registries</h2>
            ${(!queryResults || queryResults.length === 0) ? `<div style="background: white; padding: 20px; text-align: center; color:#7f8c8d;">No files generated.</div>` : ''}
            ${(queryResults || []).map(c => {
                const pA = JSON.parse(c.partA || "{}");
                const omrData = JSON.parse(c.omr || "{}");
                
                let actionControls = "";
                let identityText = "";

                if (c.category === 'clinical') {
                    identityText = pA.examinee_name ? `<br><b>Examinee:</b> ${pA.examinee_name}` : '';
                    
                    if (c.status === 'INITIALIZED') {
                        actionControls = `<a href="/partA/${c.id}" class="btn-fill">Fill Required Part A</a>`;
                    } else {
                        if (c.mlr_requested_by_police === 0) {
                            actionControls = `<a href="/police/request-mlr/${c.id}" class="btn-mlr">⚖️ Request Court MLR</a> `;
                        } else {
                            if (c.status !== 'MLR FINALIZED BY JMO') {
                                actionControls = `<span style="color:#7c3aed; font-weight:bold; font-size:13px; margin-right:10px;">⚖️ MLR Pending JMO</span> `;
                            }
                        }

                        if (c.status === 'MLEF FINALIZED BY JMO' || c.status === 'MLR FINALIZED BY JMO') {
                            actionControls += `<a href="/download-mlef/${c.id}" class="btn-fill" style="background:#059669;" target="_blank">📥 Download MLEF PDF</a>`;
                        }
                        if (c.status === 'MLR FINALIZED BY JMO') {
                            actionControls += ` <a href="/download-mlr/${c.id}" class="btn-pdf" target="_blank">🏛️ Download MLR PDF</a>`;
                        }
                    }
                } else {
                    identityText = omrData.deceased_name ? `<br><b>Deceased Subject:</b> ${omrData.deceased_name}` : '';
                    if (c.status === 'INITIALIZED') {
                        actionControls = `<a href="/police/omr/${c.id}" class="btn-fill" style="background:#9b59b6;">Fill Autopsy OMR Requisition</a>`;
                    } else if (c.status === 'AUTOPSY FINALIZED BY JMO') {
                        actionControls = `<a href="/download-autopsy/${c.id}" class="btn-pdf" target="_blank">💀 Download PMR Autopsy PDF</a>`;
                    } else {
                        actionControls = `<span style="color:#7f8c8d; font-size:13px; font-weight:bold;">⏳ Processing at Mortuary</span>`;
                    }
                }

                return `
                <div class="case-card ${c.category === 'autopsy' ? 'autopsy-track' : ''} ${c.status.includes('FINALIZED') ? 'completed' : ''}">
                    <div>
                        <strong style="font-size: 16px; color: #2c3e50;">Forensic Reference: #${c.id}</strong><br>
                        <span style="font-size: 14px; color: #57606f;">
                            Track: <b style="text-transform: uppercase;">${c.category}</b> | Status: <b style="color: #27ae60;">${c.status}</b>
                            ${identityText}
                        </span>
                    </div>
                    <div>${actionControls}</div>
                </div>
                `;
            }).join('')}
        </div>
        `;
        res.send(html);
    });
});

app.post("/create-case", auth("police"), (req, res) => {
    db.query("INSERT INTO cases (created_by, status, category, partA, partB, attachments, omr, autopsy_details, mlr_request_details, mlr_jmo_details) VALUES (?, 'INITIALIZED', ?, '{}', '{}', '[]', '{}', '{}', '{}', '{}')", [req.session.user.username, req.body.category], () => {
        res.redirect("/police");
    });
});

// ================= CLINICAL TRACK: REQUISITION ENTRY (PART A) =================
app.get("/partA/:id", auth("police"), (req, res) => {
    const caseId = req.params.id;
    const generatedSerialNo = `MLEF/2026/CL/${String(caseId).padStart(4, '0')}`;
    res.send(`
        <style>
            body { font-family: 'Segoe UI', sans-serif; background: #f4f6f9; padding: 40px; display: flex; justify-content: center; }
            .form-card { background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); width: 100%; max-width: 800px; }
            input[type="text"], input[type="date"], select, textarea { width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box; margin-top: 6px; margin-bottom:15px;}
            label { font-weight: bold; display: block; color: #34495e; font-size: 13px; }
            .btn-save { background: #1a73e8; color: white; border: none; padding: 14px 30px; font-weight: bold; border-radius: 4px; cursor: pointer; width: 100%; font-size: 15px; }
            .sig-box { background:#eef2f6; border:2px dashed #cbd5e1; border-radius:6px; height:110px; margin-top:6px; position:relative; }
            canvas { width:100%; height:100%; cursor:crosshair; }
        </style>
        <div class="form-card">
            <h2>PART A: CLINICAL MEDICAL LEGAL REQUISITION FORM</h2>
            <form method="POST" action="/partA/${caseId}">
                <label>1. Police Station:</label>
                <input type="text" name="police_station" required>
                
                <label>2. Date of Issue:</label>
                <input type="date" name="date_of_issue" value="2026-05-30" required>
                
                <label>3. No:</label>
                <input type="text" name="mlef_serial_no" value="${generatedSerialNo}" readonly style="background:#f1f5f9;">

                <label>4. Full Name and Address of the examinee:</label>
                <textarea name="examinee_name" rows="3" required></textarea>
                
                <label>5. Date of Birth:</label>
                <input type="date" name="examinee_dob" required>
                
                <label>6. Age:</label>
                <input type="text" name="examinee_age" required>

                <label>Gender:</label>
                <select name="examinee_sex" required>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                </select>

                <label>7. Reason for referring for examination:</label>
                <textarea name="incident_history" rows="3" required></textarea>
                
                <label>8. Police Officer Issuing (Rank / Reg No):</label>
                <input type="text" name="io_rank_reg" required>

                <label>Handwritten Name:</label>
                <input type="text" name="io_name" required>

                <label>Police Officer Signature Pad:</label>
                <div class="sig-box">
                    <canvas id="police-sig-pad"></canvas>
                </div>
                <input type="hidden" name="police_signature_stream" id="police_signature_stream">

                <button type="submit" class="btn-save" style="margin-top:20px;">💾 Commit Requisition to Medical Track</button>
            </form>
        </div>
        <script>
            const canvas = document.getElementById("police-sig-pad");
            const ctx = canvas.getContext("2d");
            canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight;
            ctx.strokeStyle = "#1a73e8"; ctx.lineWidth = 2;
            let drawing = false;
            canvas.addEventListener("mousedown", () => drawing = true);
            canvas.addEventListener("mouseup", () => { drawing = false; ctx.beginPath(); });
            canvas.addEventListener("mousemove", (e) => {
                if(!drawing) return;
                const rect = canvas.getBoundingClientRect();
                ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                ctx.stroke();
            });
            document.querySelector("form").addEventListener("submit", () => {
                document.getElementById("police_signature_stream").value = canvas.toDataURL();
            });
        </script>
    `);
});

app.post("/partA/:id", auth("police"), (req, res) => {
    db.query("UPDATE cases SET partA = ?, status = 'PENDING_PART_B' WHERE id = ?", [JSON.stringify(req.body), req.params.id], () => {
        res.redirect("/police");
    });
});

// ================= POLICE DEMAND FOR COURT MLR REQUISITIONS =================
app.get("/police/request-mlr/:id", auth("police"), (req, res) => {
    const caseId = req.params.id;
    db.query("SELECT partA FROM cases WHERE id=?", [caseId], (err, r) => {
        const pA = JSON.parse(r[0].partA || "{}");
        res.send(`
            <style>
                body { font-family: 'Segoe UI', sans-serif; background: #f4f6f9; padding: 40px; display: flex; justify-content: center; }
                .form-card { background: white; padding: 40px; border-radius: 12px; width: 100%; max-width: 600px; box-shadow:0 4px 10px rgba(0,0,0,0.05); }
                input[type="text"], input[type="date"] { width: 100%; padding: 10px; margin: 6px 0 16px; border: 1px solid #ccc; border-radius:4px; }
                label { font-weight:bold; color:#34495e;}
                button { background: #e67e22; color:white; border:none; padding:12px; width:100%; border-radius:4px; font-weight:bold; cursor:pointer;}
            </style>
            <div class="form-card">
                <h2>⚖️ Request Court Medico-Legal Report (MLR)</h2>
                <form method="POST" action="/police/request-mlr/${caseId}">
                    <label>Serial No:</label>
                    <input type="text" name="mlr_serial_no" value="MLR-SR-${caseId}" readonly style="background:#f1f5f9;">
                    <label>Medico-Legal Form No:</label>
                    <input type="text" name="mlef_form_no" value="${pA.mlef_serial_no || ''}" readonly style="background:#f1f5f9;">
                    <label>Magistrate's Court:</label>
                    <input type="text" name="magistrate_court" required>
                    <label>Date of Issue:</label>
                    <input type="date" name="mlr_date_of_issue" value="2026-05-30" required>
                    <label>Case No:</label>
                    <input type="text" name="court_case_no" required>
                    <label>Police Station:</label>
                    <input type="text" name="police_station" value="${pA.police_station || ''}" readonly style="background:#f1f5f9;">
                    <label>Date of Trial:</label>
                    <input type="date" name="date_of_trial" required>
                    <button type="submit">Transmit MLR Demands to Consultant JMO</button>
                </form>
            </div>
        `);
    });
});

app.post("/police/request-mlr/:id", auth("police"), (req, res) => {
    db.query("UPDATE cases SET mlr_requested_by_police = 1, mlr_request_details = ? WHERE id = ?", [JSON.stringify(req.body), req.params.id], () => {
        res.redirect("/police");
    });
});

// ================= CLINICAL TRACK: MEDICAL CLINICAL PROFILE (PART B) =================
app.get("/partB/:id", auth(["doctor", "jmo"]), (req, res) => {
    const caseId = req.params.id;
    const userRole = req.session.user.role;

    db.query("SELECT * FROM cases WHERE id = ?", [caseId], (err, results) => {
        const cData = results[0];
        const isAlreadyVerified = cData.status.includes('FINALIZED BY JMO');

        let pA = JSON.parse(cData.partA || "{}");
        let pB = JSON.parse(cData.partB || "{}");
        let attachmentsList = JSON.parse(cData.attachments || "[]");
        let jmoDetails = JSON.parse(cData.mlr_jmo_details || "{}");

        let uploadComponent = "";
        if (userRole === 'doctor' && !isAlreadyVerified) {
            uploadComponent = `
                <div style="background:#f8fafc; border:2px dashed #cbd5e1; padding:20px; border-radius:6px; margin-top:10px;">
                    <label><b>🔬 Upload Medical Investigation Results (Images / PDFs):</b></label>
                    <input type="file" name="investigation_files" multiple style="margin-top:10px;">
                </div>`;
        } else {
            uploadComponent = `<div style="background:#f1f5f9; padding:15px; border-radius:6px; margin-top:10px;">
                <label><b>🔬 View/Download Doctor Uploaded Investigation Results:</b></label><br>`;
            if(attachmentsList.length === 0) {
                uploadComponent += `<span style="font-size:12px; color:#64748b; font-style:italic;">No investigative lab files attached.</span>`;
            } else {
                attachmentsList.forEach((f, idx) => {
                    uploadComponent += `<a href="/download-attachment/${caseId}/${idx}" target="_blank" style="display:inline-block; margin-top:5px; background:#1e293b; color:white; text-decoration:none; padding:5px 10px; border-radius:4px; font-size:12px; font-weight:bold; margin-right:5px;">📥 Download ${f.name}</a>`;
                });
            }
            uploadComponent += `</div>`;
        }

        // --- CRITICAL LOCKED PARAMETERS CONFIGURATION ---
        const lockAdmissionFields = (userRole === 'jmo' || isAlreadyVerified);
        const lockClinicalHarmFields = isAlreadyVerified; // Unlocked for JMO to override/correct clinical injuries if unfinalized.

        // --- EXPLICIT SECURITY COMPLIANCE FOR SECTIONS 10 & 11 ---
        // STRICT RULE: Under no circumstances can the JMO edit Section 10 or Section 11 parameters.
        const lockSection10And11 = (userRole === 'jmo' || isAlreadyVerified);

        const adminLockedAttr = lockAdmissionFields ? 'readonly style="background:#e2e8f0; color:#475569;"' : '';
        const clinicalHarmLockedAttr = lockClinicalHarmFields ? 'readonly style="background:#e2e8f0; color:#475569;"' : '';
        const clinicalHarmDisabledAttr = lockClinicalHarmFields ? 'disabled' : '';

        const frozenSec10And11LockedAttr = lockSection10And11 ? 'readonly style="background:#e2e8f0; color:#475569;"' : '';
        const frozenSec10And11DisabledAttr = lockSection10And11 ? 'disabled' : '';

        // Extract complex checklist values
        const weaponVal = pB.causative_weapon || "";
        const hurtVal = pB.category_of_hurt || "";
        const alcoholVal = pB.alcohol_examination || "";
        const drugVal = pB.drug_examination || "";

        res.send(`
            <style>
                body { font-family: 'Segoe UI', sans-serif; background: #f0f4f8; padding: 40px; display:flex; justify-content:center; }
                .form-card { background: white; padding: 40px; border-radius: 12px; width: 100%; max-width: 850px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); }
                input[type="text"], input[type="date"], input[type="time"], textarea, select { width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; margin-top: 6px; margin-bottom:12px; }
                label { font-weight: bold; color: #1e293b; font-size: 13px; display:block; }
                .section-header { background: #27ae60; color: white; padding: 8px 12px; font-weight: bold; font-size: 14px; margin-top: 20px; border-radius:4px; }
                .sig-box { background:#f8fafc; border:2px dashed #cbd5e1; border-radius:6px; height:110px; margin-top:6px; position:relative; }
                canvas { width:100%; height:100%; cursor: crosshair; touch-action: none; }
                .btn-submit { background:#27ae60; color:white; border:none; padding:15px; border-radius:6px; font-weight:bold; cursor:pointer; width:100%; font-size:16px; margin-top:25px;}
                .lock-alert { background: #fef2f2; border: 1px solid #fee2e2; color: #991b1b; padding: 15px; border-radius: 6px; font-weight: bold; margin-bottom: 20px; text-align: center; }
                .checkbox-group { margin: 8px 0 16px 0; padding: 10px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; }
                .checkbox-group label { display: inline-block; font-weight: normal; margin-right: 15px; cursor: pointer; }
                .flex-row { display: flex; gap: 15px; }
                .flex-row div { flex: 1; }
            </style>
            <div class="form-card">
                ${isAlreadyVerified ? `<div class="lock-alert">🔒 ARCHIVAL RECORD LOCK: This file has been fully verified and locked by the Consultant JMO. Forms are read-only.</div>` : ''}
                <h2>PART B: CLINICAL MEDICO-LEGAL PROFILE ENTRY (MLEF)</h2>
                <form id="formB" method="POST" action="/partB/${caseId}" enctype="multipart/form-data">
                    
                    <div class="section-header">9. Admission Fields</div>
                    <label>Hospital:</label>
                    <input type="text" name="admission_hospital" value="${pB.admission_hospital || ''}" ${adminLockedAttr} required>
                    <label>Ward:</label>
                    <input type="text" name="admission_ward" value="${pB.admission_ward || ''}" ${adminLockedAttr} required>
                    <div class="flex-row">
                        <div>
                            <label>Date:</label>
                            <input type="date" name="admission_date" value="${pB.admission_date || ''}" ${adminLockedAttr} required>
                        </div>
                        <div>
                            <label>Time:</label>
                            <input type="time" name="admission_time" value="${pB.admission_time || ''}" ${adminLockedAttr} required>
                        </div>
                    </div>
                    <label>B. H. T. No:</label>
                    <input type="text" name="admission_bht_no" value="${pB.admission_bht_no || ''}" ${adminLockedAttr} required>

                    <div class="section-header" style="background: #1e3a8a;">10. Examination Fields (JMO WRITE FREEZE)</div>
                    <div class="flex-row">
                        <div>
                            <label>Date of Examination:</label>
                            <input type="date" name="examination_date" value="${pB.examination_date || ''}" ${frozenSec10And11LockedAttr} required>
                        </div>
                        <div>
                            <label>Time of Examination:</label>
                            <input type="time" name="examination_time" value="${pB.examination_time || ''}" ${frozenSec10And11LockedAttr} required>
                        </div>
                    </div>
                    <label>Place:</label>
                    <input type="text" name="examination_place" value="${pB.examination_place || ''}" ${frozenSec10And11LockedAttr} required>

                    <div class="section-header" style="background: #1e3a8a;">11. Discharge & Certification Details (JMO WRITE FREEZE)</div>
                    <label>Date of discharge:</label>
                    <input type="date" name="discharge_date" value="${pB.discharge_date || ''}" ${frozenSec10And11LockedAttr}>
                    <label>Ref No:</label>
                    <input type="text" name="medical_ref_no" value="${pB.medical_ref_no || ''}" ${frozenSec10And11LockedAttr}>
                    <label>Full Name, qualifications, SLMC Reg No. Designation of the Examining Medical Officer:</label>
                    <textarea name="mo_credentials" rows="2" ${frozenSec10And11LockedAttr} required>${pB.mo_credentials || ''}</textarea>

                    <label>Medical Officer Authorizing Signature Pad:</label>
                    <div class="sig-box">
                        <canvas id="doc-canvas"></canvas>
                    </div>
                    <input type="hidden" name="doctor_signature_stream" id="doctor_signature_stream" value="${pB.doctor_signature_stream || ''}">

                    <div class="section-header">12. Nature of the bodily harm</div>
                    <div style="margin:10px 0;">
                        <input type="checkbox" name="harm_abrasion" value="1" ${pB.harm_abrasion ? 'checked':''} ${clinicalHarmDisabledAttr}> Abrasion &nbsp;
                        <input type="checkbox" name="harm_contusion" value="1" ${pB.harm_contusion ? 'checked':''} ${clinicalHarmDisabledAttr}> Contusion &nbsp;
                        <input type="checkbox" name="harm_laceration" value="1" ${pB.harm_laceration ? 'checked':''} ${clinicalHarmDisabledAttr}> Laceration &nbsp;
                        <input type="checkbox" name="harm_stab" value="1" ${pB.harm_stab ? 'checked':''} ${clinicalHarmDisabledAttr}> Stab &nbsp;
                        <input type="checkbox" name="harm_cut" value="1" ${pB.harm_cut ? 'checked':''} ${clinicalHarmDisabledAttr}> Cut &nbsp;
                        <input type="checkbox" name="harm_fracture" value="1" ${pB.harm_fracture ? 'checked':''} ${clinicalHarmDisabledAttr}> Fracture &nbsp;<br>
                        <input type="checkbox" name="harm_firearm" value="1" ${pB.harm_firearm ? 'checked':''} ${clinicalHarmDisabledAttr}> Firearm inj. &nbsp;
                        <input type="checkbox" name="harm_burns" value="1" ${pB.harm_burns ? 'checked':''} ${clinicalHarmDisabledAttr}> Burns &nbsp;
                        <input type="checkbox" name="harm_bite" value="1" ${pB.harm_bite ? 'checked':''} ${clinicalHarmDisabledAttr}> Bite &nbsp;
                        <input type="checkbox" name="harm_dislocation" value="1" ${pB.harm_dislocation ? 'checked':''} ${clinicalHarmDisabledAttr}> Dislocation/Subluxation &nbsp;
                        <input type="checkbox" name="harm_explosive" value="1" ${pB.harm_explosive ? 'checked':''} ${clinicalHarmDisabledAttr}> Explosive inj. &nbsp;
                        <input type="checkbox" name="harm_none" value="1" ${pB.harm_none ? 'checked':''} ${clinicalHarmDisabledAttr}> None
                    </div>
                    <label>Internal injuries:</label>
                    <textarea name="internal_injuries" rows="2" ${clinicalHarmLockedAttr}>${pB.internal_injuries || ''}</textarea>
                    <label>Others:</label>
                    <textarea name="other_injuries" rows="2" ${clinicalHarmLockedAttr}>${pB.other_injuries || ''}</textarea>

                    <div class="section-header">13. Nature of Causative Weapon</div>
                    <div class="checkbox-group">
                        <label><input type="checkbox" name="causative_weapon[]" value="Blunt" ${weaponVal.includes('Blunt')?'checked':''} ${clinicalHarmDisabledAttr}> Blunt</label>
                        <label><input type="checkbox" name="causative_weapon[]" value="Sharp" ${weaponVal.includes('Sharp')?'checked':''} ${clinicalHarmDisabledAttr}> Sharp</label>
                        <label><input type="checkbox" name="causative_weapon[]" value="Firearm" ${weaponVal.includes('Firearm')?'checked':''} ${clinicalHarmDisabledAttr}> Firearm</label>
                        <label><input type="checkbox" name="causative_weapon[]" value="Explosive devices" ${weaponVal.includes('Explosive devices')?'checked':''} ${clinicalHarmDisabledAttr}> Explosive devices</label>
                        <label><input type="checkbox" name="causative_weapon[]" value="Others" ${weaponVal.includes('Others')?'checked':''} ${clinicalHarmDisabledAttr}> Others</label>
                    </div>

                    <div class="section-header">14. Category of Hurt</div>
                    <div class="checkbox-group">
                        <label><input type="checkbox" name="category_of_hurt[]" value="Non - grievous" ${hurtVal.includes('Non - grievous')?'checked':''} ${clinicalHarmDisabledAttr}> Non - grievous</label>
                        <label><input type="checkbox" name="category_of_hurt[]" value="Grievous" ${hurtVal.includes('Grievous')?'checked':''} ${clinicalHarmDisabledAttr}> Grievous</label>
                        <label><input type="checkbox" name="category_of_hurt[]" value="Fatal in ordinary course of nature" ${hurtVal.includes('Fatal in ordinary course of nature')?'checked':''} ${clinicalHarmDisabledAttr}> Fatal in ordinary course of nature</label>
                    </div>
                    
                    <label>If Grievous, does it endanger life?</label>
                    <div class="checkbox-group">
                        <label><input type="radio" name="endangers_life" value="Yes" ${pB.endangers_life === 'Yes'?'checked':''} ${clinicalHarmDisabledAttr}> Yes</label>
                        <label><input type="radio" name="endangers_life" value="No" ${pB.endangers_life === 'No'?'checked':''} ${clinicalHarmDisabledAttr}> No</label>
                    </div>

                    <div class="section-header">15 & 16. Substance Intoxication Examinations</div>
                    <label>15. Examination for consumption of alcohol:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" name="alcohol_examination[]" value="Breathing smelling" ${alcoholVal.includes('Breathing smelling')?'checked':''} ${clinicalHarmDisabledAttr}> Breathing smelling</label>
                        <label><input type="checkbox" name="alcohol_examination[]" value="Under influence" ${alcoholVal.includes('Under influence')?'checked':''} ${clinicalHarmDisabledAttr}> Under influence</label>
                        <label><input type="checkbox" name="alcohol_examination[]" value="Negative" ${alcoholVal.includes('Negative')?'checked':''} ${clinicalHarmDisabledAttr}> Negative</label>
                    </div>

                    <label>16. Examinations for consumption of drugs:</label>
                    <div class="checkbox-group">
                        <label><input type="checkbox" name="drug_examination[]" value="Consumed" ${drugVal.includes('Consumed')?'checked':''} ${clinicalHarmDisabledAttr}> Consumed</label>
                        <label><input type="checkbox" name="drug_examination[]" value="Under influence" ${drugVal.includes('Under influence')?'checked':''} ${clinicalHarmDisabledAttr}> Under influence</label>
                        <label><input type="checkbox" name="drug_examination[]" value="Negative" ${drugVal.includes('Negative')?'checked':''} ${clinicalHarmDisabledAttr}> Negative</label>
                    </div>

                    <div class="section-header">17. Examination of alleged sexual assault</div>
                    <label>a. Brief history given by examinee:</label>
                    <textarea name="sexual_assault_history" rows="2" ${clinicalHarmLockedAttr}>${pB.sexual_assault_history || ''}</textarea>
                    <label>b. Findings of examination relevant to given history:</label>
                    <div style="margin:5px 0;">
                        <input type="checkbox" name="sa_finding_vaginal" value="1" ${pB.sa_finding_vaginal ? 'checked':''} ${clinicalHarmDisabledAttr}> i. Signs of vaginal/ hymen penetration present <br>
                        <input type="checkbox" name="sa_finding_anal" value="1" ${pB.sa_finding_anal ? 'checked':''} ${clinicalHarmDisabledAttr}> ii. Signs of anal penetration present <br>
                        <input type="checkbox" name="sa_finding_interlabial" value="1" ${pB.sa_finding_interlabial ? 'checked':''} ${clinicalHarmDisabledAttr}> iii. Signs Consistent with inter labial penetration present
                    </div>

                    <div class="section-header">18, 19 & 20. Medical Interventions</div>
                    <label>18. Investigations:</label>
                    <input type="text" name="clinical_investigations" value="${pB.clinical_investigations || ''}" ${clinicalHarmLockedAttr}>
                    <label>19. Referrals:</label>
                    <input type="text" name="clinical_referrals" value="${pB.clinical_referrals || ''}" ${clinicalHarmLockedAttr}>
                    <label>20. Other opinions/Recommendation:</label>
                    <input type="text" name="clinical_recommendations" value="${pB.clinical_recommendations || ''}" ${clinicalHarmLockedAttr}>

                    <div class="section-header">21. Medical Certification Audit Parameters</div>
                    <label>Remarks:</label>
                    <textarea name="general_remarks" rows="2" ${clinicalHarmLockedAttr}>${pB.general_remarks || ''}</textarea>

                    ${uploadComponent}

                    ${(userRole === 'jmo') ? `
                        <div class="section-header" style="background:#7c3aed;">22. Forensic Specialist Audit & Verification Notes (JMO Matrix Only)</div>
                        <label>JMO Audit Verification Notes & Remarks:</label>
                        <textarea name="jmo_review_notes" rows="3" ${isAlreadyVerified ? 'readonly style="background:#e2e8f0;"' : ''} required>${jmoDetails.jmo_review_notes || ''}</textarea>
                        <label>JMO Full Name, Credentials & Registration Seal:</label>
                        <input type="text" name="jmo_credentials" value="${jmoDetails.jmo_credentials || 'Dr. J.K. Perera, MD (Forensic Medicine), SLMC 9984'}" ${isAlreadyVerified ? 'readonly style="background:#e2e8f0;"' : ''} required>
                        <label>Affix JMO Forensic Signature Pad:</label>
                        <div class="sig-box" style="border-color:#7c3aed;">
                            <canvas id="jmo-canvas"></canvas>
                        </div>
                        <input type="hidden" name="jmo_counter_signature_stream" id="jmo_counter_signature_stream" value="${jmoDetails.jmo_counter_signature_stream || ''}">
                    ` : ''}

                    ${!isAlreadyVerified ? `
                        <button type="submit" class="btn-submit" style="${userRole === 'jmo' ? 'background:#7c3aed;' : ''}">
                            ${userRole === 'jmo' ? '🔒 Verify, Update Profile & Generate Certified MLEF' : '💾 Commit Part B Clinical Metrics'}
                        </button>
                    ` : `
                        <div style="margin-top: 25px; text-align: center;">
                            <a href="/download-mlef/${caseId}" target="_blank" style="background:#7c3aed; padding:15px; color:white; font-weight:bold; text-decoration:none; display:block; border-radius:6px; font-size:16px;">📥 Render and Print Certified MLEF PDF</a>
                        </div>
                    `}
                </form>
            </div>
            <script>
                function initSignaturePad(canvasId, strokeStyleColor, isLocked) {
                    const canvas = document.getElementById(canvasId);
                    if (!canvas) return null;
                    
                    const ctx = canvas.getContext("2d");
                    canvas.width = canvas.offsetWidth; 
                    canvas.height = canvas.offsetHeight;
                    ctx.strokeStyle = strokeStyleColor; 
                    ctx.lineWidth = 2.5;
                    ctx.lineCap = "round";
                    ctx.lineJoin = "round";
                    
                    if (isLocked) return ctx;

                    let drawing = false;

                    function getCoordinates(e) {
                        const rect = canvas.getBoundingClientRect();
                        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
                        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
                        return { x: clientX - rect.left, y: clientY - rect.top };
                    }

                    function startDrawing(e) {
                        drawing = true;
                        const coords = getCoordinates(e);
                        ctx.beginPath();
                        ctx.moveTo(coords.x, coords.y);
                        e.preventDefault();
                    }

                    function draw(e) {
                        if (!drawing) return;
                        const coords = getCoordinates(e);
                        ctx.lineTo(coords.x, coords.y);
                        ctx.stroke();
                        e.preventDefault();
                    }

                    function stopDrawing() {
                        drawing = false;
                        ctx.beginPath();
                    }

                    canvas.addEventListener("mousedown", startDrawing);
                    canvas.addEventListener("mousemove", draw);
                    window.addEventListener("mouseup", stopDrawing);

                    canvas.addEventListener("touchstart", startDrawing);
                    canvas.addEventListener("touchmove", draw);
                    window.addEventListener("touchend", stopDrawing);

                    return ctx;
                }

                // Strict Lockdown of Examining Medical Officer's parameters
                const blockSection10And11 = ${lockSection10And11};
                const isFinalized = ${isAlreadyVerified};

                const dCtx = initSignaturePad("doc-canvas", "#27ae60", blockSection10And11);
                const existingDocSig = document.getElementById("doctor_signature_stream").value;
                if(existingDocSig && dCtx) {
                    const img = new Image(); img.src = existingDocSig;
                    img.onload = () => dCtx.drawImage(img, 0, 0);
                }

                if ("${userRole}" === "jmo") {
                    const jCtx = initSignaturePad("jmo-canvas", "#7c3aed", isFinalized);
                    const existingJmoSig = document.getElementById("jmo_counter_signature_stream").value;
                    if(existingJmoSig && jCtx) {
                        const imgJ = new Image(); imgJ.src = existingJmoSig;
                        imgJ.onload = () => jCtx.drawImage(imgJ, 0, 0);
                    }
                }

                document.getElementById("formB").addEventListener("submit", (e) => {
                    if (!blockSection10And11) {
                        const docCanvas = document.getElementById("doc-canvas");
                        document.getElementById("doctor_signature_stream").value = docCanvas.toDataURL();
                    }
                    if ("${userRole}" === "jmo" && !isFinalized) {
                        const jmoCanvas = document.getElementById("jmo-canvas");
                        document.getElementById("jmo_counter_signature_stream").value = jmoCanvas.toDataURL();
                    }
                });
            </script>
        `);
    });
});

app.post("/partB/:id", auth(["doctor", "jmo"]), upload.array("investigation_files"), (req, res) => {
    const caseId = req.params.id;
    db.query("SELECT status, partB FROM cases WHERE id = ?", [caseId], (err, statusCheck) => {
        if (statusCheck[0].status.includes('FINALIZED BY JMO')) {
            return res.status(403).send("Write block active.");
        }

        let existingPartB = JSON.parse(statusCheck[0].partB || "{}");
        let inputData = { ...req.body };
        
        // Setup complex parameters
        if (inputData.examination_date && inputData.examination_time) {
            inputData.examination_date_time = `${inputData.examination_date} at ${inputData.examination_time}`;
        }

        // Checklist normalization arrays
        if (Array.isArray(inputData.causative_weapon)) inputData.causative_weapon = inputData.causative_weapon.join(", ");
        if (Array.isArray(inputData.category_of_hurt)) inputData.category_of_hurt = inputData.category_of_hurt.join(", ");
        if (Array.isArray(inputData.alcohol_examination)) inputData.alcohol_examination = inputData.alcohol_examination.join(", ");
        if (Array.isArray(inputData.drug_examination)) inputData.drug_examination = inputData.drug_examination.join(", ");

        // Strict fallback reinforcement strategy for JMO submissions
        if (req.session.user.role === 'jmo') {
            // Re-enforce Section 10 and 11 parameters from database, overriding any modification attempts
            inputData.examination_date = existingPartB.examination_date;
            inputData.examination_time = existingPartB.examination_time;
            inputData.examination_date_time = existingPartB.examination_date_time;
            inputData.examination_place = existingPartB.examination_place;
            inputData.discharge_date = existingPartB.discharge_date;
            inputData.medical_ref_no = existingPartB.medical_ref_no;
            inputData.mo_credentials = existingPartB.mo_credentials;
            inputData.doctor_signature_stream = existingPartB.doctor_signature_stream;
        }

        let updatedPartB = Object.assign({}, existingPartB, inputData);

        if (req.session.user.role === 'jmo') {
            db.query("UPDATE cases SET partB = ?, mlr_jmo_details = ?, status = 'MLEF FINALIZED BY JMO' WHERE id = ?", 
            [JSON.stringify(updatedPartB), JSON.stringify(inputData), caseId], () => {
                res.redirect(`/download-mlef/${caseId}`);
            });
        } else {
            let structuredFiles = [];
            if (req.files && req.files.length > 0) {
                structuredFiles = req.files.map(f => ({
                    name: f.originalname,
                    mimetype: f.mimetype,
                    size: f.size,
                    base64Stream: f.buffer.toString("base64")
                }));
            }
            db.query("UPDATE cases SET partB = ?, attachments = ?, status = 'PART_B_SIGNED_BY_DOCTOR' WHERE id = ?", 
            [JSON.stringify(updatedPartB), JSON.stringify(structuredFiles), caseId], () => {
                res.redirect("/doctor");
            });
        }
    });
});

app.get("/download-attachment/:id/:idx", auth(["jmo", "doctor"]), (req, res) => {
    db.query("SELECT attachments FROM cases WHERE id=?", [req.params.id], (err, r) => {
        const arr = JSON.parse(r[0].attachments || "[]");
        const file = arr[parseInt(req.params.idx)];
        if(!file) return res.send("File index mismatch");
        res.setHeader("Content-Type", file.mimetype);
        res.setHeader("Content-Disposition", `attachment; filename="${file.name}"`);
        res.send(Buffer.from(file.base64Stream, "base64"));
    });
});

// ================= DOCTOR DESK DASHBOARD =================
app.get("/doctor", auth("doctor"), (req, res) => {
    db.query("SELECT * FROM cases WHERE category='clinical' AND status='PENDING_PART_B' ORDER BY id DESC", (err, queryResults) => {
        let html = `
        <style>
            body { font-family: 'Segoe UI', sans-serif; margin: 0; display: flex; height: 100vh; background: #f4f7f6; }
            .sidebar { width: 280px; background: #1e293b; color: white; display: flex; flex-direction: column; padding: 20px 15px; box-sizing: border-box; position: fixed; height: 100vh; margin:0;}
            .sidebar h2 { font-size: 16px; margin: 0 0 25px 5px; border-bottom: 1px solid #475569; padding-bottom: 10px; text-transform: uppercase; color: #ecf0f1; }
            .menu-category { font-size: 11px; font-weight: bold; color: #94a3b8; text-transform: uppercase; padding-left: 8px; margin-top: 15px; margin-bottom: 8px;}
            .main-menu-item { background: #334155; color: #fff; padding: 12px; border-radius: 6px; font-weight: bold; font-size: 14px; display: block; text-decoration: none; margin-bottom:20px; text-align: center;}
            .sidebar .logout-btn { margin-top: auto; background: #e74c3c; color: white; text-align: center; font-weight: bold; border-radius: 4px; padding: 12px; text-decoration: none; }
            .main-content { flex: 1; padding: 40px; margin-left: 280px; overflow-y: auto; }
            .case-card { background: white; padding: 22px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); margin-bottom: 15px; display: flex; justify-content: space-between; align-items: center; border-left: 5px solid #27ae60; }
            .btn-fill { background: #27ae60; color: white; padding: 10px 20px; border-radius: 4px; text-decoration: none; font-size: 14px; font-weight: bold; display: inline-block; }
        </style>

        <div class="sidebar">
            <h2>Medical Hub Console</h2>
            <div class="menu-category">Account</div>
            <a href="/logout" class="logout-btn">Logout</a>
        </div>

        <div class="main-content">
            <h2>🩺 Clinical Cases Awaiting Part B Profile</h2>
            ${(!queryResults || queryResults.length === 0) ? `<div style="background: white; padding: 20px; text-align: center; color:#7f8c8d; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">No clinical cases currently assigned or awaiting medical profile input.</div>` : ''}
            ${(queryResults || []).map(c => {
                const pA = JSON.parse(c.partA || "{}");
                return `
                <div class="case-card">
                    <div>
                        <strong style="font-size: 16px; color: #2c3e50;">Forensic Reference: #${c.id}</strong><br>
                        <span style="font-size: 14px; color: #57606f;">
                            <b>Examinee:</b> ${pA.examinee_name || 'N/A'} <br>
                            <b>Police Station:</b> ${pA.police_station || 'N/A'} | Status: <b style="color: #e67e22;">Awaiting Doctor Action</b>
                        </span>
                    </div>
                    <div>
                        <a href="/partB/${c.id}" class="btn-fill">✍️ Fill Part B Form</a>
                    </div>
                </div>
                `;
            }).join('')}
        </div>
        `;
        res.send(html);
    });
});

// ================= JMO INTERACTIVE MULTI-TRACK MASTER DESK =================
app.get("/jmo", auth("jmo"), (req, res) => {
    db.query("SELECT * FROM cases ORDER BY id DESC", (err, queryResults) => {
        let html = `
        <style>
            body { font-family:'Segoe UI', sans-serif; background:#f8fafc; padding:40px;}
            .card { background:white; padding:20px; border-radius:8px; margin-bottom:15px; box-shadow:0 2px 5px rgba(0,0,0,0.02); display:flex; justify-content:space-between; align-items:center; }
            .badge { background:#7c3aed; color:white; font-size:11px; padding:3px 8px; border-radius:10px; font-weight:bold; }
            a { text-decoration:none; padding:8px 15px; border-radius:4px; font-weight:bold; font-size:13px; color:white;}
        </style>
        <h2>🏛️ Consultant JMO Forensic Registry Track Master Desk</h2>`;
        
        (queryResults || []).forEach(c => {
            let contextControls = "";
            const isClinicalFinalized = c.status.includes('FINALIZED BY JMO');

            if (c.category === 'clinical') {
                contextControls += `<a href="/partB/${c.id}" style="background:${isClinicalFinalized ? '#64748b' : '#27ae60'}; margin-right:5px;">
                    ${isClinicalFinalized ? '👁️ View Closed Form' : '⚖️ Verify & Edit Part B MLEF'}
                </a> `;
                
                if (c.mlr_requested_by_police === 1) {
                    const isMlrFinalized = c.status === 'MLR FINALIZED BY JMO';
                    contextControls += `<a href="/jmo/fill-mlr/${c.id}" style="background:${isMlrFinalized ? '#64748b' : '#e67e22'}; margin-right:5px;">
                        ${isMlrFinalized ? '👁️ View Closed MLR' : '🏛️ Process Court MLR Form'}
                    </a> `;
                }
            } else {
                const isAutopsyFinalized = c.status === 'AUTOPSY FINALIZED BY JMO';
                contextControls += `<a href="/jmo/autopsy/${c.id}" style="background:${isAutopsyFinalized ? '#64748b' : '#9b59b6'};">
                    ${isAutopsyFinalized ? '👁️ View Closed PMR' : '💀 Execute Autopsy PMR Sheet'}
                </a> `;
            }

            html += `
                <div class="card">
                    <div>
                        <b>Case Token Reference ID: #${c.id}</b> [Track: <b style="text-transform:uppercase;">${c.category}</b>] <br>
                        <span style="color:#64748b; font-size:13px;">Status Key: <b>${c.status}</b> ${c.mlr_requested_by_police===1 ? '<span class="badge">Court MLR Requested</span>':''}</span>
                    </div>
                    <div>${contextControls}</div>
                </div>
            `;
        });
        res.send(html);
    });
});

// ================= JMO COURT MLR FORM MATRIX =================
app.get("/jmo/fill-mlr/:id", auth("jmo"), (req, res) => {
    const caseId = req.params.id;
    db.query("SELECT * FROM cases WHERE id=?", [caseId], (err, r) => {
        const c = r[0];
        const isMlrLocked = c.status === 'MLR FINALIZED BY JMO';

        const pA = JSON.parse(c.partA || "{}");
        const pB = JSON.parse(c.partB || "{}");
        const reqDetails = JSON.parse(c.mlr_request_details || "{}");
        const jmoMLR = JSON.parse(c.mlr_jmo_details || "{}");

        let html = `
            <style>
                body { font-family:'Segoe UI',sans-serif; background:#f8fafc; padding:40px; display:flex; justify-content:center;}
                .box { background:white; padding:40px; border-radius:12px; width:100%; max-width:800px; box-shadow:0 4px 10px rgba(0,0,0,0.05); }
                input[type="text"], textarea { width:100%; padding:10px; background:#f1f5f9; color:#334155; border:1px solid #cbd5e1; border-radius:6px; margin-bottom:12px; }
                label { font-weight:bold; color:#1e293b; font-size:13px;}
                .lock-alert { background: #fef2f2; border: 1px solid #fee2e2; color: #991b1b; padding: 15px; border-radius: 6px; font-weight: bold; margin-bottom: 20px; text-align: center; }
                .banner { background: #1e293b; color: white; padding: 6px 12px; font-weight: bold; margin-bottom: 15px; font-size: 13px; border-radius: 4px; }
            </style>
            <div class="box">
                ${isMlrLocked ? `<div class="lock-alert">🔒 ARCHIVAL RECORD LOCK: This MLR report has been finalized and issued to the court. Form fields are read-only.</div>` : ''}
                <h2>🏛️ Formulate Certified Court MLR Document</h2>
                <form method="POST" action="/jmo/fill-mlr/${caseId}">
                    
                    <div class="banner">1. Police Request Parameters (AUTOFILLED & READ-ONLY)</div>
                    <label>Serial No:</label>
                    <input type="text" value="${reqDetails.mlr_serial_no || ''}" readonly>
                    <label>Medico-Legal Form No:</label>
                    <input type="text" value="${reqDetails.mlef_form_no || ''}" readonly>
                    <label>Magistrate's Court:</label>
                    <input type="text" value="${reqDetails.magistrate_court || ''}" readonly>
                    <label>Date of Issue:</label>
                    <input type="text" value="${reqDetails.mlr_date_of_issue || ''}" readonly>
                    <label>Case No:</label>
                    <input type="text" value="${reqDetails.court_case_no || ''}" readonly>
                    <label>Police Station:</label>
                    <input type="text" value="${reqDetails.police_station || ''}" readonly>
                    <label>Date of Trial:</label>
                    <input type="text" value="${reqDetails.date_of_trial || ''}" readonly>

                    <div class="banner">2. Clinical Profiles Verification (READ-ONLY VIEW)</div>
                    <label>Full Name:</label>
                    <input type="text" value="${pA.examinee_name || ''}" readonly>
                    <label>Age:</label>
                    <input type="text" value="${pA.examinee_age || ''}" readonly>
                    <label>Female/ Male:</label>
                    <input type="text" value="${pA.examinee_sex || ''}" readonly>
                    <label>Address:</label>
                    <input type="text" value="${pA.examinee_name || ''}" readonly>
                    <label>Place of examination:</label>
                    <input type="text" value="${pB.examination_place || ''}" readonly>
                    <label>Date / Time of Examination:</label>
                    <input type="text" value="${pB.examination_date_time || ''}" readonly>
                    <label>Date of admission to hospital:</label>
                    <input type="text" value="${pB.admission_date || ''}" readonly>
                    <label>Time of admission:</label>
                    <input type="text" value="${pB.admission_time || ''}" readonly>
                    <label>Date of Discharge:</label>
                    <input type="text" value="${pB.discharge_date || ''}" readonly>
                    <label>Bed Head Ticket No:</label>
                    <input type="text" value="${pB.admission_bht_no || ''}" readonly>

                    <label>Hospital:</label>
                    <input type="text" value="${pB.admission_hospital || ''}" readonly>
                    <label>Ward:</label>
                    <input type="text" value="${pB.admission_ward || ''}" readonly>

                    <label>Nature of Bodily Harm Markers Matrix:</label>
                    <input type="text" value="Abrasions: ${pB.harm_abrasion?'Yes':'No'}, Contusions: ${pB.harm_contusion?'Yes':'No'}, Lacerations: ${pB.harm_laceration?'Yes':'No'}, Fractures: ${pB.harm_fracture?'Yes':'No'}" readonly>
                    <label>Internal injuries:</label>
                    <textarea readonly>${pB.internal_injuries || ''}</textarea>
                    <label>Others:</label>
                    <textarea readonly>${pB.other_injuries || ''}</textarea>

                    <label>Nature of Causative Weapon:</label>
                    <input type="text" value="${pB.causative_weapon || ''}" readonly>
                    <label>Category of Hurt:</label>
                    <input type="text" value="${pB.category_of_hurt || ''} (Endangers Life: ${pB.endangers_life || 'No'})" readonly>
                    
                    <label>Examination for consumption of alcohol:</label>
                    <input type="text" value="${pB.alcohol_examination || ''}" readonly>
                    <label>Examinations for consumption of drugs:</label>
                    <input type="text" value="${pB.drug_examination || ''}" readonly>
                    
                    <label>Examination of alleged sexual assault (Brief history):</label>
                    <textarea readonly>${pB.sexual_assault_history || ''}</textarea>
                    <label>Signs of Vaginal/Anal/Interlabial penetration:</label>
                    <input type="text" value="Vaginal: ${pB.sa_finding_vaginal?'Yes':'No'}, Anal: ${pB.sa_finding_anal?'Yes':'No'}, Interlabial: ${pB.sa_finding_interlabial?'Yes':'No'}" readonly>

                    <div class="banner" style="background:#7c3aed;">3. JMO Judicial Opinion Input Field</div>
                    <label style="color:#7c3aed;">Final conclusion:</label>
                    <textarea name="mlr_final_conclusion" rows="4" style="background:${isMlrLocked ? '#e2e8f0' : 'white'}; color:black; border-color:#7c3aed;" ${isMlrLocked ? 'readonly' : ''} required>${jmoMLR.mlr_final_conclusion || ''}</textarea>

                    <label style="color:#7c3aed;">Full Name, qualifications, SLMC Reg No. Designation of the JMO Officer:</label>
                    <textarea name="jmo_mlr_credentials" rows="2" style="background:${isMlrLocked ? '#e2e8f0' : 'white'}; color:black; border-color:#7c3aed;" ${isMlrLocked ? 'readonly' : ''} required>${jmoMLR.jmo_mlr_credentials || 'Dr. J.K. Perera, MD, SLMC 9984 (Consultant JMO)'}</textarea>

                    ${!isMlrLocked ? `
                        <button type="submit" style="background:#7c3aed; color:white; padding:15px; border:none; width:100%; border-radius:6px; font-weight:bold; cursor:pointer;">🔒 Submit Court MLR & Generate Final PDF</button>
                    ` : `
                        <a href="/download-mlr/${caseId}" target="_blank" style="background:#e67e22; padding:15px; color:white; font-weight:bold; text-decoration:none; display:block; border-radius:6px; font-size:16px; text-align:center;">📥 Download and Print Certified MLR PDF</a>
                    `}
                </form>
            </div>
        `;
        res.send(html);
    });
});

app.post("/jmo/fill-mlr/:id", auth("jmo"), (req, res) => {
    const caseId = req.params.id;
    db.query("SELECT status FROM cases WHERE id = ?", [caseId], (err, statusCheck) => {
        if (statusCheck[0].status === 'MLR FINALIZED BY JMO') return res.status(403).send("Write block active.");
        
        db.query("UPDATE cases SET mlr_jmo_details = ?, status = 'MLR FINALIZED BY JMO' WHERE id = ?", [JSON.stringify(req.body), caseId], () => {
            res.redirect(`/download-mlr/${caseId}`);
        });
    });
});

// ================= AUTOPSY TRACK: REQUISITION ENTRY (POLICE OMR) =================
app.get("/police/omr/:id", auth("police"), (req, res) => {
    const caseId = req.params.id;
    res.send(`
        <style>
            body { font-family:'Segoe UI',sans-serif; padding:40px; background:#f8fafc; display:flex; justify-content:center;}
            .box { background:white; padding:40px; border-radius:12px; width:100%; max-width:700px; box-shadow:0 4px 12px rgba(0,0,0,0.05);}
            input[type="text"], select, textarea { width:100%; padding:10px; margin-bottom:12px; border:1px solid #ccc; border-radius:6px; box-sizing:border-box;}
            label { font-weight:bold; color:#34495e; font-size:13px; display:block; margin-bottom:4px;}
            .banner { background:#9b59b6; color:white; padding:6px 12px; font-weight:bold; margin-bottom:15px; border-radius:4px; font-size:14px; }
        </style>
        <div class="box">
            <h2>📋 Post-Mortem Autopsy Requisition Order (OMR Form)</h2>
            <form method="POST" action="/police/omr/${caseId}">
                <div class="banner">Administrative & Core Subject Metrics</div>
                <label>Police Case Number:</label>
                <input type="text" name="case_no" required>
                <label>Police Station:</label>
                <input type="text" name="police_station" required>
                <label>Investigating Officer Name:</label>
                <input type="text" name="officer_credentials" required>
                <label>Deceased Name / Unknown body:</label>
                <input type="text" name="deceased_name" required>
                <label>Age / Gender:</label>
                <input type="text" name="age_gender" placeholder="e.g. 45 / Male" required>
                <label>Date & place body found:</label>
                <input type="text" name="date_place_found" required>
                <label>Brief history of incident:</label>
                <textarea name="death_history" rows="3" required></textarea>
                
                <label>Suspected manner of death:</label>
                <select name="suspected_manner">
                    <option value="Murder">Murder</option>
                    <option value="Suicide">Suicide</option>
                    <option value="Accident">Accident</option>
                    <option value="Unknown">Unknown</option>
                </select>

                <label>Reason for requesting PMR:</label>
                <input type="text" name="request_reason" required>

                <div class="banner">Specific Queries Submitted to JMO Pathologist</div>
                <label>1. Cause of death?</label>
                <input type="text" name="q_cod" value="Verify definitive anatomical or toxicological reason for cessation of life parameters." required>
                <label>2. Time since death?</label>
                <input type="text" name="q_tsd" value="Establish precise timeline context framework based on hypostasis metrics." required>
                <label>3. Any injuries/assault?</label>
                <input type="text" name="q_injuries" value="Map and trace trauma vectors to determine anti-mortem vs post-mortem factors." required>

                <div class="banner">Judicial Clearance Parameters</div>
                <label>Magistrate / court order number (if available):</label>
                <input type="text" name="magistrate_order">
                <label>Date body sent to mortuary:</label>
                <input type="text" name="date_sent_mortuary" placeholder="2026-05-30" required>
                
                <button type="submit" style="background:#9b59b6; color:white; padding:14px; border:none; width:100%; border-radius:6px; font-weight:bold; cursor:pointer; font-size:15px; margin-top:10px;">💾 Transmit OMR to Mortuary Complex</button>
            </form>
        </div>
    `);
});

app.post("/police/omr/:id", auth("police"), (req, res) => {
    db.query("UPDATE cases SET omr = ?, status = 'OMR_DISPATCHED' WHERE id = ?", [JSON.stringify(req.body), req.params.id], () => {
        res.redirect("/police");
    });
});

// ================= AUTOPSY TRACK: EXAMINATION MATRIX SHEET (PMR) =================
app.get("/jmo/autopsy/:id", auth("jmo"), (req, res) => {
    const caseId = req.params.id;
    db.query("SELECT * FROM cases WHERE id = ?", [caseId], (err, result) => {
        const c = result[0];
        const isAutopsyLocked = c.status === 'AUTOPSY FINALIZED BY JMO';

        let omr = JSON.parse(c.omr || "{}");
        let pmr = JSON.parse(c.autopsy_details || "{}");
        const lockedAttr = isAutopsyLocked ? 'readonly style="background:#e2e8f0; color:#475569;"' : '';
        const disabledAttr = isAutopsyLocked ? 'disabled style="background:#e2e8f0;"' : '';

        res.send(`
            <style>
                body { font-family: 'Segoe UI', sans-serif; background: #f8fafc; padding: 40px; display:flex; justify-content:center; }
                .form-container { background: white; padding: 40px; border-radius: 12px; width: 100%; max-width: 850px; box-shadow:0 4px 10px rgba(0,0,0,0.05); }
                input[type="text"], input[type="date"], select, textarea { width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 6px; box-sizing: border-box; margin-bottom:12px; margin-top:4px; }
                label { font-weight: bold; color: #334155; font-size: 13px; display:block; }
                .banner { background: #9b59b6; color: white; padding: 8px 12px; font-weight: bold; font-size: 14px; margin-top: 20px; border-radius:4px; }
                .sig-box { background:#f8fafc; border:2px dashed #cbd5e1; border-radius:6px; height:110px; position:relative; }
                canvas { width:100%; height:100%; }
                .lock-alert { background: #fef2f2; border: 1px solid #fee2e2; color: #991b1b; padding: 15px; border-radius: 6px; font-weight: bold; margin-bottom: 20px; text-align: center; }
            </style>
            <div class="form-container">
                ${isAutopsyLocked ? `<div class="lock-alert">🔒 ARCHIVAL RECORD LOCK: This Autopsy PMR Case Record is completed. Fields are locked.</div>` : ''}
                <h2>💀 Post-Mortem Examination Report (PMR Form Engine)</h2>
                <form id="pForm" method="POST" action="/jmo/autopsy/${caseId}">
                    
                    <div class="banner">1. Tracking Logs</div>
                    <label>PMR Number:</label>
                    <input type="text" name="pmr_number" value="${pmr.pmr_number || 'PMR-2026-'+caseId}" ${lockedAttr} required>
                    <label>Date & time of autopsy:</label>
                    <input type="text" name="autopsy_datetime" value="${pmr.autopsy_datetime || ''}" placeholder="2026-05-30 at 09:00" ${lockedAttr} required>
                    <label>Hospital / mortuary name:</label>
                    <input type="text" name="hospital_mortuary_name" value="${pmr.hospital_mortuary_name || 'Galle Mortuary Complex'}" ${lockedAttr} required>
                    <label>JMO name:</label>
                    <input type="text" name="jmo_name" value="${pmr.jmo_name || 'Dr. J.K. Perera'}" ${lockedAttr} required>

                    <div class="banner">2. Deceased Information Parameters</div>
                    <label>Name / Unknown body:</label>
                    <input type="text" name="deceased_name" value="${pmr.deceased_name || omr.deceased_name || ''}" ${lockedAttr} required>
                    <label>Age:</label>
                    <input type="text" name="deceased_age" value="${pmr.deceased_age || omr.age_gender || ''}" ${lockedAttr} required>
                    <label>Gender:</label>
                    <input type="text" name="deceased_gender" value="${pmr.deceased_gender || ''}" placeholder="e.g. Male" ${lockedAttr} required>
                    <label>Address (if known):</label>
                    <input type="text" name="deceased_address" value="${pmr.deceased_address || ''}" ${lockedAttr}>
                    <label>Identification marks:</label>
                    <input type="text" name="identification_marks" value="${pmr.identification_marks || ''}" ${lockedAttr}>

                    <div class="banner">3. Police Information (AUTOFILLED)</div>
                    <label>Police station:</label>
                    <input type="text" value="${omr.police_station || ''}" readonly style="background:#f1f5f9;">
                    <label>Case number:</label>
                    <input type="text" value="${omr.case_no || ''}" readonly style="background:#f1f5f9;">
                    <label>Investigating officer name:</label>
                    <input type="text" value="${omr.officer_credentials || ''}" readonly style="background:#f1f5f9;">

                    <div class="banner">4. External Examination Trauma Parameters</div>
                    <label>Height & body build:</label>
                    <input type="text" name="height_build" value="${pmr.height_build || ''}" ${lockedAttr} required>
                    <label>Clothing worn:</label>
                    <input type="text" name="clothing_worn" value="${pmr.clothing_worn || ''}" ${lockedAttr} required>
                    <label>Body condition:</label>
                    <input type="text" name="body_condition" value="${pmr.body_condition || ''}" ${lockedAttr} required>
                    <label>Visible injuries:</label>
                    <textarea name="visible_injuries" rows="2" ${lockedAttr} required>${pmr.visible_injuries || ''}</textarea>
                    <label>Scars / tattoos / special marks:</label>
                    <input type="text" name="special_marks" value="${pmr.special_marks || ''}" ${lockedAttr}>

                    <div style="margin:10px 0;">
                        <input type="checkbox" name="harm_abrasion" value="1" ${pmr.harm_abrasion ? 'checked' : ''} ${disabledAttr}> Abrasion &nbsp;
                        <input type="checkbox" name="harm_contusion" value="1" ${pmr.harm_contusion ? 'checked' : ''} ${disabledAttr}> Contusion &nbsp;
                        <input type="checkbox" name="harm_laceration" value="1" ${pmr.harm_laceration ? 'checked' : ''} ${disabledAttr}> Laceration &nbsp;
                        <input type="checkbox" name="harm_stab" value="1" ${pmr.harm_stab ? 'checked' : ''} ${disabledAttr}> Stab &nbsp;
                        <input type="checkbox" name="harm_cut" value="1" ${pmr.harm_cut ? 'checked' : ''} ${disabledAttr}> Cut &nbsp;
                        <input type="checkbox" name="harm_fracture" value="1" ${pmr.harm_fracture ? 'checked' : ''} ${disabledAttr}> Fracture &nbsp;<br>
                        <input type="checkbox" name="harm_firearm" value="1" ${pmr.harm_firearm ? 'checked' : ''} ${disabledAttr}> Firearm inj. &nbsp;
                        <input type="checkbox" name="harm_burns" value="1" ${pmr.harm_burns ? 'checked' : ''} ${disabledAttr}> Burns &nbsp;
                        <input type="checkbox" name="harm_bite" value="1" ${pmr.harm_bite ? 'checked' : ''} ${disabledAttr}> Bite &nbsp;
                        <input type="checkbox" name="harm_dislocation" value="1" ${pmr.harm_dislocation ? 'checked' : ''} ${disabledAttr}> Dislocation/Subluxation &nbsp;
                        <input type="checkbox" name="harm_explosive" value="1" ${pmr.harm_explosive ? 'checked' : ''} ${disabledAttr}> Explosive inj. &nbsp;
                        <input type="checkbox" name="harm_none" value="1" ${pmr.harm_none ? 'checked' : ''} ${disabledAttr}> None
                    </div>
                    <label>Internal injuries:</label>
                    <textarea name="internal_injuries" rows="2" ${lockedAttr}>${pmr.internal_injuries || ''}</textarea>
                    <label>Others:</label>
                    <textarea name="other_injuries" rows="2" ${lockedAttr}>${pmr.other_injuries || ''}</textarea>

                    <label>Nature of Causative Weapon:</label>
                    <select name="causative_weapon" ${disabledAttr}>
                        <option value="Blunt" ${pmr.causative_weapon==='Blunt'?'selected':''}>Blunt</option>
                        <option value="Sharp" ${pmr.causative_weapon==='Sharp'?'selected':''}>Sharp</option>
                        <option value="Firearm" ${pmr.causative_weapon==='Firearm'?'selected':''}>Firearm</option>
                        <option value="Explosive devices" ${pmr.causative_weapon==='Explosive devices'?'selected':''}>Explosive devices</option>
                        <option value="Others" ${pmr.causative_weapon==='Others'?'selected':''}>Others</option>
                    </select>

                    <label>Category of Hurt:</label>
                    <select name="category_of_hurt" ${disabledAttr}>
                        <option value="Non - grievous" ${pmr.category_of_hurt==='Non - grievous'?'selected':''}>Non - grievous</option>
                        <option value="Grievous" ${pmr.category_of_hurt==='Grievous'?'selected':''}>Grievous</option>
                        <option value="Fatal in ordinary course of nature" ${pmr.category_of_hurt==='Fatal in ordinary course of nature'?'selected':''}>Fatal in ordinary course of nature</option>
                    </select>

                    <label>Examination for consumption of alcohol:</label>
                    <select name="alcohol_examination" ${disabledAttr}>
                        <option value="Negative" ${pmr.alcohol_examination==='Negative'?'selected':''}>Negative</option>
                        <option value="Breathing smelling" ${pmr.alcohol_examination==='Breathing smelling'?'selected':''}>Breathing smelling</option>
                        <option value="Under influence" ${pmr.alcohol_examination==='Under influence'?'selected':''}>Under influence</option>
                    </select>

                    <label>Examinations for consumption of drugs:</label>
                    <select name="drug_examination" ${disabledAttr}>
                        <option value="Negative" ${pmr.drug_examination==='Negative'?'selected':''}>Negative</option>
                        <option value="Consumed" ${pmr.drug_examination==='Consumed'?'selected':''}>Consumed</option>
                        <option value="Under influence" ${pmr.drug_examination==='Under influence'?'selected':''}>Under influence</option>
                    </select>

                    <label>Examination of alleged sexual assault (a. Brief history given by examinee):</label>
                    <textarea name="sexual_assault_history" rows="2" ${lockedAttr}>${pmr.sexual_assault_history || ''}</textarea>
                    <label>b. Findings of examination relevant to given history:</label>
                    <div style="margin:5px 0;">
                        <input type="checkbox" name="sa_finding_vaginal" value="1" ${pmr.sa_finding_vaginal ? 'checked':''} ${disabledAttr}> i. Signs of vaginal/ hymen penetration present <br>
                        <input type="checkbox" name="sa_finding_anal" value="1" ${pmr.sa_finding_anal ? 'checked':''} ${disabledAttr}> ii. Signs of anal penetration present <br>
                        <input type="checkbox" name="sa_finding_interlabial" value="1" ${pmr.sa_finding_interlabial ? 'checked':''} ${disabledAttr}> iii. Signs Consistent with inter labial penetration present
                    </div>

                    <div class="banner">5. Internal Examination Findings</div>
                    <label>Head findings:</label>
                    <input type="text" name="head_findings" value="${pmr.head_findings || ''}" ${lockedAttr} required>
                    <label>Neck findings:</label>
                    <input type="text" name="neck_findings" value="${pmr.neck_findings || ''}" ${lockedAttr} required>
                    <label>Chest findings:</label>
                    <input type="text" name="chest_findings" value="${pmr.chest_findings || ''}" ${lockedAttr} required>
                    <label>Abdomen findings:</label>
                    <input type="text" name="abdomen_findings" value="${pmr.abdomen_findings || ''}" ${lockedAttr} required>
                    <label>Organ injuries:</label>
                    <input type="text" name="organ_injuries" value="${pmr.organ_injuries || ''}" ${lockedAttr} required>
                    <label>Bone fractures:</label>
                    <input type="text" name="bone_fractures" value="${pmr.bone_fractures || ''}" ${lockedAttr} required>

                    <div class="banner">6. Samples & Evidence Tracking</div>
                    <label>Blood sample taken:</label>
                    <select name="sample_blood" ${disabledAttr}><option value="No" ${pmr.sample_blood==='No'?'selected':''}>No</option><option value="Yes" ${pmr.sample_blood==='Yes'?'selected':''}>Yes</option></select>
                    <label>Toxicology sample taken:</label>
                    <select name="sample_toxicology" ${disabledAttr}><option value="No" ${pmr.sample_toxicology==='No'?'selected':''}>No</option><option value="Yes" ${pmr.sample_toxicology==='Yes'?'selected':''}>Yes</option></select>
                    <label>Tissue sample taken:</label>
                    <select name="sample_tissue" ${disabledAttr}><option value="No" ${pmr.sample_tissue==='No'?'selected':''}>No</option><option value="Yes" ${pmr.sample_tissue==='Yes'?'selected':''}>Yes</option></select>
                    <label>Foreign objects recovered:</label>
                    <input type="text" name="foreign_objects_recovered" value="${pmr.foreign_objects_recovered || 'None'}" ${lockedAttr}>

                    <div class="banner">7. Medical Opinion Summary</div>
                    <label>Cause of death:</label>
                    <textarea name="cause_of_death" rows="2" ${lockedAttr} required>${pmr.cause_of_death || ''}</textarea>
                    <label>Estimated time since death:</label>
                    <input type="text" name="estimated_time_since_death" value="${pmr.estimated_time_since_death || ''}" ${lockedAttr} required>
                    
                    <label>Manner of death:</label>
                    <select name="manner_of_death" ${disabledAttr}>
                        <option value="Homicide" ${pmr.manner_of_death==='Homicide'?'selected':''}>Homicide</option>
                        <option value="Suicide" ${pmr.manner_of_death==='Suicide'?'selected':''}>Suicide</option>
                        <option value="Accident" ${pmr.manner_of_death==='Accident'?'selected':''}>Accident</option>
                        <option value="Natural" ${pmr.manner_of_death==='Natural'?'selected':''}>Natural</option>
                        <option value="Undetermined" ${pmr.manner_of_death==='Undetermined'?'selected':''}>Undetermined</option>
                    </select>

                    <div class="banner">8. Finalization Authorization</div>
                    <label>Additional remarks:</label>
                    <textarea name="additional_remarks" rows="2" ${lockedAttr}>${pmr.additional_remarks || ''}</textarea>
                    <label>Date complete:</label>
                    <input type="date" name="date_completed" value="${pmr.date_completed || '2026-05-30'}" ${lockedAttr} required>

                    <label style="color:#9b59b6; margin-top:10px;">JMO Authorized Signature Pad:</label>
                    <div class="sig-box" style="border-color:#9b59b6;">
                        <canvas id="autopsy-canvas"></canvas>
                    </div>
                    <input type="hidden" name="jmo_autopsy_signature_stream" id="jmo_autopsy_signature_stream" value="${pmr.jmo_autopsy_signature_stream || ''}">

                    ${!isAutopsyLocked ? `
                        <button type="submit" style="background:#9b59b6; color:white; padding:15px; border:none; width:100%; border-radius:6px; font-weight:bold; cursor:pointer; margin-top:15px;">🔒 Lock Form & Generate PMR Report PDF</button>
                    ` : `
                        <a href="/download-autopsy/${caseId}" target="_blank" style="background:#5b21b6; padding:15px; color:white; font-weight:bold; text-decoration:none; display:block; border-radius:6px; font-size:16px; text-align:center; margin-top:15px;">📥 Print Certified Autopsy PMR Report PDF</a>
                    `}
                </form>
            </div>
            <script>
                const canvas = document.getElementById("autopsy-canvas");
                const ctx = canvas.getContext("2d");
                canvas.width = canvas.offsetWidth; canvas.height = canvas.offsetHeight;
                ctx.strokeStyle = "#9b59b6"; ctx.lineWidth = 2.5;
                let drawing = false;

                if(!${isAutopsyLocked}) {
                    canvas.addEventListener("mousedown", () => drawing = true);
                    canvas.addEventListener("mouseup", () => { drawing = false; ctx.beginPath(); });
                    canvas.addEventListener("mousemove", (e) => {
                        if(!drawing) return;
                        const rect = canvas.getBoundingClientRect();
                        ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
                        ctx.stroke();
                    });
                    document.getElementById("pForm").addEventListener("submit", () => {
                        document.getElementById("jmo_autopsy_signature_stream").value = canvas.toDataURL();
                    });
                }
                const existingAutopsySig = document.getElementById("jmo_autopsy_signature_stream").value;
                if(existingAutopsySig) {
                    const imgA = new Image(); imgA.src = existingAutopsySig;
                    imgA.onload = () => ctx.drawImage(imgA, 0, 0);
                }
            </script>
        `);
    });
});

app.post("/jmo/autopsy/:id", auth("jmo"), (req, res) => {
    const caseId = req.params.id;
    db.query("SELECT status FROM cases WHERE id = ?", [caseId], (err, statusCheck) => {
        if (statusCheck[0].status === 'AUTOPSY FINALIZED BY JMO') return res.status(403).send("Write block active.");

        db.query("UPDATE cases SET autopsy_details = ?, status = 'AUTOPSY FINALIZED BY JMO' WHERE id = ?", [JSON.stringify(req.body), caseId], () => {
            res.redirect(`/download-autopsy/${caseId}`);
        });
    });
});

// ==============================================================================
// ============ HIGH-FIDELITY PDF MATRIX GENERATOR ENGINES ======================
// ==============================================================================
function pdfRow(doc, label, val, y) {
    doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9).text(label, 45, y);
    doc.fillColor("#1e293b").font("Helvetica").fontSize(9.5).text(String(val || "N/A"), 230, y, { width: 320 });
    return y + Math.max(doc.heightOfString(String(val || "N/A"), { width: 320 }) + 6, 18);
}

function pdfHeader(doc, title, hexColor) {
    doc.rect(40, doc.y ? doc.y + 10 : 40, 532, 22).fill(hexColor);
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10).text(title, 48, doc.y - 16);
    doc.y += 10;
}

// 1. COMPREHENSIVE CERTIFIED MLEF REPORT ENGINE
app.get("/download-mlef/:id", auth(["jmo", "police", "doctor"]), (req, res) => {
    db.query("SELECT * FROM cases WHERE id = ?", [req.params.id], (err, r) => {
        const c = r[0];
        const pA = JSON.parse(c.partA || "{}");
        const pB = JSON.parse(c.partB || "{}");
        const jmo = JSON.parse(c.mlr_jmo_details || "{}");

        const doc = new PDFDocument({ size: "A4", margin: 40 });
        res.setHeader("Content-Type", "application/pdf");
        doc.pipe(res);

        doc.rect(40, 40, 532, 50).fill("#1b4d3e");
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(13).text("CERTIFIED MEDICO-LEGAL EXAMINATION FORM (MLEF)", 55, 62);
        
        let y = 110;
        pdfHeader(doc, "PART A: POLICE ENTRY DETAILS", "#1b4d3e"); y = doc.y;
        y = pdfRow(doc, "1. Police Station", pA.police_station, y);
        y = pdfRow(doc, "2. Date of Issue", pA.date_of_issue, y);
        y = pdfRow(doc, "3. No Reference ID", pA.mlef_serial_no, y);
        y = pdfRow(doc, "4. Full Name and Address", pA.examinee_name, y);
        y = pdfRow(doc, "5. Date of Birth", pA.examinee_dob, y);
        y = pdfRow(doc, "6. Age / Assigned Gender", `${pA.examinee_age} / ${pA.examinee_sex}`, y);
        y = pdfRow(doc, "7. Incident Referral Narrative History", pA.incident_history, y);
        y = pdfRow(doc, "8. Police Officer rank / name", `${pA.io_name} (${pA.io_rank_reg})`, y);

        doc.y = y + 10;
        pdfHeader(doc, "PART B: MEDICAL OFFICER CLINICAL PROFILE", "#27ae60"); y = doc.y;
        y = pdfRow(doc, "9. Hospital / Ward Location", `${pB.admission_hospital} (Ward: ${pB.admission_ward})`, y);
        y = pdfRow(doc, "   Admission Date / Time / BHT No", `${pB.admission_date} @ ${pB.admission_time} [BHT: ${pB.admission_bht_no}]`, y);
        y = pdfRow(doc, "10. Examination Timestamp & Place", `${pB.examination_date_time} [Place: ${pB.examination_place}]`, y);
        y = pdfRow(doc, "11. Date of Clinical Discharge", pB.discharge_date, y);
        
        let injuries = [];
        if(pB.harm_abrasion) injuries.push("Abrasion"); if(pB.harm_contusion) injuries.push("Contusion");
        if(pB.harm_laceration) injuries.push("Laceration"); if(pB.harm_stab) injuries.push("Stab");
        if(pB.harm_cut) injuries.push("Cut"); if(pB.harm_fracture) injuries.push("Fracture");
        if(pB.harm_firearm) injuries.push("Firearm inj."); if(pB.harm_burns) injuries.push("Burns");
        if(pB.harm_bite) injuries.push("Bite"); if(pB.harm_dislocation) injuries.push("Dislocation/Subluxation");
        if(pB.harm_explosive) injuries.push("Explosive inj.");
        
        y = pdfRow(doc, "12. Nature of Bodily Harm Metrics", injuries.join(", ") || "None Listed", y);
        y = pdfRow(doc, "    Internal Injury Descriptions", pB.internal_injuries, y);
        y = pdfRow(doc, "    Others Traumatic Notations", pB.other_injuries, y);
        y = pdfRow(doc, "13. Nature of Causative Weapon Class", pB.causative_weapon, y);
        y = pdfRow(doc, "14. Category of Hurt Framework Scales", pB.category_of_hurt, y);
        y = pdfRow(doc, "    Does it Endanger Life Parameters?", pB.endangers_life, y);
        y = pdfRow(doc, "15. Alcohol Breath Smelling Status", pB.alcohol_examination, y);
        y = pdfRow(doc, "16. Narcotics Intake Diagnostic Profile", pB.drug_examination, y);
        
        let saFindings = [];
        if(pB.sa_finding_vaginal) saFindings.push("Signs of vaginal/hymen penetration present");
        if(pB.sa_finding_anal) saFindings.push("Signs of anal penetration present");
        if(pB.sa_finding_interlabial) saFindings.push("Signs consistent with interlabial penetration present");
        
        y = pdfRow(doc, "17. Forensic Sexual Assault History Log", pB.sexual_assault_history, y);
        y = pdfRow(doc, "    Sexual Assault Examination Findings", saFindings.join("; ") || "None", y);
        y = pdfRow(doc, "18. Laboratory Investigations Conducted", pB.clinical_investigations, y);
        y = pdfRow(doc, "19. Specialized Referrals Arranged", pB.clinical_referrals, y);
        y = pdfRow(doc, "20. Other Opinions / Recommendations", pB.clinical_recommendations, y);
        y = pdfRow(doc, "21. General Remarks Protocol & Ref No", `${pB.general_remarks} [Ref: ${pB.medical_ref_no}]`, y);

        doc.y = y + 15;
        pdfHeader(doc, "JMO SPECIALIST SECURITY VERIFICATION AUDIT MATRIX", "#7c3aed"); y = doc.y;
        y = pdfRow(doc, "JMO Forensic Verification Review Notes", jmo.jmo_review_notes, y);

        if (y > 600) { doc.addPage(); y = 50; }
        doc.rect(40, y, 532, 1).fill("#cbd5e1"); y += 15;
        doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9).text("EXAMINING MEDICAL MO SEALS", 45, y);
        doc.text("CONSULTANT JMO VALIDATION BLOCK", 340, y);
        
        y += 12;
        if(pB.doctor_signature_stream) doc.image(pB.doctor_signature_stream, 45, y, {width:130, height:35});
        if(jmo.jmo_counter_signature_stream) doc.image(jmo.jmo_counter_signature_stream, 340, y, {width:130, height:35});
        
        y += 40;
        doc.fillColor("#1e293b").font("Helvetica").fontSize(8).text(pB.mo_credentials, 45, y, {width:200});
        doc.text(jmo.jmo_credentials, 340, y, {width:200});

        doc.end();
    });
});

// 2. CERTIFIED COURT MLR SCHEMATIC DOCUMENT REPORT ENGINE
app.get("/download-mlr/:id", auth(["jmo", "police"]), (req, res) => {
    db.query("SELECT * FROM cases WHERE id=?", [req.params.id], (err, r) => {
        const c = r[0];
        const pA = JSON.parse(c.partA || "{}");
        const pB = JSON.parse(c.partB || "{}");
        const reqDetails = JSON.parse(c.mlr_request_details || "{}");
        const jmoMLR = JSON.parse(c.mlr_jmo_details || "{}");

        const doc = new PDFDocument({ size: "A4", margin: 40 });
        res.setHeader("Content-Type", "application/pdf");
        doc.pipe(res);

        doc.rect(40, 40, 532, 50).fill("#e67e22");
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(14).text("🏛️ CERTIFIED COURT RECORD OF MEDICO-LEGAL REPORT (MLR)", 55, 62);
        
        let y = 110;
        pdfHeader(doc, "JUDICIAL OPERATIONS CLASSIFICATION TARGET METADATA", "#e67e22"); y = doc.y;
        y = pdfRow(doc, "Serial No Reference Identification", reqDetails.mlr_serial_no, y);
        y = pdfRow(doc, "Medico-Legal Form No Associated link", reqDetails.mlef_form_no, y);
        y = pdfRow(doc, "Magistrate's Court Jurisdiction Venue", reqDetails.magistrate_court, y);
        y = pdfRow(doc, "Date of Requisition Issue Tracker", reqDetails.mlr_date_of_issue, y);
        y = pdfRow(doc, "Judicial Case Number Reference", reqDetails.court_case_no, y);
        y = pdfRow(doc, "Filing Police Station Complex", reqDetails.police_station, y);
        y = pdfRow(doc, "Scheduled Date of Trial Processing", reqDetails.date_of_trial, y);

        doc.y = y + 10;
        pdfHeader(doc, "AUTOFILLED AUDITED FORENSIC MEDICAL METRICS PROFILE", "#1e293b"); y = doc.y;
        y = pdfRow(doc, "Full Name / Subject Profile", pA.examinee_name, y);
        y = pdfRow(doc, "Age Mapping Metric", pA.examinee_age, y);
        y = pdfRow(doc, "Female/ Male Biological profile", pA.examinee_sex, y);
        y = pdfRow(doc, "Address Registered Location", pA.examinee_name, y);
        y = pdfRow(doc, "Place of Examination Context", pB.examination_place, y);
        y = pdfRow(doc, "Date & Time of Clinical Exam", pB.examination_date_time, y);
        y = pdfRow(doc, "Hospital Name / Admission Ward", `${pB.admission_hospital} (Ward: ${pB.admission_ward})`, y);
        y = pdfRow(doc, "Date of Hospital Admission", pB.admission_date, y);
        y = pdfRow(doc, "Time of Hospital Admission Log", pB.admission_time, y);
        y = pdfRow(doc, "Date of Clinical Discharge", pB.discharge_date, y);
        y = pdfRow(doc, "Bed Head Ticket (B.H.T.) Number", pB.admission_bht_no, y);

        let injuries = [];
        if(pB.harm_abrasion) injuries.push("Abrasion"); if(pB.harm_contusion) injuries.push("Contusion");
        if(pB.harm_laceration) injuries.push("Laceration"); if(pB.harm_stab) injuries.push("Stab");
        if(pB.harm_cut) injuries.push("Cut"); if(pB.harm_fracture) injuries.push("Fracture");
        if(pB.harm_firearm) injuries.push("Firearm inj."); if(pB.harm_burns) injuries.push("Burns");
        if(pB.harm_bite) injuries.push("Bite"); if(pB.harm_dislocation) injuries.push("Dislocation/Subluxation");
        if(pB.harm_explosive) injuries.push("Explosive inj.");

        y = pdfRow(doc, "Nature of Bodily Harm Marks Matrix", injuries.join(", ") || "None Traceable", y);
        y = pdfRow(doc, "Internal Injuries Analysis Notes", pB.internal_injuries, y);
        y = pdfRow(doc, "Causative Weapon Track Allocation", pB.causative_weapon, y);
        y = pdfRow(doc, "Statutory Category of Hurt Scale", pB.category_of_hurt, y);
        y = pdfRow(doc, "Endangers Life Status Vector", pB.endangers_life, y);
        y = pdfRow(doc, "Alcoholic Substance Diagnostics", pB.alcohol_examination, y);
        y = pdfRow(doc, "Narcotics Substance Diagnostics", pB.drug_examination, y);

        doc.y = y + 15;
        pdfHeader(doc, "JUDICIAL DETERMINATION ABSOLUTE MEDICAL CLOSURE OPINION", "#7c3aed"); y = doc.y;
        y = pdfRow(doc, "Final conclusion opinion narrative", jmoMLR.mlr_final_conclusion, y);

        if (y > 620) { doc.addPage(); y = 50; }
        y += 25;
        doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(9.5).text("Certified Signature & Verification Medical Seal Block:", 320, y);
        y += 35;
        doc.font("Helvetica").fontSize(9).text(jmoMLR.jmo_mlr_credentials, 320, y, {width:240});

        doc.end();
    });
});

// 3. POST-MORTEM EXAMINATION AUTOPSY REPORT ENGINE (PMR)
app.get("/download-autopsy/:id", auth(["jmo", "police"]), (req, res) => {
    db.query("SELECT * FROM cases WHERE id=?", [req.params.id], (err, r) => {
        const c = r[0];
        const omr = JSON.parse(c.omr || "{}");
        const pmr = JSON.parse(c.autopsy_details || "{}");

        const doc = new PDFDocument({ size: "A4", margin: 40 });
        res.setHeader("Content-Type", "application/pdf");
        doc.pipe(res);

        doc.rect(40, 40, 532, 50).fill("#5b21b6");
        doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(13).text("POST-MORTEM EXAMINATION REPORT CERTIFICATE (PMR)", 55, 62);
        
        let y = 110;
        pdfHeader(doc, "ADMINISTRATIVE CONTROL REGISTRY TRACKERS", "#5b21b6"); y = doc.y;
        y = pdfRow(doc, "PMR Reference System Number", pmr.pmr_number, y);
        y = pdfRow(doc, "Date & Time of Autopsy Process", pmr.autopsy_datetime, y);
        y = pdfRow(doc, "Hospital Mortuary Arena Name", pmr.hospital_mortuary_name, y);
        y = pdfRow(doc, "JMO Forensic Pathologist Lead", pmr.jmo_name, y);

        doc.y = y + 10;
        pdfHeader(doc, "DECEASED SUBJECT PROFILE IDENTIFICATION", "#1e293b"); y = doc.y;
        y = pdfRow(doc, "Name / Unknown Identity Track", pmr.deceased_name, y);
        y = pdfRow(doc, "Age Metrics", pmr.deceased_age, y);
        y = pdfRow(doc, "Biological Sex Profile Marker", pmr.deceased_gender, y);
        y = pdfRow(doc, "Home Address Registered Locations", pmr.deceased_address, y);
        y = pdfRow(doc, "Anatomical Identification marks", pmr.identification_marks, y);

        doc.y = y + 10;
        pdfHeader(doc, "POLICE REQUISITION META DATA ALIGNMENT", "#1e293b"); y = doc.y;
        y = pdfRow(doc, "Police Station Source Origin", omr.police_station, y);
        y = pdfRow(doc, "Police Case Log Identifier", omr.case_no, y);
        y = pdfRow(doc, "Investigating Officer Name Credentials", omr.officer_credentials, y);

        doc.y = y + 10;
        pdfHeader(doc, "EXTERNAL TRAUMA SURFACE TOPOGRAPHY DISSECTION", "#1e293b"); y = doc.y;
        y = pdfRow(doc, "Height & Body Build Metrics", pmr.height_build, y);
        y = pdfRow(doc, "Clothing Worn Details", pmr.clothing_worn, y);
        y = pdfRow(doc, "Body Condition Status Parameters", pmr.body_condition, y);
        y = pdfRow(doc, "Visible Injuries Detailed Coordinates", pmr.visible_injuries, y);
        y = pdfRow(doc, "Scars / Tattoos / Special Markings", pmr.special_marks, y);

        doc.y = y + 10;
        pdfHeader(doc, "INTERNAL CORONER ANATOMICAL DISSECTION DISCOVERIES", "#1e293b"); y = doc.y;
        y = pdfRow(doc, "Head Cranial Cavity Findings", pmr.head_findings, y);
        y = pdfRow(doc, "Neck Laryngeal Framework Findings", pmr.neck_findings, y);
        y = pdfRow(doc, "Chest Thoracic Cavity Findings", pmr.chest_findings, y);
        y = pdfRow(doc, "Abdomen Peritoneal Cavity Findings", pmr.abdomen_findings, y);
        y = pdfRow(doc, "Organ Trauma Manifestations", pmr.organ_injuries, y);
        y = pdfRow(doc, "Skeletal Fractures Observed", pmr.bone_fractures, y);

        doc.y = y + 10;
        pdfHeader(doc, "FORENSIC LABORATORY SAMPLE PROTOCOL CONTROLS", "#1e293b"); y = doc.y;
        y = pdfRow(doc, "Blood Sample Dispatched Matrix", pmr.sample_blood, y);
        y = pdfRow(doc, "Toxicology Sample Isolation Matrix", pmr.sample_toxicology, y);
        y = pdfRow(doc, "Tissue Histopathology Isolation Matrix", pmr.sample_tissue, y);
        y = pdfRow(doc, "Foreign Objects Recovered Corpus", pmr.foreign_objects_recovered, y);

        doc.y = y + 10;
        pdfHeader(doc, "PATHOLOGICAL OPINION AND CAUSE DETERMINATION MATRIX", "#5b21b6"); y = doc.y;
        y = pdfRow(doc, "Cause of death definitive evaluation", pmr.cause_of_death, y);
        y = pdfRow(doc, "Estimated time since death timeline", pmr.estimated_time_since_death, y);
        y = pdfRow(doc, "Manner of Death Categorization", pmr.manner_of_death, y);
        y = pdfRow(doc, "Additional Remarks / Directives Summary", pmr.additional_remarks, y);

        if (y > 600) { doc.addPage(); y = 50; }
        y += 15; doc.rect(40, y, 532, 1).fill("#cbd5e1"); y += 15;
        doc.fillColor("#475569").font("Helvetica-Bold").fontSize(9.5).text(`Date Completed: ${pmr.date_completed}`, 45, y);
        doc.text("Authorized Consultant JMO Pathology Signature Seal Authorization:", 280, y);
        
        if (pmr.jmo_autopsy_signature_stream) {
            doc.image(pmr.jmo_autopsy_signature_stream, 320, y + 15, { width: 140, height: 35 });
        }
        doc.end();
    });
});

app.listen(8080, () => {
    console.log("⚡ FMIS COMPREHENSIVE FORENSIC SERVER METRICS RUNNING ON PORT 8080");
});