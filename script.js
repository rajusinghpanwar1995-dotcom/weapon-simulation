// =========================
// Weapon Target Matching System (FINAL VERSION)
// =========================


// =========================
// STATE
// =========================
let weapons = [];
let targets = [];
let assignments = [];

let simulationInterval = null;
let isSimulating = false;

let weaponMarkers = [];
let targetMarkers = [];
let circles = [];
let lines = [];


// =========================
// INIT MAP
// =========================
const map = L.map('map').setView([30, 40], 4);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
}).addTo(map);


// =========================
// ICONS
// =========================
const weaponIcon = new L.Icon({
    iconUrl: "https://maps.google.com/mapfiles/ms/icons/blue-dot.png",
    iconSize: [32, 32]
});

const targetIcon = new L.Icon({
    iconUrl: "https://maps.google.com/mapfiles/ms/icons/red-dot.png",
    iconSize: [32, 32]
});


// =========================
// ADD WEAPON
// =========================
document.getElementById("add-weapon-form").addEventListener("submit", function (e) {
    e.preventDefault();

    weapons.push({
        id: Date.now(),
        name: document.getElementById("weapon-name").value,
        lat: parseFloat(document.getElementById("weapon-lat").value),
        lng: parseFloat(document.getElementById("weapon-lng").value),
        range: parseFloat(document.getElementById("weapon-range").value)
    });

    renderWeapons();
    updateMap();
    this.reset();
});


// =========================
// ADD TARGET
// =========================
document.getElementById("add-target-form").addEventListener("submit", function (e) {
    e.preventDefault();

    targets.push({
        id: Date.now(),
        name: document.getElementById("target-name").value,
        lat: parseFloat(document.getElementById("target-lat").value),
        lng: parseFloat(document.getElementById("target-lng").value),
        priority: parseInt(document.getElementById("target-priority").value)
    });

    renderTargets();
    updateMap();
    this.reset();
});


// =========================
// DISTANCE FUNCTION
// =========================
function getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;

    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) ** 2;

    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}


// =========================
// MATCHING ENGINE (FIXED LOGIC)
// =========================
function autoMatch() {

    assignments = [];

    const TOLERANCE = 1.8;

    // 🔥 IMPORTANT: prevent weapon reuse
    let availableWeapons = [...weapons];

    targets.forEach(target => {

        let bestWeapon = null;
        let bestScore = Infinity;
        let bestIndex = -1;
        let bestDistance = null;

        availableWeapons.forEach((weapon, index) => {

            const distance = getDistance(
                weapon.lat,
                weapon.lng,
                target.lat,
                target.lng
            );

            const effectiveRange = weapon.range * TOLERANCE;

            if (distance <= effectiveRange) {

                const score = distance / weapon.range;

                if (score < bestScore) {
                    bestScore = score;
                    bestWeapon = weapon;
                    bestIndex = index;
                    bestDistance = distance;
                }
            }
        });

        if (bestWeapon) {

            assignments.push({
                target,
                weapon: bestWeapon,
                distance: bestDistance
            });

            // 🔥 REMOVE USED WEAPON (prevents multiple attacks)
            availableWeapons.splice(bestIndex, 1);

        } else {
            assignments.push({
                target,
                weapon: null,
                distance: null
            });
        }
    });

    renderAssignments();
}


// =========================
// SIMULATION
// =========================
document.getElementById("start-sim").addEventListener("click", () => {
    if (isSimulating) return;

    isSimulating = true;

    simulationInterval = setInterval(() => {

        targets = targets.map(t => ({
            ...t,
            lat: t.lat + (Math.random() - 0.5) * 0.02,
            lng: t.lng + (Math.random() - 0.5) * 0.02
        }));

        renderTargets();
        updateMap();
        autoMatch();

    }, 1500);
});


document.getElementById("stop-sim").addEventListener("click", () => {
    isSimulating = false;
    clearInterval(simulationInterval);
});


// =========================
// EXCEL UPLOAD
// =========================
document.getElementById("excelFile").addEventListener("change", function (e) {

    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = function (event) {

        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { type: "array" });

        const weaponSheet = workbook.Sheets[workbook.SheetNames[0]];
        const weaponData = XLSX.utils.sheet_to_json(weaponSheet);

        const targetSheet = workbook.Sheets[workbook.SheetNames[1]];
        const targetData = XLSX.utils.sheet_to_json(targetSheet);

        weapons = [];
        targets = [];

        weaponData.forEach(w => {
            weapons.push({
                id: Date.now() + Math.random(),
                name: w.name,
                lat: parseFloat(w.lat),
                lng: parseFloat(w.lng),
                range: parseFloat(w.range)
            });
        });

        targetData.forEach(t => {
            targets.push({
                id: Date.now() + Math.random(),
                name: t.name,
                lat: parseFloat(t.lat),
                lng: parseFloat(t.lng),
                priority: parseInt(t.priority)
            });
        });

        renderWeapons();
        renderTargets();
        updateMap();

        alert("Excel loaded successfully!");
    };

    reader.readAsArrayBuffer(file);
});


// =========================
// MAP UPDATE
// =========================
function updateMap() {

    weaponMarkers.forEach(m => map.removeLayer(m));
    targetMarkers.forEach(m => map.removeLayer(m));
    circles.forEach(c => map.removeLayer(c));
    lines.forEach(l => map.removeLayer(l));

    weaponMarkers = [];
    targetMarkers = [];
    circles = [];
    lines = [];

    // 🔵 Weapons
    weapons.forEach(w => {

        const marker = L.marker([w.lat, w.lng], { icon: weaponIcon })
            .addTo(map)
            .bindPopup(`Weapon: ${w.name}`);

        weaponMarkers.push(marker);

        const circle = L.circle([w.lat, w.lng], {
            radius: w.range * 1000,
            color: "blue",
            fillColor: "blue",
            fillOpacity: 0.08
        }).addTo(map);

        circles.push(circle);
    });

    // 🔴 Targets
    targets.forEach(t => {

        const marker = L.marker([t.lat, t.lng], { icon: targetIcon })
            .addTo(map)
            .bindPopup(`Target: ${t.name}`);

        targetMarkers.push(marker);
    });
}


// =========================
// RENDER LISTS
// =========================
function renderWeapons() {
    const container = document.getElementById("weapons-list");
    container.innerHTML = "";

    weapons.forEach(w => {
        container.innerHTML += `<div class="item"><b>${w.name}</b><br>Range: ${w.range} km</div>`;
    });
}

function renderTargets() {
    const container = document.getElementById("targets-list");
    container.innerHTML = "";

    targets.forEach(t => {
        container.innerHTML += `<div class="item"><b>${t.name}</b><br>Priority: ${t.priority}</div>`;
    });
}


// =========================
// TABLE + LINES
// =========================
function renderAssignments() {

    const tbody = document.querySelector("#assignments-table tbody");
    tbody.innerHTML = "";

    lines.forEach(l => map.removeLayer(l));
    lines = [];

    assignments.forEach(a => {

        tbody.innerHTML += `
            <tr>
                <td>${a.target.name}</td>
                <td>${a.target.priority}</td>
                <td>${a.weapon ? a.weapon.name : "No Match"}</td>
                <td>${a.distance ? a.distance.toFixed(2) : "-"}</td>
                <td>${a.weapon ? "Assigned" : "Unassigned"}</td>
            </tr>
        `;

        if (a.weapon) {
            const line = L.polyline([
                [a.weapon.lat, a.weapon.lng],
                [a.target.lat, a.target.lng]
            ], {
                color: "lime",
                weight: 3,
                opacity: 0.8
            }).addTo(map);

            lines.push(line);
        }
    });
}